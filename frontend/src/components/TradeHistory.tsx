'use client';

import { Trade, OrderSide } from '@/lib/types';
import { useEffect, useRef } from 'react';

interface Props {
  trades: Trade[];
  myOrderIds: Set<string>;
}

export default function TradeHistory({ trades, myOrderIds }: Props) {
  const bottomRef = useRef<HTMLDivElement>(null);

  useEffect(() => {
    bottomRef.current?.scrollIntoView({ behavior: 'smooth' });
  }, [trades.length]);

  if (trades.length === 0) {
    return (
      <div className="flex items-center justify-center h-full text-slate-500 text-sm">
        No trades yet
      </div>
    );
  }

  return (
    <div className="flex flex-col h-full overflow-hidden">
      <div className="grid grid-cols-4 text-slate-400 text-xs py-1 px-2 border-b border-slate-700">
        <span>Price</span>
        <span className="text-right">Qty</span>
        <span className="text-right">Side</span>
        <span className="text-right">Time</span>
      </div>
      <div className="flex-1 overflow-y-auto">
        {[...trades].reverse().map((trade) => {
          const isMy = myOrderIds.has(trade.buyOrderId) || myOrderIds.has(trade.sellOrderId);
          const isBuy = myOrderIds.has(trade.buyOrderId);
          const side = isMy ? (isBuy ? 'BUY' : 'SELL') : null;
          return (
            <div
              key={trade.id}
              className={`grid grid-cols-4 text-xs py-[3px] px-2 border-b border-slate-800 ${
                isMy ? (isBuy ? 'flash-buy' : 'flash-sell') : ''
              }`}
            >
              <span className="text-white font-medium">${trade.price.toFixed(2)}</span>
              <span className="text-right text-slate-300">{trade.quantity.toFixed(4)}</span>
              <span className={`text-right font-medium ${isBuy ? 'text-green-400' : isMy ? 'text-red-400' : 'text-slate-500'}`}>
                {side ?? '—'}
              </span>
              <span className="text-right text-slate-500">
                {new Date(trade.timestamp).toLocaleTimeString()}
              </span>
            </div>
          );
        })}
        <div ref={bottomRef} />
      </div>
    </div>
  );
}
