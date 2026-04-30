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
var EventLogService_1;
Object.defineProperty(exports, "__esModule", { value: true });
exports.EventLogService = void 0;
const common_1 = require("@nestjs/common");
const mongoose_1 = require("@nestjs/mongoose");
const mongoose_2 = require("mongoose");
const uuid_1 = require("uuid");
const types_1 = require("../engine/types");
const order_event_schema_1 = require("./schemas/order-event.schema");
const trade_schema_1 = require("./schemas/trade.schema");
const live_order_schema_1 = require("./schemas/live-order.schema");
let EventLogService = EventLogService_1 = class EventLogService {
    constructor(eventModel, tradeModel, liveOrderModel) {
        this.eventModel = eventModel;
        this.tradeModel = tradeModel;
        this.liveOrderModel = liveOrderModel;
        this.logger = new common_1.Logger(EventLogService_1.name);
    }
    async logOrderSubmitted(order, sequence) {
        await this.eventModel.create({
            id: (0, uuid_1.v4)(),
            type: types_1.EventType.ORDER_SUBMITTED,
            symbol: order.symbol,
            sequence,
            timestamp: Date.now(),
            payload: { order },
        });
    }
    async logTrades(trades, sequence) {
        if (trades.length === 0)
            return;
        const eventDocs = trades.map((trade) => ({
            id: (0, uuid_1.v4)(),
            type: types_1.EventType.ORDER_MATCHED,
            symbol: trade.symbol,
            sequence: trade.sequence,
            timestamp: trade.timestamp,
            payload: { trade },
        }));
        const tradeDocs = trades.map((t) => ({
            id: t.id,
            symbol: t.symbol,
            buyOrderId: t.buyOrderId,
            sellOrderId: t.sellOrderId,
            price: t.price,
            quantity: t.quantity,
            timestamp: t.timestamp,
            sequence: t.sequence,
        }));
        await Promise.all([
            this.eventModel.insertMany(eventDocs, { ordered: false }),
            this.tradeModel.insertMany(tradeDocs, { ordered: false }),
        ]);
    }
    async logOrderCancelled(order, sequence) {
        await this.eventModel.create({
            id: (0, uuid_1.v4)(),
            type: types_1.EventType.ORDER_CANCELLED,
            symbol: order.symbol,
            sequence,
            timestamp: Date.now(),
            payload: { order },
        });
    }
    async getEventsAfter(symbol, afterSequence) {
        const filter = { sequence: { $gt: afterSequence } };
        if (symbol)
            filter.symbol = symbol;
        const docs = await this.eventModel
            .find(filter)
            .sort({ sequence: 1 })
            .lean();
        return docs.map((d) => ({
            id: d.id,
            type: d.type,
            symbol: d.symbol,
            sequence: d.sequence,
            timestamp: d.timestamp,
            payload: d.payload,
        }));
    }
    async getMaxSequence() {
        const doc = await this.eventModel.findOne().sort({ sequence: -1 }).lean();
        return doc?.sequence ?? 0;
    }
    async getRecentTrades(symbol, limit = 50) {
        const docs = await this.tradeModel
            .find({ symbol })
            .sort({ timestamp: -1 })
            .limit(limit)
            .lean();
        return docs.map((d) => ({
            id: d.id,
            symbol: d.symbol,
            buyOrderId: d.buyOrderId,
            sellOrderId: d.sellOrderId,
            price: d.price,
            quantity: d.quantity,
            timestamp: d.timestamp,
            sequence: d.sequence,
        }));
    }
    async isIdempotent(clientOrderId) {
        const doc = await this.eventModel
            .findOne({ 'payload.order.clientOrderId': clientOrderId })
            .lean();
        return doc?.payload?.order ?? null;
    }
    async resetAllData() {
        await Promise.all([
            this.eventModel.deleteMany({}),
            this.tradeModel.deleteMany({}),
            this.liveOrderModel.deleteMany({}),
        ]);
    }
    async upsertOrder(order) {
        await this.liveOrderModel.updateOne({ id: order.id }, {
            $set: {
                id: order.id,
                userId: order.userId,
                symbol: order.symbol,
                side: order.side,
                type: order.type,
                status: order.status,
                price: order.price,
                quantity: order.quantity,
                filledQuantity: order.filledQuantity,
                remainingQuantity: order.remainingQuantity,
                timestamp: order.timestamp,
                sequence: order.sequence,
                clientOrderId: order.clientOrderId,
            },
        }, { upsert: true });
    }
    async getOrdersByUser(userId, symbol, limit = 50) {
        const filter = { userId };
        if (symbol)
            filter.symbol = symbol;
        const docs = await this.liveOrderModel
            .find(filter)
            .sort({ timestamp: -1 })
            .limit(limit)
            .lean();
        return docs.map((d) => ({
            id: d.id,
            clientOrderId: d.clientOrderId,
            userId: d.userId,
            userDisplayName: '',
            symbol: d.symbol,
            side: d.side,
            type: d.type,
            status: d.status,
            price: d.price,
            quantity: d.quantity,
            filledQuantity: d.filledQuantity,
            remainingQuantity: d.remainingQuantity,
            timestamp: d.timestamp,
            sequence: d.sequence,
        }));
    }
};
exports.EventLogService = EventLogService;
exports.EventLogService = EventLogService = EventLogService_1 = __decorate([
    (0, common_1.Injectable)(),
    __param(0, (0, mongoose_1.InjectModel)(order_event_schema_1.OrderEventRecord.name)),
    __param(1, (0, mongoose_1.InjectModel)(trade_schema_1.TradeRecord.name)),
    __param(2, (0, mongoose_1.InjectModel)(live_order_schema_1.LiveOrderRecord.name)),
    __metadata("design:paramtypes", [mongoose_2.Model,
        mongoose_2.Model,
        mongoose_2.Model])
], EventLogService);
//# sourceMappingURL=event-log.service.js.map