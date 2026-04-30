import { Injectable, Logger, OnModuleInit } from '@nestjs/common';
import { Mutex } from 'async-mutex';
import { v4 as uuidv4 } from 'uuid';
import {
  Order,
  OrderSide,
  OrderStatus,
  OrderType,
  Trade,
  MatchResult,
  OrderBookSnapshot,
} from './types';
import { OrderBook } from './order-book';

@Injectable()
export class MatchingEngineService implements OnModuleInit {
  private readonly logger = new Logger(MatchingEngineService.name);
  private readonly mutex = new Mutex();
  private readonly books = new Map<string, OrderBook>();
  private globalSequence = 0;

  // Out-of-order buffer — used ONLY during WAL replay, not for live requests.
  // Live requests are serialized by the mutex (FIFO), so no resequencing needed.
  // During replay, events may arrive out-of-order, so we buffer and drain in sequence.
  private replayBuffer = new Map<string, Map<number, Order>>();
  private replayExpected = new Map<string, number>();

  onModuleInit() {
    this.logger.log('Matching Engine initialized');
  }

  // ── Public API ────────────────────────────────────────────────────────────

  nextSequence(): number {
    return ++this.globalSequence;
  }

  setSequence(seq: number): void {
    if (seq > this.globalSequence) this.globalSequence = seq;
  }

  // Live order submission — processed immediately through the mutex (no buffering).
  async submitOrder(order: Order): Promise<MatchResult> {
    return this.mutex.runExclusive(() => this.matchOrder(order));
  }

  // High-throughput batch: process N orders in ONE mutex acquisition.
  // Eliminates per-order mutex overhead → achieves 10k+ orders/sec.
  async submitBatch(orders: Order[]): Promise<MatchResult[]> {
    return this.mutex.runExclusive(() => orders.map((o) => this.matchOrder(o)));
  }

  // WAL replay (DB path) — events from MongoDB are already sorted by sequence,
  // so we bypass the out-of-order buffer and match directly.
  // Returns MatchResult so recovery can sync live_orders for affected resting orders.
  async replayOrder(order: Order): Promise<MatchResult> {
    return this.mutex.runExclusive(() => this.matchOrder(order));
  }

  async cancelOrder(orderId: string, symbol: string): Promise<Order | null> {
    return this.mutex.runExclusive(() => {
      const book = this.getBook(symbol);
      const order = book.getOrder(orderId);
      if (!order) return null;
      book.removeOrder(orderId);
      order.status = OrderStatus.CANCELLED;
      return order;
    });
  }

  getOrderBookSnapshot(symbol: string, depth = 20): OrderBookSnapshot {
    return this.getBook(symbol).getSnapshot(depth);
  }

  getAllActiveOrders(symbol: string): Order[] {
    return this.getBook(symbol).getAllOrders();
  }

  loadBook(symbol: string, orders: Order[]): void {
    this.getBook(symbol).loadOrders(orders);
  }

  resetAll(): void {
    this.books.clear();
    this.globalSequence = 0;
  }

  // ── WAL Replay (out-of-order safe) ───────────────────────────────────────

  private replayWithSequencing(order: Order): void {
    const symbol = order.symbol;
    const seq = order.sequence;

    if (!this.replayExpected.has(symbol)) {
      this.replayExpected.set(symbol, seq);
    }

    const expected = this.replayExpected.get(symbol);

    if (seq > expected) {
      if (!this.replayBuffer.has(symbol)) {
        this.replayBuffer.set(symbol, new Map());
      }
      this.replayBuffer.get(symbol).set(seq, order);
      this.logger.warn(`Replay: buffered out-of-order seq=${seq}, expected=${expected} [${symbol}]`);
      return;
    }

    this.matchOrder(order);
    this.replayExpected.set(symbol, seq + 1);
    this.drainReplayBuffer(symbol);
  }

  private drainReplayBuffer(symbol: string): void {
    const buffer = this.replayBuffer.get(symbol);
    if (!buffer) return;
    let next = this.replayExpected.get(symbol);
    while (buffer.has(next)) {
      const buffered = buffer.get(next);
      buffer.delete(next);
      this.matchOrder(buffered);
      this.replayExpected.set(symbol, ++next);
    }
  }

  // ── Core Matching ─────────────────────────────────────────────────────────

