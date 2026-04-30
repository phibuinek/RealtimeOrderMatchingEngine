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
Object.defineProperty(exports, "__esModule", { value: true });
exports.OrderEventSchema = exports.OrderEventRecord = void 0;
const mongoose_1 = require("@nestjs/mongoose");
let OrderEventRecord = class OrderEventRecord {
};
exports.OrderEventRecord = OrderEventRecord;
__decorate([
    (0, mongoose_1.Prop)({ required: true, unique: true }),
    __metadata("design:type", String)
], OrderEventRecord.prototype, "id", void 0);
__decorate([
    (0, mongoose_1.Prop)({ required: true, index: true }),
    __metadata("design:type", String)
], OrderEventRecord.prototype, "type", void 0);
__decorate([
    (0, mongoose_1.Prop)({ required: true, index: true }),
    __metadata("design:type", String)
], OrderEventRecord.prototype, "symbol", void 0);
__decorate([
    (0, mongoose_1.Prop)({ required: true, unique: true, index: true }),
    __metadata("design:type", Number)
], OrderEventRecord.prototype, "sequence", void 0);
__decorate([
    (0, mongoose_1.Prop)({ required: true }),
    __metadata("design:type", Number)
], OrderEventRecord.prototype, "timestamp", void 0);
__decorate([
    (0, mongoose_1.Prop)({ type: Object, required: true }),
    __metadata("design:type", Object)
], OrderEventRecord.prototype, "payload", void 0);
exports.OrderEventRecord = OrderEventRecord = __decorate([
    (0, mongoose_1.Schema)({ collection: 'order_events', timestamps: false })
], OrderEventRecord);
exports.OrderEventSchema = mongoose_1.SchemaFactory.createForClass(OrderEventRecord);
exports.OrderEventSchema.index({ symbol: 1, sequence: 1 });
//# sourceMappingURL=order-event.schema.js.map