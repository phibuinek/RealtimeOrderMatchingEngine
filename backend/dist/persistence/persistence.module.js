"use strict";
var __decorate = (this && this.__decorate) || function (decorators, target, key, desc) {
    var c = arguments.length, r = c < 3 ? target : desc === null ? desc = Object.getOwnPropertyDescriptor(target, key) : desc, d;
    if (typeof Reflect === "object" && typeof Reflect.decorate === "function") r = Reflect.decorate(decorators, target, key, desc);
    else for (var i = decorators.length - 1; i >= 0; i--) if (d = decorators[i]) r = (c < 3 ? d(r) : c > 3 ? d(target, key, r) : d(target, key)) || r;
    return c > 3 && r && Object.defineProperty(target, key, r), r;
};
Object.defineProperty(exports, "__esModule", { value: true });
exports.PersistenceModule = void 0;
const common_1 = require("@nestjs/common");
const mongoose_1 = require("@nestjs/mongoose");
const order_event_schema_1 = require("./schemas/order-event.schema");
const trade_schema_1 = require("./schemas/trade.schema");
const snapshot_schema_1 = require("./schemas/snapshot.schema");
const live_order_schema_1 = require("./schemas/live-order.schema");
const event_log_service_1 = require("./event-log.service");
const snapshot_service_1 = require("./snapshot.service");
const wal_batcher_service_1 = require("./wal-batcher.service");
let PersistenceModule = class PersistenceModule {
};
exports.PersistenceModule = PersistenceModule;
exports.PersistenceModule = PersistenceModule = __decorate([
    (0, common_1.Module)({
        imports: [
            mongoose_1.MongooseModule.forFeature([
                { name: order_event_schema_1.OrderEventRecord.name, schema: order_event_schema_1.OrderEventSchema },
                { name: trade_schema_1.TradeRecord.name, schema: trade_schema_1.TradeSchema },
                { name: snapshot_schema_1.SnapshotRecord.name, schema: snapshot_schema_1.SnapshotSchema },
                { name: live_order_schema_1.LiveOrderRecord.name, schema: live_order_schema_1.LiveOrderSchema },
            ]),
        ],
        providers: [event_log_service_1.EventLogService, snapshot_service_1.SnapshotService, wal_batcher_service_1.WalBatcherService],
        exports: [event_log_service_1.EventLogService, snapshot_service_1.SnapshotService, wal_batcher_service_1.WalBatcherService],
    })
], PersistenceModule);
//# sourceMappingURL=persistence.module.js.map