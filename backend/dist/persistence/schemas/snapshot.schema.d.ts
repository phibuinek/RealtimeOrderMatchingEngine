import { Document } from 'mongoose';
export type SnapshotDocument = SnapshotRecord & Document;
export declare class SnapshotRecord {
    id: string;
    symbol: string;
    sequence: number;
    orders: Record<string, any>[];
    timestamp: number;
}
export declare const SnapshotSchema: import("mongoose").Schema<SnapshotRecord, import("mongoose").Model<SnapshotRecord, any, any, any, Document<unknown, any, SnapshotRecord, any, {}> & SnapshotRecord & {
    _id: import("mongoose").Types.ObjectId;
} & {
    __v: number;
}, any>, {}, {}, {}, {}, import("mongoose").DefaultSchemaOptions, SnapshotRecord, Document<unknown, {}, import("mongoose").FlatRecord<SnapshotRecord>, {}, import("mongoose").DefaultSchemaOptions> & import("mongoose").FlatRecord<SnapshotRecord> & {
    _id: import("mongoose").Types.ObjectId;
} & {
    __v: number;
}>;
