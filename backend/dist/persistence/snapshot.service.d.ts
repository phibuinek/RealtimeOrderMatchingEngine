import { Model } from 'mongoose';
import { Order } from '../engine/types';
import { SnapshotDocument } from './schemas/snapshot.schema';
export declare class SnapshotService {
    private readonly snapshotModel;
    private readonly logger;
    private eventCountSinceSnapshot;
    constructor(snapshotModel: Model<SnapshotDocument>);
    shouldSnapshot(symbol: string): Promise<boolean>;
    saveSnapshot(symbol: string, orders: Order[], sequence: number): Promise<void>;
    resetAllSnapshots(): Promise<void>;
    getLatestSnapshot(symbol: string): Promise<{
        orders: Order[];
        sequence: number;
    } | null>;
}
