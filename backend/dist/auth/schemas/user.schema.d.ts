import { Document } from 'mongoose';
export type UserDocument = UserRecord & Document;
export declare class UserRecord {
    email: string;
    passwordHash: string;
    displayName: string;
    totalTrades: number;
}
export declare const UserSchema: import("mongoose").Schema<UserRecord, import("mongoose").Model<UserRecord, any, any, any, Document<unknown, any, UserRecord, any, {}> & UserRecord & {
    _id: import("mongoose").Types.ObjectId;
} & {
    __v: number;
}, any>, {}, {}, {}, {}, import("mongoose").DefaultSchemaOptions, UserRecord, Document<unknown, {}, import("mongoose").FlatRecord<UserRecord>, {}, import("mongoose").DefaultSchemaOptions> & import("mongoose").FlatRecord<UserRecord> & {
    _id: import("mongoose").Types.ObjectId;
} & {
    __v: number;
}>;
