import {
  WebSocketGateway,
  WebSocketServer,
  SubscribeMessage,
  MessageBody,
  ConnectedSocket,
  OnGatewayConnection,
  OnGatewayDisconnect,
} from '@nestjs/websockets';
import { Server, Socket } from 'socket.io';
import { Logger } from '@nestjs/common';
import { Order, Trade, OrderBookSnapshot } from '../engine/types';

@WebSocketGateway({
  cors: {
    origin: '*',
    methods: ['GET', 'POST'],
  },
  namespace: '/',
})
export class OrdersGateway implements OnGatewayConnection, OnGatewayDisconnect {
  @WebSocketServer()
  server: Server;

  private readonly logger = new Logger(OrdersGateway.name);

  handleConnection(client: Socket) {
    this.logger.log(`Client connected: ${client.id}`);
  }

  handleDisconnect(client: Socket) {
    this.logger.log(`Client disconnected: ${client.id}`);
  }

  @SubscribeMessage('subscribe')
  handleSubscribe(
    @MessageBody() data: { symbol: string },
    @ConnectedSocket() client: Socket,
  ) {
    client.join(`orderbook:${data.symbol}`);
    client.join(`trades:${data.symbol}`);
    this.logger.log(`Client ${client.id} subscribed to ${data.symbol}`);
    return { event: 'subscribed', symbol: data.symbol };
  }

  @SubscribeMessage('unsubscribe')
  handleUnsubscribe(
    @MessageBody() data: { symbol: string },
    @ConnectedSocket() client: Socket,
  ) {
    client.leave(`orderbook:${data.symbol}`);
    client.leave(`trades:${data.symbol}`);
    return { event: 'unsubscribed', symbol: data.symbol };
  }

  broadcastOrderBook(symbol: string, snapshot: OrderBookSnapshot): void {
    this.server?.to(`orderbook:${symbol}`).emit('orderbook_update', snapshot);
  }

  broadcastTrades(symbol: string, trades: Trade[]): void {
    if (trades.length === 0 || !this.server) return;
    this.server.to(`trades:${symbol}`).emit('trades', trades);
  }

  broadcastOrderUpdate(order: Order): void {
    this.server?.emit(`order:${order.id}`, order);
  }
}
