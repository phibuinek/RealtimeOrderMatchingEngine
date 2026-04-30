import { Order, OrderSide, OrderBookSnapshot } from './types';
export declare class PriceLevel {
    readonly price: number;
    orders: Order[];
    constructor(price: number);
    get totalVolume(): number;
    addOrder(order: Order): void;
    removeOrder(orderId: string): boolean;
    get isEmpty(): boolean;
}
export declare class OrderBook {
    readonly symbol: string;
    private bids;
    private asks;
    private orderIndex;
    constructor(symbol: string);
    private bidInsertPos;
    private askInsertPos;
    addOrder(order: Order): void;
    removeOrder(orderId: string): boolean;
    getOrder(orderId: string): Order | null;
    get bestBid(): PriceLevel | null;
    get bestAsk(): PriceLevel | null;
    removePriceLevel(side: OrderSide, price: number): void;
    getSnapshot(depth?: number): OrderBookSnapshot;
    getAllOrders(): Order[];
    removeFromIndex(orderId: string): void;
    loadOrders(orders: Order[]): void;
}
