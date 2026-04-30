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
var SnapshotService_1;
Object.defineProperty(exports, "__esModule", { value: true });
exports.SnapshotService = void 0;
const common_1 = require("@nestjs/common");
const mongoose_1 = require("@nestjs/mongoose");
const mongoose_2 = require("mongoose");
const uuid_1 = require("uuid");
const snapshot_schema_1 = require("./schemas/snapshot.schema");
const SNAPSHOT_INTERVAL = 1000;
let SnapshotService = SnapshotService_1 = class SnapshotService {
    constructor(snapshotModel) {
        this.snapshotModel = snapshotModel;
        this.logger = new common_1.Logger(SnapshotService_1.name);
        this.eventCountSinceSnapshot = new Map();
    }
    async shouldSnapshot(symbol) {
        const count = (this.eventCountSinceSnapshot.get(symbol) ?? 0) + 1;
        this.eventCountSinceSnapshot.set(symbol, count);
        return count >= SNAPSHOT_INTERVAL;
    }
    async saveSnapshot(symbol, orders, sequence) {
        this.eventCountSinceSnapshot.set(symbol, 0);
        await this.snapshotModel.create({
            id: (0, uuid_1.v4)(),
            symbol,
            sequence,
            orders,
            timestamp: Date.now(),
        });
        this.logger.log(`Snapshot saved for ${symbol} at seq=${sequence}`);
    }
    async resetAllSnapshots() {
        this.eventCountSinceSnapshot.clear();
        await this.snapshotModel.deleteMany({});
    }
    async getLatestSnapshot(symbol) {
        const doc = await this.snapshotModel
            .findOne({ symbol })
            .sort({ sequence: -1 })
            .lean();
        if (!doc)
            return null;
        return {
            orders: doc.orders,
            sequence: doc.sequence,
        };
    }
};
exports.SnapshotService = SnapshotService;
exports.SnapshotService = SnapshotService = SnapshotService_1 = __decorate([
    (0, common_1.Injectable)(),
    __param(0, (0, mongoose_1.InjectModel)(snapshot_schema_1.SnapshotRecord.name)),
    __metadata("design:paramtypes", [mongoose_2.Model])
], SnapshotService);
//# sourceMappingURL=snapshot.service.js.map