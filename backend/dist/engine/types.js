"use strict";
Object.defineProperty(exports, "__esModule", { value: true });
exports.EventType = exports.OrderStatus = exports.OrderType = exports.OrderSide = void 0;
var OrderSide;
(function (OrderSide) {
    OrderSide["BUY"] = "BUY";
    OrderSide["SELL"] = "SELL";
})(OrderSide || (exports.OrderSide = OrderSide = {}));
var OrderType;
(function (OrderType) {
    OrderType["LIMIT"] = "LIMIT";
    OrderType["MARKET"] = "MARKET";
})(OrderType || (exports.OrderType = OrderType = {}));
var OrderStatus;
(function (OrderStatus) {
    OrderStatus["PENDING"] = "PENDING";
    OrderStatus["OPEN"] = "OPEN";
    OrderStatus["PARTIALLY_FILLED"] = "PARTIALLY_FILLED";
    OrderStatus["FILLED"] = "FILLED";
    OrderStatus["CANCELLED"] = "CANCELLED";
    OrderStatus["REJECTED"] = "REJECTED";
})(OrderStatus || (exports.OrderStatus = OrderStatus = {}));
var EventType;
(function (EventType) {
    EventType["ORDER_SUBMITTED"] = "ORDER_SUBMITTED";
    EventType["ORDER_MATCHED"] = "ORDER_MATCHED";
    EventType["ORDER_CANCELLED"] = "ORDER_CANCELLED";
    EventType["ORDER_REJECTED"] = "ORDER_REJECTED";
    EventType["SNAPSHOT"] = "SNAPSHOT";
})(EventType || (exports.EventType = EventType = {}));
//# sourceMappingURL=types.js.map