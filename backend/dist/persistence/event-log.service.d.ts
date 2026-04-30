import { Model } from 'mongoose';
import { OrderEvent, Order, Trade } from '../engine/types';
import { OrderEventDocument } from './schemas/order-event.schema';
import { TradeDocument } from './schemas/trade.schema';
import { LiveOrderDocument } from './schemas/live-order.schema';
export declare class EventLogService {
    private readonly eventModel;
    private readonly tradeModel;
    private readonly liveOrderModel;
    private readonly logger;
    constructor(eventModel: Model<OrderEventDocument>, tradeModel: Model<TradeDocument>, liveOrderModel: Model<LiveOrderDocument>);
    logOrderSubmitted(order: Order, sequence: number): Promise<void>;
    logTrades(trades: Trade[], sequence: number): Promise<void>;
    logOrderCancelled(order: Order, sequence: number): Promise<void>;
    getEventsAfter(symbol: string, afterSequence: number): Promise<OrderEvent[]>;
    getMaxSequence(): Promise<number>;
    getRecentTrades(symbol: string, limit?: number): Promise<Trade[]>;
    isIdempotent(clientOrderId: string): Promise<Order | null>;
    resetAllData(): Promise<void>;
    upsertOrder(order: Order): Promise<void>;
    getOrdersByUser(userId: string, symbol?: string, limit?: number): Promise<Order[]>;
}
