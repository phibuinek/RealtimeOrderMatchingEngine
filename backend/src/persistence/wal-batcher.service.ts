import { Injectable, OnModuleDestroy, Logger } from '@nestjs/common';
import { InjectModel } from '@nestjs/mongoose';
import { Model } from 'mongoose';
import { OrderEventRecord, OrderEventDocument } from './schemas/order-event.schema';
import { TradeRecord, TradeDocument } from './schemas/trade.schema';

interface PendingDoc {
  doc: Record<string, any>;
  resolve: () => void;
  reject: (err: any) => void;
}

/**
 * Buffers WAL writes and flushes in batches.
 * Reduces MongoDB round-trips from N (one per order) to 1 (one per batch),
 * enabling 10k+ orders/sec throughput while maintaining durability.
 */
@Injectable()
export class WalBatcherService implements OnModuleDestroy {
  private readonly logger = new Logger(WalBatcherService.name);
  private eventQueue: PendingDoc[] = [];
  private tradeQueue: PendingDoc[] = [];
  private flushTimer: ReturnType<typeof setTimeout> | null = null;

  private readonly FLUSH_INTERVAL_MS = 5;   // flush every 5ms
  private readonly MAX_BATCH_SIZE = 1000;    // or when batch fills up

  constructor(
    @InjectModel(OrderEventRecord.name)
    private readonly eventModel: Model<OrderEventDocument>,
    @InjectModel(TradeRecord.name)
    private readonly tradeModel: Model<TradeDocument>,
  ) {}

  async writeEvent(doc: Record<string, any>): Promise<void> {
    return new Promise((resolve, reject) => {
      this.eventQueue.push({ doc, resolve, reject });
      this.scheduleFlush();
      if (this.eventQueue.length >= this.MAX_BATCH_SIZE) this.flush();
    });
  }

  async writeTrades(docs: Record<string, any>[]): Promise<void> {
    if (docs.length === 0) return;
    return new Promise((resolve, reject) => {
      // Group all trade docs under a single resolve
      let pending = docs.length;
      const done = () => { if (--pending === 0) resolve(); };
      docs.forEach((doc) => this.tradeQueue.push({ doc, resolve: done, reject }));
      this.scheduleFlush();
      if (this.tradeQueue.length >= this.MAX_BATCH_SIZE) this.flush();
    });
  }

  private scheduleFlush(): void {
    if (this.flushTimer) return;
    this.flushTimer = setTimeout(() => this.flush(), this.FLUSH_INTERVAL_MS);
  }

  private async flush(): Promise<void> {
    if (this.flushTimer) {
      clearTimeout(this.flushTimer);
      this.flushTimer = null;
    }

    const events = this.eventQueue.splice(0);
    const trades = this.tradeQueue.splice(0);

    const writes: Promise<void>[] = [];

    if (events.length > 0) {
      writes.push(
        this.eventModel
          .insertMany(events.map((e) => e.doc), { ordered: false })
          .then(() => events.forEach((e) => e.resolve()))
          .catch((err) => events.forEach((e) => e.reject(err))),
      );
    }

    if (trades.length > 0) {
      writes.push(
        this.tradeModel
          .insertMany(trades.map((t) => t.doc), { ordered: false })
          .then(() => trades.forEach((t) => t.resolve()))
          .catch((err) => trades.forEach((t) => t.reject(err))),
      );
    }

    await Promise.all(writes);
  }

  async onModuleDestroy(): Promise<void> {
    await this.flush();
  }
}
