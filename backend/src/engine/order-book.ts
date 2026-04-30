import { Order, OrderSide, OrderBookLevel, OrderBookSnapshot } from './types';

export class PriceLevel {
  readonly price: number;
  orders: Order[] = [];

  constructor(price: number) {
    this.price = price;
  }

  get totalVolume(): number {
    return this.orders.reduce((sum, o) => sum + o.remainingQuantity, 0);
  }

  addOrder(order: Order): void {
    this.orders.push(order);
  }

  removeOrder(orderId: string): boolean {
    const idx = this.orders.findIndex((o) => o.id === orderId);
    if (idx === -1) return false;
    this.orders.splice(idx, 1);
    return true;
  }

  get isEmpty(): boolean {
    return this.orders.length === 0;
  }
}

export class OrderBook {
  readonly symbol: string;
  // bids: sorted DESC (highest price first)
  private bids: PriceLevel[] = [];
  // asks: sorted ASC (lowest price first)
  private asks: PriceLevel[] = [];
  private orderIndex = new Map<string, { side: OrderSide; level: PriceLevel }>();

  constructor(symbol: string) {
    this.symbol = symbol;
  }

  // Binary search: bids sorted DESC, find position for given price
  private bidInsertPos(price: number): number {
    let lo = 0,
      hi = this.bids.length;
    while (lo < hi) {
      const mid = (lo + hi) >> 1;
      if (this.bids[mid].price > price) lo = mid + 1;
      else hi = mid;
    }
    return lo;
  }

  // Binary search: asks sorted ASC, find position for given price
  private askInsertPos(price: number): number {
    let lo = 0,
      hi = this.asks.length;
    while (lo < hi) {
      const mid = (lo + hi) >> 1;
      if (this.asks[mid].price < price) lo = mid + 1;
      else hi = mid;
    }
    return lo;
  }

  addOrder(order: Order): void {
    const levels = order.side === OrderSide.BUY ? this.bids : this.asks;
    const pos =
      order.side === OrderSide.BUY
        ? this.bidInsertPos(order.price)
        : this.askInsertPos(order.price);

    let level: PriceLevel;
    if (pos < levels.length && levels[pos].price === order.price) {
      level = levels[pos];
    } else {
      level = new PriceLevel(order.price);
      levels.splice(pos, 0, level);
    }
    level.addOrder(order);
    this.orderIndex.set(order.id, { side: order.side, level });
  }

  removeOrder(orderId: string): boolean {
    const entry = this.orderIndex.get(orderId);
    if (!entry) return false;
    const removed = entry.level.removeOrder(orderId);
    if (removed) {
      this.orderIndex.delete(orderId);
      if (entry.level.isEmpty) {
        const levels = entry.side === OrderSide.BUY ? this.bids : this.asks;
        const idx = levels.indexOf(entry.level);
        if (idx !== -1) levels.splice(idx, 1);
      }
    }
    return removed;
  }

  getOrder(orderId: string): Order | null {
    const entry = this.orderIndex.get(orderId);
    if (!entry) return null;
    return entry.level.orders.find((o) => o.id === orderId) || null;
  }

  get bestBid(): PriceLevel | null {
    return this.bids.length > 0 ? this.bids[0] : null;
  }

  get bestAsk(): PriceLevel | null {
    return this.asks.length > 0 ? this.asks[0] : null;
  }

  removePriceLevel(side: OrderSide, price: number): void {
    const levels = side === OrderSide.BUY ? this.bids : this.asks;
    const idx = levels.findIndex((l) => l.price === price);
    if (idx !== -1) {
      const level = levels[idx];
      level.orders.forEach((o) => this.orderIndex.delete(o.id));
      levels.splice(idx, 1);
    }
  }

  getSnapshot(depth = 20): OrderBookSnapshot {
    const mapLevel = (l: PriceLevel): OrderBookLevel => ({
      price: l.price,
      quantity: l.totalVolume,
      orderCount: l.orders.length,
    });

    return {
      symbol: this.symbol,
      bids: this.bids.slice(0, depth).map(mapLevel),
      asks: this.asks.slice(0, depth).map(mapLevel),
      timestamp: Date.now(),
    };
  }

  // Returns all active orders (for snapshot/recovery)
  getAllOrders(): Order[] {
    const orders: Order[] = [];
    this.bids.forEach((l) => orders.push(...l.orders));
    this.asks.forEach((l) => orders.push(...l.orders));
    return orders;
  }

  // Remove order from index only (used when the order array was already mutated)
  removeFromIndex(orderId: string): void {
    this.orderIndex.delete(orderId);
  }

  // Restore from persisted orders
  loadOrders(orders: Order[]): void {
    this.bids = [];
    this.asks = [];
    this.orderIndex.clear();
    orders.forEach((o) => this.addOrder(o));
  }
}
