import { OrderSide, OrderType } from '../../engine/types';
export declare class CreateOrderDto {
    clientOrderId: string;
    symbol: string;
    side: OrderSide;
    type: OrderType;
    price?: number;
    quantity: number;
    sequence?: number;
}
