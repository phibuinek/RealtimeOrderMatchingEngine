import { OnModuleInit } from '@nestjs/common';
import { MatchingEngineService } from '../engine/matching-engine.service';
import { EventLogService } from '../persistence/event-log.service';
import { SnapshotService } from '../persistence/snapshot.service';
import { WalBatcherService } from '../persistence/wal-batcher.service';
import { Order, Trade, OrderBookSnapshot } from '../engine/types';
import { CreateOrderDto } from './dto/create-order.dto';
import { CancelOrderDto } from './dto/cancel-order.dto';
import { OrdersGateway } from './orders.gateway';
interface RequestUser {
    id: string;
    email: string;
    displayName: string;
}
export declare class OrdersService implements OnModuleInit {
    private readonly engine;
    private readonly eventLog;
    private readonly snapshot;
    private readonly walBatcher;
    private readonly gateway;
    private readonly logger;
    constructor(engine: MatchingEngineService, eventLog: EventLogService, snapshot: SnapshotService, walBatcher: WalBatcherService, gateway: OrdersGateway);
    onModuleInit(): Promise<void>;
    private recoverState;
    placeOrder(dto: CreateOrderDto, user: RequestUser): Promise<{
        order: Order;
        trades: Trade[];
    }>;
    cancelOrder(dto: CancelOrderDto, userId: string): Promise<Order>;
    placeBatch(dtos: CreateOrderDto[], user: RequestUser): Promise<{
        order: Order;
        trades: Trade[];
    }[]>;
    getOrderBook(symbol: string, depth?: number): OrderBookSnapshot;
    getRecentTrades(symbol: string, limit?: number): Promise<Trade[]>;
    getOrdersByUser(userId: string, symbol?: string, limit?: number): Promise<Order[]>;
    resetDemo(): Promise<void>;
}
export {};
