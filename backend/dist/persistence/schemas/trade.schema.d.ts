import { Document } from 'mongoose';
export type TradeDocument = TradeRecord & Document;
export declare class TradeRecord {
    id: string;
    symbol: string;
    buyOrderId: string;
    sellOrderId: string;
    price: number;
    quantity: number;
    timestamp: number;
    sequence: number;
}
export declare const TradeSchema: import("mongoose").Schema<TradeRecord, import("mongoose").Model<TradeRecord, any, any, any, Document<unknown, any, TradeRecord, any, {}> & TradeRecord & {
    _id: import("mongoose").Types.ObjectId;
} & {
    __v: number;
}, any>, {}, {}, {}, {}, import("mongoose").DefaultSchemaOptions, TradeRecord, Document<unknown, {}, import("mongoose").FlatRecord<TradeRecord>, {}, import("mongoose").DefaultSchemaOptions> & import("mongoose").FlatRecord<TradeRecord> & {
    _id: import("mongoose").Types.ObjectId;
} & {
    __v: number;
}>;
