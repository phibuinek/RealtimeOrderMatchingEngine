import { Injectable, Logger } from '@nestjs/common';
import { InjectModel } from '@nestjs/mongoose';
import { Model } from 'mongoose';
import { v4 as uuidv4 } from 'uuid';
import { Order } from '../engine/types';
import { SnapshotRecord, SnapshotDocument } from './schemas/snapshot.schema';

const SNAPSHOT_INTERVAL = 1000; // snapshot every 1000 events

@Injectable()
export class SnapshotService {
  private readonly logger = new Logger(SnapshotService.name);
  private eventCountSinceSnapshot = new Map<string, number>();

  constructor(
    @InjectModel(SnapshotRecord.name)
    private readonly snapshotModel: Model<SnapshotDocument>,
  ) {}

  async shouldSnapshot(symbol: string): Promise<boolean> {
    const count = (this.eventCountSinceSnapshot.get(symbol) ?? 0) + 1;
    this.eventCountSinceSnapshot.set(symbol, count);
    return count >= SNAPSHOT_INTERVAL;
  }

  async saveSnapshot(symbol: string, orders: Order[], sequence: number): Promise<void> {
    this.eventCountSinceSnapshot.set(symbol, 0);
    await this.snapshotModel.create({
      id: uuidv4(),
      symbol,
      sequence,
      orders,
      timestamp: Date.now(),
    });
    this.logger.log(`Snapshot saved for ${symbol} at seq=${sequence}`);
  }

  async resetAllSnapshots(): Promise<void> {
    this.eventCountSinceSnapshot.clear();
    await this.snapshotModel.deleteMany({});
  }

  async getLatestSnapshot(symbol: string): Promise<{ orders: Order[]; sequence: number } | null> {
    const doc = await this.snapshotModel
      .findOne({ symbol })
      .sort({ sequence: -1 })
      .lean();

    if (!doc) return null;

    return {
      orders: doc.orders as Order[],
      sequence: doc.sequence,
    };
  }
}
