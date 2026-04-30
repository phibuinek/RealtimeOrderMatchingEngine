import { Prop, Schema, SchemaFactory } from '@nestjs/mongoose';
import { Document } from 'mongoose';

export type LiveOrderDocument = LiveOrderRecord & Document;

@Schema({ collection: 'live_orders', timestamps: false })
export class LiveOrderRecord {
  @Prop({ required: true, unique: true, index: true })
  id: string;

  @Prop({ required: true, index: true })
  userId: string;

  @Prop({ required: true, index: true })
  symbol: string;

  @Prop({ required: true })
  side: string;

  @Prop({ required: true })
  type: string;

  @Prop({ required: true })
  status: string;

  @Prop({ required: true })
  price: number;

  @Prop({ required: true })
  quantity: number;

  @Prop({ required: true })
  filledQuantity: number;

  @Prop({ required: true })
  remainingQuantity: number;

  @Prop({ required: true })
  timestamp: number;

  @Prop({ required: true })
  sequence: number;

  @Prop()
  clientOrderId: string;
}

export const LiveOrderSchema = SchemaFactory.createForClass(LiveOrderRecord);
LiveOrderSchema.index({ userId: 1, symbol: 1, timestamp: -1 });
