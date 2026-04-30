export declare enum OrderSide {
    BUY = "BUY",
    SELL = "SELL"
}
export declare enum OrderType {
    LIMIT = "LIMIT",
    MARKET = "MARKET"
}
export declare enum OrderStatus {
    PENDING = "PENDING",
    OPEN = "OPEN",
    PARTIALLY_FILLED = "PARTIALLY_FILLED",
    FILLED = "FILLED",
    CANCELLED = "CANCELLED",
    REJECTED = "REJECTED"
}
export declare enum EventType {
    ORDER_SUBMITTED = "ORDER_SUBMITTED",
    ORDER_MATCHED = "ORDER_MATCHED",
    ORDER_CANCELLED = "ORDER_CANCELLED",
    ORDER_REJECTED = "ORDER_REJECTED",
    SNAPSHOT = "SNAPSHOT"
}
export interface Order {
    id: string;
    clientOrderId: string;
    userId: string;
    userDisplayName: string;
    symbol: string;
    side: OrderSide;
    type: OrderType;
    price: number;
    quantity: number;
    filledQuantity: number;
    remainingQuantity: number;
    status: OrderStatus;
    timestamp: number;
    sequence: number;
}
export interface Trade {
    id: string;
    symbol: string;
    buyOrderId: string;
    sellOrderId: string;
    price: number;
    quantity: number;
    timestamp: number;
    sequence: number;
}
export interface MatchResult {
    order: Order;
    trades: Trade[];
    affectedOrders: Order[];
}
export interface OrderBookLevel {
    price: number;
    quantity: number;
    orderCount: number;
}
export interface OrderBookSnapshot {
    symbol: string;
    bids: OrderBookLevel[];
    asks: OrderBookLevel[];
    timestamp: number;
}
export interface OrderEvent {
    id: string;
    type: EventType;
    symbol: string;
    sequence: number;
    timestamp: number;
    payload: Record<string, any>;
}
