import { Prop, Schema, SchemaFactory } from '@nestjs/mongoose';
import { Document } from 'mongoose';

export type OrderEventDocument = OrderEventRecord & Document;

@Schema({ collection: 'order_events', timestamps: false })
export class OrderEventRecord {
  @Prop({ required: true, unique: true })
  id: string;

  @Prop({ required: true, index: true })
  type: string;

  @Prop({ required: true, index: true })
  symbol: string;

  @Prop({ required: true, unique: true, index: true })
  sequence: number;

  @Prop({ required: true })
  timestamp: number;

  @Prop({ type: Object, required: true })
  payload: Record<string, any>;
}

export const OrderEventSchema = SchemaFactory.createForClass(OrderEventRecord);
OrderEventSchema.index({ symbol: 1, sequence: 1 });
