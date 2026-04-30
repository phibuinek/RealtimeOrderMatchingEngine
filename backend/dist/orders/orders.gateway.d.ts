import { OnGatewayConnection, OnGatewayDisconnect } from '@nestjs/websockets';
import { Server, Socket } from 'socket.io';
import { Order, Trade, OrderBookSnapshot } from '../engine/types';
export declare class OrdersGateway implements OnGatewayConnection, OnGatewayDisconnect {
    server: Server;
    private readonly logger;
    handleConnection(client: Socket): void;
    handleDisconnect(client: Socket): void;
    handleSubscribe(data: {
        symbol: string;
    }, client: Socket): {
        event: string;
        symbol: string;
    };
    handleUnsubscribe(data: {
        symbol: string;
    }, client: Socket): {
        event: string;
        symbol: string;
    };
    broadcastOrderBook(symbol: string, snapshot: OrderBookSnapshot): void;
    broadcastTrades(symbol: string, trades: Trade[]): void;
    broadcastOrderUpdate(order: Order): void;
}
