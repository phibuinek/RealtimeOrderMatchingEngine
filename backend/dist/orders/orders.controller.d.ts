import { OrdersService } from './orders.service';
import { CreateOrderDto } from './dto/create-order.dto';
import { CancelOrderDto } from './dto/cancel-order.dto';
export declare class OrdersController {
    private readonly ordersService;
    constructor(ordersService: OrdersService);
    placeOrder(dto: CreateOrderDto, req: any): Promise<{
        latencyMs: number;
        order: import("../engine/types").Order;
        trades: import("../engine/types").Trade[];
    }>;
    placeBatch(body: {
        orders: CreateOrderDto[];
    }, req: any): Promise<{
        results: {
            order: import("../engine/types").Order;
            trades: import("../engine/types").Trade[];
        }[];
        count: number;
        latencyMs: number;
    }>;
    cancelOrder(dto: CancelOrderDto, req: any): Promise<{
        order: import("../engine/types").Order;
    }>;
    getMyOrders(req: any, symbol?: string, limit?: string): Promise<{
        orders: import("../engine/types").Order[];
    }>;
    getOrderBook(symbol: string, depth?: string): import("../engine/types").OrderBookSnapshot;
    getTrades(symbol: string, limit?: string): Promise<{
        trades: import("../engine/types").Trade[];
    }>;
    health(): {
        status: string;
        timestamp: string;
    };
    resetDemo(): Promise<{
        ok: boolean;
        message: string;
    }>;
}
