import { Prop, Schema, SchemaFactory } from '@nestjs/mongoose';
import { Document } from 'mongoose';

export type SnapshotDocument = SnapshotRecord & Document;

@Schema({ collection: 'snapshots', timestamps: false })
export class SnapshotRecord {
  @Prop({ required: true, unique: true })
  id: string;

  @Prop({ required: true, index: true })
  symbol: string;

  // Highest event sequence number included in this snapshot
  @Prop({ required: true, index: true })
  sequence: number;

  @Prop({ type: Array, default: [] })
  orders: Record<string, any>[];

  @Prop({ required: true })
  timestamp: number;
}

export const SnapshotSchema = SchemaFactory.createForClass(SnapshotRecord);
SnapshotSchema.index({ symbol: 1, sequence: -1 });
