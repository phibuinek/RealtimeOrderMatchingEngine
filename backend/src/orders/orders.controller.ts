import {
  Body,
  Controller,
  Delete,
  Get,
  Param,
  Post,
  Query,
  UseGuards,
  Request,
  UsePipes,
  ValidationPipe,
} from '@nestjs/common';
import { JwtAuthGuard } from '../auth/jwt-auth.guard';
import { OrdersService } from './orders.service';
import { CreateOrderDto } from './dto/create-order.dto';
import { CancelOrderDto } from './dto/cancel-order.dto';

@Controller('api/v1')
@UsePipes(new ValidationPipe({ transform: true, whitelist: true }))
export class OrdersController {
  constructor(private readonly ordersService: OrdersService) {}

  // ── Protected (requires login) ────────────────────────────────────────────

  @UseGuards(JwtAuthGuard)
  @Post('orders')
  async placeOrder(@Body() dto: CreateOrderDto, @Request() req) {
    const start = Date.now();
    const result = await this.ordersService.placeOrder(dto, req.user);
    return { ...result, latencyMs: Date.now() - start };
  }

  @UseGuards(JwtAuthGuard)
  @Post('orders/batch')
  async placeBatch(@Body() body: { orders: CreateOrderDto[] }, @Request() req) {
    const start = Date.now();
    const results = await this.ordersService.placeBatch(body.orders, req.user);
    return { results, count: results.length, latencyMs: Date.now() - start };
  }

  @UseGuards(JwtAuthGuard)
  @Delete('orders')
  async cancelOrder(@Body() dto: CancelOrderDto, @Request() req) {
    const order = await this.ordersService.cancelOrder(dto, req.user.id);
    return { order };
  }

  @UseGuards(JwtAuthGuard)
  @Get('my-orders')
  async getMyOrders(
    @Request() req,
    @Query('symbol') symbol?: string,
    @Query('limit') limit?: string,
  ) {
    const orders = await this.ordersService.getOrdersByUser(
      req.user.id,
      symbol,
      limit ? parseInt(limit) : 50,
    );
    return { orders };
  }

  // ── Public (no auth needed) ───────────────────────────────────────────────

  @Get('orderbook/:symbol')
  getOrderBook(@Param('symbol') symbol: string, @Query('depth') depth?: string) {
    return this.ordersService.getOrderBook(symbol, depth ? parseInt(depth) : 20);
  }

  @Get('trades/:symbol')
  async getTrades(
    @Param('symbol') symbol: string,
    @Query('limit') limit?: string,
  ) {
    const trades = await this.ordersService.getRecentTrades(symbol, limit ? parseInt(limit) : 50);
    return { trades };
  }

  @Get('health')
  health() {
    return { status: 'ok', timestamp: new Date().toISOString() };
  }

  @Post('admin/reset-demo')
  async resetDemo() {
    await this.ordersService.resetDemo();
    return { ok: true, message: 'All demo data cleared' };
  }
}
