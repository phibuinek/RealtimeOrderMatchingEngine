import { Document } from 'mongoose';
export type OrderEventDocument = OrderEventRecord & Document;
export declare class OrderEventRecord {
    id: string;
    type: string;
    symbol: string;
    sequence: number;
    timestamp: number;
    payload: Record<string, any>;
}
export declare const OrderEventSchema: import("mongoose").Schema<OrderEventRecord, import("mongoose").Model<OrderEventRecord, any, any, any, Document<unknown, any, OrderEventRecord, any, {}> & OrderEventRecord & {
    _id: import("mongoose").Types.ObjectId;
} & {
    __v: number;
}, any>, {}, {}, {}, {}, import("mongoose").DefaultSchemaOptions, OrderEventRecord, Document<unknown, {}, import("mongoose").FlatRecord<OrderEventRecord>, {}, import("mongoose").DefaultSchemaOptions> & import("mongoose").FlatRecord<OrderEventRecord> & {
    _id: import("mongoose").Types.ObjectId;
} & {
    __v: number;
}>;
