"use strict";
var __decorate = (this && this.__decorate) || function (decorators, target, key, desc) {
    var c = arguments.length, r = c < 3 ? target : desc === null ? desc = Object.getOwnPropertyDescriptor(target, key) : desc, d;
    if (typeof Reflect === "object" && typeof Reflect.decorate === "function") r = Reflect.decorate(decorators, target, key, desc);
    else for (var i = decorators.length - 1; i >= 0; i--) if (d = decorators[i]) r = (c < 3 ? d(r) : c > 3 ? d(target, key, r) : d(target, key)) || r;
    return c > 3 && r && Object.defineProperty(target, key, r), r;
};
var MatchingEngineService_1;
Object.defineProperty(exports, "__esModule", { value: true });
exports.MatchingEngineService = void 0;
const common_1 = require("@nestjs/common");
const async_mutex_1 = require("async-mutex");
const uuid_1 = require("uuid");
const types_1 = require("./types");
const order_book_1 = require("./order-book");
let MatchingEngineService = MatchingEngineService_1 = class MatchingEngineService {
    constructor() {
        this.logger = new common_1.Logger(MatchingEngineService_1.name);
        this.mutex = new async_mutex_1.Mutex();
        this.books = new Map();
        this.globalSequence = 0;
        this.replayBuffer = new Map();
        this.replayExpected = new Map();
    }
    onModuleInit() {
        this.logger.log('Matching Engine initialized');
    }
    nextSequence() {
        return ++this.globalSequence;
    }
    setSequence(seq) {
        if (seq > this.globalSequence)
            this.globalSequence = seq;
    }
    async submitOrder(order) {
        return this.mutex.runExclusive(() => this.matchOrder(order));
    }
    async submitBatch(orders) {
        return this.mutex.runExclusive(() => orders.map((o) => this.matchOrder(o)));
    }
    async replayOrder(order) {
        return this.mutex.runExclusive(() => this.matchOrder(order));
    }
    async cancelOrder(orderId, symbol) {
        return this.mutex.runExclusive(() => {
            const book = this.getBook(symbol);
            const order = book.getOrder(orderId);
            if (!order)
                return null;
            book.removeOrder(orderId);
            order.status = types_1.OrderStatus.CANCELLED;
            return order;
        });
    }
    getOrderBookSnapshot(symbol, depth = 20) {
        return this.getBook(symbol).getSnapshot(depth);
    }
    getAllActiveOrders(symbol) {
        return this.getBook(symbol).getAllOrders();
    }
    loadBook(symbol, orders) {
        this.getBook(symbol).loadOrders(orders);
    }
    resetAll() {
        this.books.clear();
        this.globalSequence = 0;
    }
    replayWithSequencing(order) {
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
    drainReplayBuffer(symbol) {
        const buffer = this.replayBuffer.get(symbol);
        if (!buffer)
            return;
        let next = this.replayExpected.get(symbol);
        while (buffer.has(next)) {
            const buffered = buffer.get(next);
            buffer.delete(next);
            this.matchOrder(buffered);
            this.replayExpected.set(symbol, ++next);
        }
    }
    matchOrder(order) {
        const book = this.getBook(order.symbol);
        if (order.type === types_1.OrderType.MARKET) {
            return this.matchMarketOrder(order, book);
        }
        return this.matchLimitOrder(order, book);
    }
    matchLimitOrder(order, book) {
        const trades = [];
        const affectedOrders = [];
        if (order.side === types_1.OrderSide.BUY) {
            while (order.remainingQuantity > 0 && book.bestAsk !== null) {
                if (book.bestAsk.price > order.price)
                    break;
                this.matchAgainstLevel(order, book.bestAsk, book, trades, affectedOrders, types_1.OrderSide.SELL);
            }
        }
        else {
            while (order.remainingQuantity > 0 && book.bestBid !== null) {
                if (book.bestBid.price < order.price)
                    break;
                this.matchAgainstLevel(order, book.bestBid, book, trades, affectedOrders, types_1.OrderSide.BUY);
            }
        }
        this.finalizeOrder(order, book);
        return { order, trades, affectedOrders };
    }
    matchMarketOrder(order, book) {
        const trades = [];
        const affectedOrders = [];
        if (order.side === types_1.OrderSide.BUY) {
            while (order.remainingQuantity > 0 && book.bestAsk !== null) {
                order.price = book.bestAsk.price;
                this.matchAgainstLevel(order, book.bestAsk, book, trades, affectedOrders, types_1.OrderSide.SELL);
            }
        }
        else {
            while (order.remainingQuantity > 0 && book.bestBid !== null) {
                order.price = book.bestBid.price;
                this.matchAgainstLevel(order, book.bestBid, book, trades, affectedOrders, types_1.OrderSide.BUY);
            }
        }
        order.status =
            order.remainingQuantity === 0
                ? types_1.OrderStatus.FILLED
                : order.filledQuantity > 0
                    ? types_1.OrderStatus.PARTIALLY_FILLED
                    : types_1.OrderStatus.REJECTED;
        return { order, trades, affectedOrders };
    }
    matchAgainstLevel(aggressor, level, book, trades, affectedOrders, restingSide) {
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
                resting.status = types_1.OrderStatus.FILLED;
                level.orders.shift();
                book.removeFromIndex(resting.id);
            }
            else {
                resting.status = types_1.OrderStatus.PARTIALLY_FILLED;
            }
            affectedOrders.push(resting);
        }
        if (level.isEmpty) {
            book.removePriceLevel(restingSide, level.price);
        }
    }
    finalizeOrder(order, book) {
        if (order.remainingQuantity === 0) {
            order.status = types_1.OrderStatus.FILLED;
        }
        else if (order.filledQuantity > 0) {
            order.status = types_1.OrderStatus.PARTIALLY_FILLED;
            book.addOrder(order);
        }
        else {
            order.status = types_1.OrderStatus.OPEN;
            book.addOrder(order);
        }
    }
    getBook(symbol) {
        if (!this.books.has(symbol)) {
            this.books.set(symbol, new order_book_1.OrderBook(symbol));
        }
        return this.books.get(symbol);
    }
    createTrade(aggressor, resting, price, quantity, restingSide) {
        const isBuyAggressor = aggressor.side === types_1.OrderSide.BUY;
        return {
            id: (0, uuid_1.v4)(),
            symbol: aggressor.symbol,
            buyOrderId: isBuyAggressor ? aggressor.id : resting.id,
            sellOrderId: isBuyAggressor ? resting.id : aggressor.id,
            price,
            quantity,
            timestamp: Date.now(),
            sequence: this.nextSequence(),
        };
    }
};
exports.MatchingEngineService = MatchingEngineService;
exports.MatchingEngineService = MatchingEngineService = MatchingEngineService_1 = __decorate([
    (0, common_1.Injectable)()
], MatchingEngineService);
//# sourceMappingURL=matching-engine.service.js.map