"use strict";
Object.defineProperty(exports, "__esModule", { value: true });
exports.OrderBook = exports.PriceLevel = void 0;
const types_1 = require("./types");
class PriceLevel {
    constructor(price) {
        this.orders = [];
        this.price = price;
    }
    get totalVolume() {
        return this.orders.reduce((sum, o) => sum + o.remainingQuantity, 0);
    }
    addOrder(order) {
        this.orders.push(order);
    }
    removeOrder(orderId) {
        const idx = this.orders.findIndex((o) => o.id === orderId);
        if (idx === -1)
            return false;
        this.orders.splice(idx, 1);
        return true;
    }
    get isEmpty() {
        return this.orders.length === 0;
    }
}
exports.PriceLevel = PriceLevel;
class OrderBook {
    constructor(symbol) {
        this.bids = [];
        this.asks = [];
        this.orderIndex = new Map();
        this.symbol = symbol;
    }
    bidInsertPos(price) {
        let lo = 0, hi = this.bids.length;
        while (lo < hi) {
            const mid = (lo + hi) >> 1;
            if (this.bids[mid].price > price)
                lo = mid + 1;
            else
                hi = mid;
        }
        return lo;
    }
    askInsertPos(price) {
        let lo = 0, hi = this.asks.length;
        while (lo < hi) {
            const mid = (lo + hi) >> 1;
            if (this.asks[mid].price < price)
                lo = mid + 1;
            else
                hi = mid;
        }
        return lo;
    }
    addOrder(order) {
        const levels = order.side === types_1.OrderSide.BUY ? this.bids : this.asks;
        const pos = order.side === types_1.OrderSide.BUY
            ? this.bidInsertPos(order.price)
            : this.askInsertPos(order.price);
        let level;
        if (pos < levels.length && levels[pos].price === order.price) {
            level = levels[pos];
        }
        else {
            level = new PriceLevel(order.price);
            levels.splice(pos, 0, level);
        }
        level.addOrder(order);
        this.orderIndex.set(order.id, { side: order.side, level });
    }
    removeOrder(orderId) {
        const entry = this.orderIndex.get(orderId);
        if (!entry)
            return false;
        const removed = entry.level.removeOrder(orderId);
        if (removed) {
            this.orderIndex.delete(orderId);
            if (entry.level.isEmpty) {
                const levels = entry.side === types_1.OrderSide.BUY ? this.bids : this.asks;
                const idx = levels.indexOf(entry.level);
                if (idx !== -1)
                    levels.splice(idx, 1);
            }
        }
        return removed;
    }
    getOrder(orderId) {
        const entry = this.orderIndex.get(orderId);
        if (!entry)
            return null;
        return entry.level.orders.find((o) => o.id === orderId) || null;
    }
    get bestBid() {
        return this.bids.length > 0 ? this.bids[0] : null;
    }
    get bestAsk() {
        return this.asks.length > 0 ? this.asks[0] : null;
    }
    removePriceLevel(side, price) {
        const levels = side === types_1.OrderSide.BUY ? this.bids : this.asks;
        const idx = levels.findIndex((l) => l.price === price);
        if (idx !== -1) {
            const level = levels[idx];
            level.orders.forEach((o) => this.orderIndex.delete(o.id));
            levels.splice(idx, 1);
        }
    }
    getSnapshot(depth = 20) {
        const mapLevel = (l) => ({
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
    getAllOrders() {
        const orders = [];
        this.bids.forEach((l) => orders.push(...l.orders));
        this.asks.forEach((l) => orders.push(...l.orders));
        return orders;
    }
    removeFromIndex(orderId) {
        this.orderIndex.delete(orderId);
    }
    loadOrders(orders) {
        this.bids = [];
        this.asks = [];
        this.orderIndex.clear();
        orders.forEach((o) => this.addOrder(o));
    }
}
exports.OrderBook = OrderBook;
//# sourceMappingURL=order-book.js.map