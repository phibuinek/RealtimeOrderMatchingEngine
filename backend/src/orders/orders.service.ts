import {
  Injectable,
  Logger,
  OnModuleInit,
  BadRequestException,
  ConflictException,
  ForbiddenException,
  Inject,
  forwardRef,
} from '@nestjs/common';
import { v4 as uuidv4 } from 'uuid';
import { MatchingEngineService } from '../engine/matching-engine.service';
import { EventLogService } from '../persistence/event-log.service';
import { SnapshotService } from '../persistence/snapshot.service';
import { WalBatcherService } from '../persistence/wal-batcher.service';
import {
  Order, OrderStatus, OrderType, Trade, OrderBookSnapshot, EventType,
} from '../engine/types';
import { CreateOrderDto } from './dto/create-order.dto';
import { CancelOrderDto } from './dto/cancel-order.dto';
import { OrdersGateway } from './orders.gateway';

interface RequestUser { id: string; email: string; displayName: string; }

@Injectable()
export class OrdersService implements OnModuleInit {
  private readonly logger = new Logger(OrdersService.name);

  constructor(
    private readonly engine: MatchingEngineService,
    private readonly eventLog: EventLogService,
    private readonly snapshot: SnapshotService,
    private readonly walBatcher: WalBatcherService,
    @Inject(forwardRef(() => OrdersGateway))
    private readonly gateway: OrdersGateway,
  ) {}

  async onModuleInit(): Promise<void> {
    await this.recoverState();
  }

  // ── Crash recovery ────────────────────────────────────────────────────────

  private async recoverState(): Promise<void> {
    this.logger.log('Starting crash recovery...');
    const maxSeq = await this.eventLog.getMaxSequence();
    if (maxSeq === 0) {
      this.logger.log('No prior events found, starting fresh');
      return;
    }

    const allEvents = await this.eventLog.getEventsAfter('', -1);
    const symbols = new Set(allEvents.map((e) => e.symbol));

    for (const symbol of symbols) {
      const snap = await this.snapshot.getLatestSnapshot(symbol);
      let startSeq = 0;
      if (snap) {
        this.engine.loadBook(symbol, snap.orders);
        startSeq = snap.sequence;
        this.logger.log(`Loaded snapshot for ${symbol} at seq=${startSeq}`);
      }
      const events = await this.eventLog.getEventsAfter(symbol, startSeq);
      let count = 0;
      for (const event of events) {
        if (event.type === EventType.ORDER_SUBMITTED) {
          const result = await this.engine.replayOrder(event.payload.order as Order);
          // Sync live_orders for any resting orders that got filled during replay
          if (result.affectedOrders.length > 0) {
            await Promise.all(result.affectedOrders.map((o) => this.eventLog.upsertOrder(o)));
          }
          await this.eventLog.upsertOrder(result.order);
          count++;
        } else if (event.type === EventType.ORDER_CANCELLED) {
          const cancelled = await this.engine.cancelOrder((event.payload.order as Order).id, symbol);
          if (cancelled) await this.eventLog.upsertOrder(cancelled);
          count++;
        }
        this.engine.setSequence(event.sequence);
      }
      this.logger.log(`Replayed ${count} events for ${symbol}`);
    }

    this.engine.setSequence(maxSeq);
    this.logger.log(`Recovery complete. Restored seq=${maxSeq}`);
  }

  // ── Live order placement ──────────────────────────────────────────────────

  async placeOrder(
    dto: CreateOrderDto,
    user: RequestUser,
  ): Promise<{ order: Order; trades: Trade[] }> {
    if (dto.type === OrderType.LIMIT && (dto.price === undefined || dto.price <= 0)) {
      throw new BadRequestException('Limit orders require a positive price');
    }

    const clientOrderId = dto.clientOrderId ?? `${user.id}-${uuidv4()}`;

    const existing = await this.eventLog.isIdempotent(clientOrderId);
    if (existing) {
      throw new ConflictException(`Order ${clientOrderId} already exists`);
    }

    const seq = this.engine.nextSequence();
    const order: Order = {
      id: uuidv4(),
      clientOrderId,
      userId: user.id,
      userDisplayName: user.displayName,
      symbol: dto.symbol,
      side: dto.side,
      type: dto.type,
      price: dto.price ?? 0,
      quantity: dto.quantity,
      filledQuantity: 0,
      remainingQuantity: dto.quantity,
      status: OrderStatus.PENDING,
      timestamp: Date.now(),
      sequence: seq,
    };

    await this.eventLog.logOrderSubmitted(order, seq);
    const result = await this.engine.submitOrder(order);

    // Persist aggressor order's final status
    await this.eventLog.upsertOrder(result.order);

    // Persist and broadcast all resting orders that were (partially) filled
    if (result.affectedOrders.length > 0) {
      await Promise.all(result.affectedOrders.map((o) => this.eventLog.upsertOrder(o)));
      result.affectedOrders.forEach((o) => this.gateway.broadcastOrderUpdate(o));
    }

    if (result.trades.length > 0) {
      await this.eventLog.logTrades(result.trades, seq);
    }

    if (await this.snapshot.shouldSnapshot(dto.symbol)) {
      await this.snapshot.saveSnapshot(
        dto.symbol,
        this.engine.getAllActiveOrders(dto.symbol),
        seq,
      );
    }

    this.gateway.broadcastOrderBook(dto.symbol, this.engine.getOrderBookSnapshot(dto.symbol));
    this.gateway.broadcastTrades(dto.symbol, result.trades);
    this.gateway.broadcastOrderUpdate(result.order);

    return { order: result.order, trades: result.trades };
  }

