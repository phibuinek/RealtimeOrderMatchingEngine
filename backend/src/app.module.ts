import { Module } from '@nestjs/common';
import { MongooseModule } from '@nestjs/mongoose';
import { OrdersModule } from './orders/orders.module';
import { AuthModule } from './auth/auth.module';

const MONGO_URI = process.env.MONGODB_URI || 'mongodb://localhost:27017/order_matching_engine';

@Module({
  imports: [
    MongooseModule.forRoot(MONGO_URI, {
      serverSelectionTimeoutMS: 5000,
      writeConcern: { w: 1, j: true },
    }),
    AuthModule,
    OrdersModule,
  ],
})
export class AppModule {}
