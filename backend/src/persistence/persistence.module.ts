import { Module } from '@nestjs/common';
import { MongooseModule } from '@nestjs/mongoose';
import { OrderEventRecord, OrderEventSchema } from './schemas/order-event.schema';
import { TradeRecord, TradeSchema } from './schemas/trade.schema';
import { SnapshotRecord, SnapshotSchema } from './schemas/snapshot.schema';
import { LiveOrderRecord, LiveOrderSchema } from './schemas/live-order.schema';
import { EventLogService } from './event-log.service';
import { SnapshotService } from './snapshot.service';
import { WalBatcherService } from './wal-batcher.service';

@Module({
  imports: [
    MongooseModule.forFeature([
      { name: OrderEventRecord.name, schema: OrderEventSchema },
      { name: TradeRecord.name, schema: TradeSchema },
      { name: SnapshotRecord.name, schema: SnapshotSchema },
      { name: LiveOrderRecord.name, schema: LiveOrderSchema },
    ]),
  ],
  providers: [EventLogService, SnapshotService, WalBatcherService],
  exports: [EventLogService, SnapshotService, WalBatcherService],
})
export class PersistenceModule {}
