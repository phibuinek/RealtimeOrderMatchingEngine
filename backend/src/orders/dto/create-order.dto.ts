import { IsEnum, IsNotEmpty, IsNumber, IsOptional, IsPositive, IsString, Min } from 'class-validator';
import { OrderSide, OrderType } from '../../engine/types';

export class CreateOrderDto {
  @IsString()
  @IsNotEmpty()
  clientOrderId: string;

  @IsString()
  @IsNotEmpty()
  symbol: string;

  @IsEnum(OrderSide)
  side: OrderSide;

  @IsEnum(OrderType)
  type: OrderType;

  @IsNumber()
  @IsOptional()
  price?: number; // required for LIMIT, omit for MARKET

  @IsNumber()
  @IsPositive()
  quantity: number;

  @IsNumber()
  @IsOptional()
  @Min(1)
  sequence?: number; // client-assigned sequence for out-of-order handling
}
