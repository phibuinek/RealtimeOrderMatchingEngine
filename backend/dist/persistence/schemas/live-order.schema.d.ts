import { Document } from 'mongoose';
export type LiveOrderDocument = LiveOrderRecord & Document;
export declare class LiveOrderRecord {
    id: string;
    userId: string;
    symbol: string;
    side: string;
    type: string;
    status: string;
    price: number;
    quantity: number;
    filledQuantity: number;
    remainingQuantity: number;
    timestamp: number;
    sequence: number;
    clientOrderId: string;
}
export declare const LiveOrderSchema: import("mongoose").Schema<LiveOrderRecord, import("mongoose").Model<LiveOrderRecord, any, any, any, Document<unknown, any, LiveOrderRecord, any, {}> & LiveOrderRecord & {
    _id: import("mongoose").Types.ObjectId;
} & {
    __v: number;
}, any>, {}, {}, {}, {}, import("mongoose").DefaultSchemaOptions, LiveOrderRecord, Document<unknown, {}, import("mongoose").FlatRecord<LiveOrderRecord>, {}, import("mongoose").DefaultSchemaOptions> & import("mongoose").FlatRecord<LiveOrderRecord> & {
    _id: import("mongoose").Types.ObjectId;
} & {
    __v: number;
}>;
