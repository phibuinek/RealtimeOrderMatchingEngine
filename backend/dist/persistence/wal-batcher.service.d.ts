import { OnModuleDestroy } from '@nestjs/common';
import { Model } from 'mongoose';
import { OrderEventDocument } from './schemas/order-event.schema';
import { TradeDocument } from './schemas/trade.schema';
export declare class WalBatcherService implements OnModuleDestroy {
    private readonly eventModel;
    private readonly tradeModel;
    private readonly logger;
    private eventQueue;
    private tradeQueue;
    private flushTimer;
    private readonly FLUSH_INTERVAL_MS;
    private readonly MAX_BATCH_SIZE;
    constructor(eventModel: Model<OrderEventDocument>, tradeModel: Model<TradeDocument>);
    writeEvent(doc: Record<string, any>): Promise<void>;
    writeTrades(docs: Record<string, any>[]): Promise<void>;
    private scheduleFlush;
    private flush;
    onModuleDestroy(): Promise<void>;
}
