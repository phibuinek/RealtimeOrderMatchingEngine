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
var WalBatcherService_1;
Object.defineProperty(exports, "__esModule", { value: true });
exports.WalBatcherService = void 0;
const common_1 = require("@nestjs/common");
const mongoose_1 = require("@nestjs/mongoose");
const mongoose_2 = require("mongoose");
const order_event_schema_1 = require("./schemas/order-event.schema");
const trade_schema_1 = require("./schemas/trade.schema");
let WalBatcherService = WalBatcherService_1 = class WalBatcherService {
    constructor(eventModel, tradeModel) {
        this.eventModel = eventModel;
        this.tradeModel = tradeModel;
        this.logger = new common_1.Logger(WalBatcherService_1.name);
        this.eventQueue = [];
        this.tradeQueue = [];
        this.flushTimer = null;
        this.FLUSH_INTERVAL_MS = 5;
        this.MAX_BATCH_SIZE = 1000;
    }
    async writeEvent(doc) {
        return new Promise((resolve, reject) => {
            this.eventQueue.push({ doc, resolve, reject });
            this.scheduleFlush();
            if (this.eventQueue.length >= this.MAX_BATCH_SIZE)
                this.flush();
        });
    }
    async writeTrades(docs) {
        if (docs.length === 0)
            return;
        return new Promise((resolve, reject) => {
            let pending = docs.length;
            const done = () => { if (--pending === 0)
                resolve(); };
            docs.forEach((doc) => this.tradeQueue.push({ doc, resolve: done, reject }));
            this.scheduleFlush();
            if (this.tradeQueue.length >= this.MAX_BATCH_SIZE)
                this.flush();
        });
    }
    scheduleFlush() {
        if (this.flushTimer)
            return;
        this.flushTimer = setTimeout(() => this.flush(), this.FLUSH_INTERVAL_MS);
    }
    async flush() {
        if (this.flushTimer) {
            clearTimeout(this.flushTimer);
            this.flushTimer = null;
        }
        const events = this.eventQueue.splice(0);
        const trades = this.tradeQueue.splice(0);
        const writes = [];
        if (events.length > 0) {
            writes.push(this.eventModel
                .insertMany(events.map((e) => e.doc), { ordered: false })
                .then(() => events.forEach((e) => e.resolve()))
                .catch((err) => events.forEach((e) => e.reject(err))));
        }
        if (trades.length > 0) {
            writes.push(this.tradeModel
                .insertMany(trades.map((t) => t.doc), { ordered: false })
                .then(() => trades.forEach((t) => t.resolve()))
                .catch((err) => trades.forEach((t) => t.reject(err))));
        }
        await Promise.all(writes);
    }
    async onModuleDestroy() {
        await this.flush();
    }
};
exports.WalBatcherService = WalBatcherService;
exports.WalBatcherService = WalBatcherService = WalBatcherService_1 = __decorate([
    (0, common_1.Injectable)(),
    __param(0, (0, mongoose_1.InjectModel)(order_event_schema_1.OrderEventRecord.name)),
    __param(1, (0, mongoose_1.InjectModel)(trade_schema_1.TradeRecord.name)),
    __metadata("design:paramtypes", [mongoose_2.Model,
        mongoose_2.Model])
], WalBatcherService);
//# sourceMappingURL=wal-batcher.service.js.map