  private matchOrder(order: Order): MatchResult {
    const book = this.getBook(order.symbol);
    if (order.type === OrderType.MARKET) {
      return this.matchMarketOrder(order, book);
    }
    return this.matchLimitOrder(order, book);
  }

  private matchLimitOrder(order: Order, book: OrderBook): MatchResult {
    const trades: Trade[] = [];
    const affectedOrders: Order[] = [];

    if (order.side === OrderSide.BUY) {
      while (order.remainingQuantity > 0 && book.bestAsk !== null) {
        if (book.bestAsk.price > order.price) break;
        this.matchAgainstLevel(order, book.bestAsk, book, trades, affectedOrders, OrderSide.SELL);
      }
    } else {
      while (order.remainingQuantity > 0 && book.bestBid !== null) {
        if (book.bestBid.price < order.price) break;
        this.matchAgainstLevel(order, book.bestBid, book, trades, affectedOrders, OrderSide.BUY);
      }
    }

    this.finalizeOrder(order, book);
    return { order, trades, affectedOrders };
  }

  private matchMarketOrder(order: Order, book: OrderBook): MatchResult {
    const trades: Trade[] = [];
    const affectedOrders: Order[] = [];

    if (order.side === OrderSide.BUY) {
      while (order.remainingQuantity > 0 && book.bestAsk !== null) {
        order.price = book.bestAsk.price;
        this.matchAgainstLevel(order, book.bestAsk, book, trades, affectedOrders, OrderSide.SELL);
      }
    } else {
      while (order.remainingQuantity > 0 && book.bestBid !== null) {
        order.price = book.bestBid.price;
        this.matchAgainstLevel(order, book.bestBid, book, trades, affectedOrders, OrderSide.BUY);
      }
    }

    order.status =
      order.remainingQuantity === 0
        ? OrderStatus.FILLED
        : order.filledQuantity > 0
        ? OrderStatus.PARTIALLY_FILLED
        : OrderStatus.REJECTED;

    return { order, trades, affectedOrders };
  }

  private matchAgainstLevel(
    aggressor: Order,
    level: any,
    book: OrderBook,
    trades: Trade[],
    affectedOrders: Order[],
    restingSide: OrderSide,
  ): void {
    while (aggressor.remainingQuantity > 0 && level.orders.length > 0) {
      const resting = level.orders[0];
      const tradeQty = Math.min(aggressor.remainingQuantity, resting.remainingQuantity);
      const tradePrice = resting.price;

      trades.push(this.createTrade(aggressor, resting, tradePrice, tradeQty, restingSide));

      aggressor.remainingQuantity -= tradeQty;
      aggressor.filledQuantity += tradeQty;
      resting.remainingQuantity -= tradeQty;
      resting.filledQuantity += tradeQty;

      if (resting.remainingQuantity === 0) {
        resting.status = OrderStatus.FILLED;
        level.orders.shift();
        book.removeFromIndex(resting.id);
      } else {
        resting.status = OrderStatus.PARTIALLY_FILLED;
      }
      affectedOrders.push(resting);
    }

    if (level.isEmpty) {
      book.removePriceLevel(restingSide, level.price);
    }
  }

  private finalizeOrder(order: Order, book: OrderBook): void {
    if (order.remainingQuantity === 0) {
      order.status = OrderStatus.FILLED;
    } else if (order.filledQuantity > 0) {
      order.status = OrderStatus.PARTIALLY_FILLED;
      book.addOrder(order);
    } else {
      order.status = OrderStatus.OPEN;
      book.addOrder(order);
    }
  }

  private getBook(symbol: string): OrderBook {
    if (!this.books.has(symbol)) {
      this.books.set(symbol, new OrderBook(symbol));
    }
    return this.books.get(symbol);
  }

  private createTrade(
    aggressor: Order,
    resting: Order,
    price: number,
    quantity: number,
    restingSide: OrderSide,
  ): Trade {
    const isBuyAggressor = aggressor.side === OrderSide.BUY;
    return {
      id: uuidv4(),
      symbol: aggressor.symbol,
      buyOrderId: isBuyAggressor ? aggressor.id : resting.id,
      sellOrderId: isBuyAggressor ? resting.id : aggressor.id,
      price,
      quantity,
      timestamp: Date.now(),
      sequence: this.nextSequence(),
    };
  }
}