  async cancelOrder(dto: CancelOrderDto, userId: string): Promise<Order> {
    const seq = this.engine.nextSequence();
    const order = await this.engine.cancelOrder(dto.orderId, dto.symbol);

    if (!order) {
      throw new BadRequestException(`Order ${dto.orderId} not found or already closed`);
    }
    if (order.userId !== userId) {
      throw new ForbiddenException('Cannot cancel another user\'s order');
    }

    await this.eventLog.logOrderCancelled(order, seq);
    await this.eventLog.upsertOrder(order);
    this.gateway.broadcastOrderBook(dto.symbol, this.engine.getOrderBookSnapshot(dto.symbol));
    this.gateway.broadcastOrderUpdate(order);

    return order;
  }

  // ── Batch placement ───────────────────────────────────────────────────────

  async placeBatch(
    dtos: CreateOrderDto[],
    user: RequestUser,
  ): Promise<{ order: Order; trades: Trade[] }[]> {
    const results: { order: Order; trades: Trade[] }[] = [];

    const orders: Order[] = dtos.map((dto) => ({
      id: uuidv4(),
      clientOrderId: dto.clientOrderId ?? `${user.id}-${uuidv4()}`,
      userId: user.id,
      userDisplayName: user.displayName,
      symbol: dto.symbol,
      side: dto.side,
      type: dto.type,
      price: dto.price ?? 0,
      quantity: dto.quantity,
      filledQuantity: 0,
      remainingQuantity: dto.quantity,
      status: OrderStatus.PENDING,
      timestamp: Date.now(),
      sequence: this.engine.nextSequence(),
    }));

    await Promise.all(
      orders.map((order) =>
        this.walBatcher.writeEvent({
          id: uuidv4(), type: 'ORDER_SUBMITTED', symbol: order.symbol,
          sequence: order.sequence, timestamp: order.timestamp, payload: { order },
        }),
      ),
    );

    const matchResults = await this.engine.submitBatch(orders);
    const allTradeDocs: Record<string, any>[] = [];

    matchResults.forEach((result) => {
      result.trades.forEach((t) =>
        allTradeDocs.push({
          id: t.id, symbol: t.symbol, buyOrderId: t.buyOrderId,
          sellOrderId: t.sellOrderId, price: t.price, quantity: t.quantity,
          timestamp: t.timestamp, sequence: t.sequence,
        }),
      );
      results.push({ order: result.order, trades: result.trades });
    });

    if (allTradeDocs.length > 0) {
      this.walBatcher.writeTrades(allTradeDocs).catch((e) =>
        this.logger.error('Trade WAL write failed', e),
      );
    }

    const symbols = new Set(orders.map((o) => o.symbol));
    symbols.forEach((sym) =>
      this.gateway.broadcastOrderBook(sym, this.engine.getOrderBookSnapshot(sym)),
    );

    return results;
  }

  // ── Queries ───────────────────────────────────────────────────────────────

  getOrderBook(symbol: string, depth = 20): OrderBookSnapshot {
    return this.engine.getOrderBookSnapshot(symbol, depth);
  }

  async getRecentTrades(symbol: string, limit = 50): Promise<Trade[]> {
    return this.eventLog.getRecentTrades(symbol, limit);
  }

  async getOrdersByUser(userId: string, symbol?: string, limit = 50): Promise<Order[]> {
    return this.eventLog.getOrdersByUser(userId, symbol, limit);
  }

  async resetDemo(): Promise<void> {
    await Promise.all([
      this.eventLog.resetAllData(),
      this.snapshot.resetAllSnapshots(),
    ]);
    this.engine.resetAll();
    this.logger.log('Demo reset: all data cleared');
  }
}
