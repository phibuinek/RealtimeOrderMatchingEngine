import { Injectable, Logger } from '@nestjs/common';
import { InjectModel } from '@nestjs/mongoose';
import { Model } from 'mongoose';
import { v4 as uuidv4 } from 'uuid';
import { EventType, OrderEvent, Order, Trade } from '../engine/types';
import { OrderEventRecord, OrderEventDocument } from './schemas/order-event.schema';
import { TradeRecord, TradeDocument } from './schemas/trade.schema';
import { LiveOrderRecord, LiveOrderDocument } from './schemas/live-order.schema';

@Injectable()
export class EventLogService {
  private readonly logger = new Logger(EventLogService.name);

  constructor(
    @InjectModel(OrderEventRecord.name)
    private readonly eventModel: Model<OrderEventDocument>,
    @InjectModel(TradeRecord.name)
    private readonly tradeModel: Model<TradeDocument>,
    @InjectModel(LiveOrderRecord.name)
    private readonly liveOrderModel: Model<LiveOrderDocument>,
  ) {}

  async logOrderSubmitted(order: Order, sequence: number): Promise<void> {
    await this.eventModel.create({
      id: uuidv4(),
      type: EventType.ORDER_SUBMITTED,
      symbol: order.symbol,
      sequence,
      timestamp: Date.now(),
      payload: { order },
    });
  }

  async logTrades(trades: Trade[], sequence: number): Promise<void> {
    if (trades.length === 0) return;

    const eventDocs = trades.map((trade) => ({
      id: uuidv4(),
      type: EventType.ORDER_MATCHED,
      symbol: trade.symbol,
      sequence: trade.sequence,
      timestamp: trade.timestamp,
      payload: { trade },
    }));

    const tradeDocs = trades.map((t) => ({
      id: t.id,
      symbol: t.symbol,
      buyOrderId: t.buyOrderId,
      sellOrderId: t.sellOrderId,
      price: t.price,
      quantity: t.quantity,
      timestamp: t.timestamp,
      sequence: t.sequence,
    }));

    // Bulk write for performance
    await Promise.all([
      this.eventModel.insertMany(eventDocs, { ordered: false }),
      this.tradeModel.insertMany(tradeDocs, { ordered: false }),
    ]);
  }

  async logOrderCancelled(order: Order, sequence: number): Promise<void> {
    await this.eventModel.create({
      id: uuidv4(),
      type: EventType.ORDER_CANCELLED,
      symbol: order.symbol,
      sequence,
      timestamp: Date.now(),
      payload: { order },
    });
  }

  // Returns events after a given sequence (for replay). Pass empty symbol to get all symbols.
  async getEventsAfter(symbol: string, afterSequence: number): Promise<OrderEvent[]> {
    const filter: any = { sequence: { $gt: afterSequence } };
    if (symbol) filter.symbol = symbol;

    const docs = await this.eventModel
      .find(filter)
      .sort({ sequence: 1 })
      .lean();

    return docs.map((d) => ({
      id: d.id,
      type: d.type as EventType,
      symbol: d.symbol,
      sequence: d.sequence,
      timestamp: d.timestamp,
      payload: d.payload,
    }));
  }

  async getMaxSequence(): Promise<number> {
    const doc = await this.eventModel.findOne().sort({ sequence: -1 }).lean();
    return doc?.sequence ?? 0;
  }

  async getRecentTrades(symbol: string, limit = 50): Promise<Trade[]> {
    const docs = await this.tradeModel
      .find({ symbol })
      .sort({ timestamp: -1 })
      .limit(limit)
      .lean();

    return docs.map((d) => ({
      id: d.id,
      symbol: d.symbol,
      buyOrderId: d.buyOrderId,
      sellOrderId: d.sellOrderId,
      price: d.price,
      quantity: d.quantity,
      timestamp: d.timestamp,
      sequence: d.sequence,
    }));
  }

  async isIdempotent(clientOrderId: string): Promise<Order | null> {
    const doc = await this.eventModel
      .findOne({ 'payload.order.clientOrderId': clientOrderId })
      .lean();
    return doc?.payload?.order ?? null;
  }

  async resetAllData(): Promise<void> {
    await Promise.all([
      this.eventModel.deleteMany({}),
      this.tradeModel.deleteMany({}),
      this.liveOrderModel.deleteMany({}),
    ]);
  }

  async upsertOrder(order: Order): Promise<void> {
    await this.liveOrderModel.updateOne(
      { id: order.id },
      {
        $set: {
          id: order.id,
          userId: order.userId,
          symbol: order.symbol,
          side: order.side,
          type: order.type,
          status: order.status,
          price: order.price,
          quantity: order.quantity,
          filledQuantity: order.filledQuantity,
          remainingQuantity: order.remainingQuantity,
          timestamp: order.timestamp,
          sequence: order.sequence,
          clientOrderId: order.clientOrderId,
        },
      },
      { upsert: true },
    );
  }

  async getOrdersByUser(userId: string, symbol?: string, limit = 50): Promise<Order[]> {
    const filter: any = { userId };
    if (symbol) filter.symbol = symbol;

    const docs = await this.liveOrderModel
      .find(filter)
      .sort({ timestamp: -1 })
      .limit(limit)
      .lean();

    return docs.map((d) => ({
      id: d.id,
      clientOrderId: d.clientOrderId,
      userId: d.userId,
      userDisplayName: '',
      symbol: d.symbol,
      side: d.side as any,
      type: d.type as any,
      status: d.status as any,
      price: d.price,
      quantity: d.quantity,
      filledQuantity: d.filledQuantity,
      remainingQuantity: d.remainingQuantity,
      timestamp: d.timestamp,
      sequence: d.sequence,
    }));
  }
}
