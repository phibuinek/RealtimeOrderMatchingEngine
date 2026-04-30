import { Prop, Schema, SchemaFactory } from '@nestjs/mongoose';
import { Document } from 'mongoose';

export type TradeDocument = TradeRecord & Document;

@Schema({ collection: 'trades', timestamps: false })
export class TradeRecord {
  @Prop({ required: true, unique: true, index: true })
  id: string;

  @Prop({ required: true, index: true })
  symbol: string;

  @Prop({ required: true, index: true })
  buyOrderId: string;

  @Prop({ required: true, index: true })
  sellOrderId: string;

  @Prop({ required: true })
  price: number;

  @Prop({ required: true })
  quantity: number;

  @Prop({ required: true })
  timestamp: number;

  @Prop({ required: true, index: true })
  sequence: number;
}

export const TradeSchema = SchemaFactory.createForClass(TradeRecord);
TradeSchema.index({ symbol: 1, timestamp: -1 });
