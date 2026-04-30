'use client';

import { OrderBookSnapshot, OrderBookLevel } from '@/lib/types';
import { useEffect, useState, useRef } from 'react';

interface Props {
  snapshot: OrderBookSnapshot | null;
  lastPrice: number | null;
}

function depth(levels: OrderBookLevel[]): number {
  return levels.reduce((max, l) => Math.max(max, l.quantity), 0) || 1;
}

export default function OrderBook({ snapshot, lastPrice }: Props) {
  const [flash, setFlash] = useState(false);
  const prevPrice = useRef<number | null>(null);

  useEffect(() => {
    if (lastPrice !== null && prevPrice.current !== null && lastPrice !== prevPrice.current) {
      setFlash(true);
      setTimeout(() => setFlash(false), 500);
    }
    prevPrice.current = lastPrice;
  }, [lastPrice]);

  if (!snapshot) {
    return (
      <div className="flex items-center justify-center h-full text-slate-500 text-sm">
        Waiting for order book data...
      </div>
    );
  }

  const bidDepth = depth(snapshot.bids);
  const askDepth = depth(snapshot.asks);
  const maxDepth = Math.max(bidDepth, askDepth);

  const spread =
    snapshot.asks.length > 0 && snapshot.bids.length > 0
      ? snapshot.asks[0].price - snapshot.bids[0].price
      : null;

  return (
    <div className="flex flex-col h-full text-xs">
      {/* Header */}
      <div className="grid grid-cols-3 text-slate-400 py-1 px-2 border-b border-slate-700">
        <span>Price</span>
        <span className="text-right">Qty</span>
        <span className="text-right">Orders</span>
      </div>

      {/* Asks (sell) - reversed so lowest ask is closest to spread */}
      <div className="flex-1 overflow-y-auto">
        {[...snapshot.asks].reverse().map((level) => (
          <div key={level.price} className="relative ask-row grid grid-cols-3 py-[2px] px-2 hover:bg-red-900/20">
            <div
              className="ask-bar"
              style={{ width: `${(level.quantity / maxDepth) * 100}%` }}
            />
            <span className="text-red-400 font-medium z-10">{level.price.toFixed(2)}</span>
            <span className="text-right z-10 text-slate-300">{level.quantity.toFixed(4)}</span>
            <span className="text-right z-10 text-slate-500">{level.orderCount}</span>
          </div>
        ))}
      </div>

      {/* Spread / Last Price */}
      <div className="py-2 px-2 border-y border-slate-700 bg-slate-800">
        <div className={`text-center font-bold text-base ${flash ? 'text-yellow-400' : 'text-white'}`}>
          {lastPrice !== null ? `$${lastPrice.toFixed(2)}` : '---'}
        </div>
        {spread !== null && (
          <div className="text-center text-slate-500 text-xs mt-0.5">
            Spread: {spread.toFixed(2)}
          </div>
        )}
      </div>

      {/* Bids (buy) */}
      <div className="flex-1 overflow-y-auto">
        {snapshot.bids.map((level) => (
          <div key={level.price} className="relative bid-row grid grid-cols-3 py-[2px] px-2 hover:bg-green-900/20">
            <div
              className="bid-bar"
              style={{ width: `${(level.quantity / maxDepth) * 100}%` }}
            />
            <span className="text-green-400 font-medium z-10">{level.price.toFixed(2)}</span>
            <span className="text-right z-10 text-slate-300">{level.quantity.toFixed(4)}</span>
            <span className="text-right z-10 text-slate-500">{level.orderCount}</span>
          </div>
        ))}
      </div>
    </div>
  );
}
