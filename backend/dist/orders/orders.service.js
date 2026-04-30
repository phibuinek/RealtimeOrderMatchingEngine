"use strict";
var __decorate = (this && this.__decorate) || function (decorators, target, key, desc) {
    var c = arguments.length, r = c < 3 ? target : desc === null ? desc = Object.getOwnPropertyDescriptor(target, key) : desc, d;
    if (typeof Reflect === "object" && typeof Reflect.decorate === "function") r = Reflect.decorate(decorators, target, key, desc);
    else for (var i = decorators.length - 1; i >= 0; i--) if (d = decorators[i]) r = (c < 3 ? d(r) : c > 3 ? d(target, key, r) : d(target, key)) || r;
    return c > 3 && r && Object.defineProperty(target, key, r), r;
};
var __metadata = (this && this.__metadata) || function (k, v) {
    if (typeof Reflect === "object" && typeof Reflect.metadata === "function") return Reflect.metadata(k, v);
};
var __param = (this && this.__param) || function (paramIndex, decorator) {
    return function (target, key) { decorator(target, key, paramIndex); }
};
var OrdersService_1;
Object.defineProperty(exports, "__esModule", { value: true });
exports.OrdersService = void 0;
const common_1 = require("@nestjs/common");
const uuid_1 = require("uuid");
const matching_engine_service_1 = require("../engine/matching-engine.service");
const event_log_service_1 = require("../persistence/event-log.service");
const snapshot_service_1 = require("../persistence/snapshot.service");
const wal_batcher_service_1 = require("../persistence/wal-batcher.service");
const types_1 = require("../engine/types");
const orders_gateway_1 = require("./orders.gateway");
let OrdersService = OrdersService_1 = class OrdersService {
    constructor(engine, eventLog, snapshot, walBatcher, gateway) {
        this.engine = engine;
        this.eventLog = eventLog;
        this.snapshot = snapshot;
        this.walBatcher = walBatcher;
        this.gateway = gateway;
        this.logger = new common_1.Logger(OrdersService_1.name);
    }
    async onModuleInit() {
        await this.recoverState();
    }
    async recoverState() {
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
                if (event.type === types_1.EventType.ORDER_SUBMITTED) {
                    const result = await this.engine.replayOrder(event.payload.order);
                    if (result.affectedOrders.length > 0) {
                        await Promise.all(result.affectedOrders.map((o) => this.eventLog.upsertOrder(o)));
                    }
                    await this.eventLog.upsertOrder(result.order);
                    count++;
                }
                else if (event.type === types_1.EventType.ORDER_CANCELLED) {
                    const cancelled = await this.engine.cancelOrder(event.payload.order.id, symbol);
                    if (cancelled)
                        await this.eventLog.upsertOrder(cancelled);
                    count++;
                }
                this.engine.setSequence(event.sequence);
            }
            this.logger.log(`Replayed ${count} events for ${symbol}`);
        }
        this.engine.setSequence(maxSeq);
        this.logger.log(`Recovery complete. Restored seq=${maxSeq}`);
    }
    async placeOrder(dto, user) {
        if (dto.type === types_1.OrderType.LIMIT && (dto.price === undefined || dto.price <= 0)) {
            throw new common_1.BadRequestException('Limit orders require a positive price');
        }
        const clientOrderId = dto.clientOrderId ?? `${user.id}-${(0, uuid_1.v4)()}`;
        const existing = await this.eventLog.isIdempotent(clientOrderId);
        if (existing) {
            throw new common_1.ConflictException(`Order ${clientOrderId} already exists`);
        }
        const seq = this.engine.nextSequence();
        const order = {
            id: (0, uuid_1.v4)(),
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
            status: types_1.OrderStatus.PENDING,
            timestamp: Date.now(),
            sequence: seq,
        };
        await this.eventLog.logOrderSubmitted(order, seq);
        const result = await this.engine.submitOrder(order);
        await this.eventLog.upsertOrder(result.order);
        if (result.affectedOrders.length > 0) {
            await Promise.all(result.affectedOrders.map((o) => this.eventLog.upsertOrder(o)));
            result.affectedOrders.forEach((o) => this.gateway.broadcastOrderUpdate(o));
        }
        if (result.trades.length > 0) {
            await this.eventLog.logTrades(result.trades, seq);
        }
        if (await this.snapshot.shouldSnapshot(dto.symbol)) {
            await this.snapshot.saveSnapshot(dto.symbol, this.engine.getAllActiveOrders(dto.symbol), seq);
        }
        this.gateway.broadcastOrderBook(dto.symbol, this.engine.getOrderBookSnapshot(dto.symbol));
        this.gateway.broadcastTrades(dto.symbol, result.trades);
        this.gateway.broadcastOrderUpdate(result.order);
        return { order: result.order, trades: result.trades };
    }
    async cancelOrder(dto, userId) {
        const seq = this.engine.nextSequence();
        const order = await this.engine.cancelOrder(dto.orderId, dto.symbol);
        if (!order) {
            throw new common_1.BadRequestException(`Order ${dto.orderId} not found or already closed`);
        }
        if (order.userId !== userId) {
            throw new common_1.ForbiddenException('Cannot cancel another user\'s order');
        }
        await this.eventLog.logOrderCancelled(order, seq);
        await this.eventLog.upsertOrder(order);
        this.gateway.broadcastOrderBook(dto.symbol, this.engine.getOrderBookSnapshot(dto.symbol));
        this.gateway.broadcastOrderUpdate(order);
        return order;
    }
    async placeBatch(dtos, user) {
        const results = [];
        const orders = dtos.map((dto) => ({
            id: (0, uuid_1.v4)(),
            clientOrderId: dto.clientOrderId ?? `${user.id}-${(0, uuid_1.v4)()}`,
            userId: user.id,
            userDisplayName: user.displayName,
            symbol: dto.symbol,
            side: dto.side,
            type: dto.type,
            price: dto.price ?? 0,
            quantity: dto.quantity,
            filledQuantity: 0,
            remainingQuantity: dto.quantity,
            status: types_1.OrderStatus.PENDING,
            timestamp: Date.now(),
            sequence: this.engine.nextSequence(),
        }));
        await Promise.all(orders.map((order) => this.walBatcher.writeEvent({
            id: (0, uuid_1.v4)(), type: 'ORDER_SUBMITTED', symbol: order.symbol,
            sequence: order.sequence, timestamp: order.timestamp, payload: { order },
        })));
        const matchResults = await this.engine.submitBatch(orders);
        const allTradeDocs = [];
        matchResults.forEach((result) => {
            result.trades.forEach((t) => allTradeDocs.push({
                id: t.id, symbol: t.symbol, buyOrderId: t.buyOrderId,
                sellOrderId: t.sellOrderId, price: t.price, quantity: t.quantity,
                timestamp: t.timestamp, sequence: t.sequence,
            }));
            results.push({ order: result.order, trades: result.trades });
        });
        if (allTradeDocs.length > 0) {
            this.walBatcher.writeTrades(allTradeDocs).catch((e) => this.logger.error('Trade WAL write failed', e));
        }
        const symbols = new Set(orders.map((o) => o.symbol));
        symbols.forEach((sym) => this.gateway.broadcastOrderBook(sym, this.engine.getOrderBookSnapshot(sym)));
        return results;
    }
    getOrderBook(symbol, depth = 20) {
        return this.engine.getOrderBookSnapshot(symbol, depth);
    }
    async getRecentTrades(symbol, limit = 50) {
        return this.eventLog.getRecentTrades(symbol, limit);
    }
    async getOrdersByUser(userId, symbol, limit = 50) {
        return this.eventLog.getOrdersByUser(userId, symbol, limit);
    }
    async resetDemo() {
        await Promise.all([
            this.eventLog.resetAllData(),
            this.snapshot.resetAllSnapshots(),
        ]);
        this.engine.resetAll();
        this.logger.log('Demo reset: all data cleared');
    }
};
exports.OrdersService = OrdersService;
exports.OrdersService = OrdersService = OrdersService_1 = __decorate([
    (0, common_1.Injectable)(),
    __param(4, (0, common_1.Inject)((0, common_1.forwardRef)(() => orders_gateway_1.OrdersGateway))),
    __metadata("design:paramtypes", [matching_engine_service_1.MatchingEngineService,
        event_log_service_1.EventLogService,
        snapshot_service_1.SnapshotService,
        wal_batcher_service_1.WalBatcherService,
        orders_gateway_1.OrdersGateway])
], OrdersService);
//# sourceMappingURL=orders.service.js.map