import { Prop, Schema, SchemaFactory } from '@nestjs/mongoose';
import { Document } from 'mongoose';

export type UserDocument = UserRecord & Document;

@Schema({ collection: 'users', timestamps: true })
export class UserRecord {
  @Prop({ required: true, unique: true, lowercase: true, trim: true })
  email: string;

  @Prop({ required: true })
  passwordHash: string;

  @Prop({ required: true, trim: true })
  displayName: string;

  @Prop({ default: 0 })
  totalTrades: number;
}

export const UserSchema = SchemaFactory.createForClass(UserRecord);
