'use client';

import { Trade } from '@/lib/types';
import { useMemo } from 'react';

interface Props {
  symbol: string;
  trades: Trade[];
  connected: boolean;
}

export default function MarketStats({ symbol, trades, connected }: Props) {
  const stats = useMemo(() => {
    if (trades.length === 0) return null;

    const sorted = [...trades].sort((a, b) => a.timestamp - b.timestamp);
    const last = sorted[sorted.length - 1];
    const first = sorted[0];

    const high = Math.max(...trades.map((t) => t.price));
    const low = Math.min(...trades.map((t) => t.price));
    const volume = trades.reduce((s, t) => s + t.quantity, 0);
    const change = last.price - first.price;
    const changePct = ((change / first.price) * 100).toFixed(2);

    return { last: last.price, high, low, volume, change, changePct };
  }, [trades]);

  return (
    <div className="flex items-center gap-6 px-4 py-2 border-b border-slate-700 bg-slate-800/50 text-xs overflow-x-auto">
      {/* Symbol + status */}
      <div className="flex items-center gap-2 shrink-0">
        <span className="font-bold text-base text-white">{symbol}</span>
        <span className={`w-2 h-2 rounded-full ${connected ? 'bg-green-400' : 'bg-red-500'}`} />
        <span className={`text-xs ${connected ? 'text-green-400' : 'text-red-400'}`}>
          {connected ? 'LIVE' : 'OFFLINE'}
        </span>
      </div>

      {stats ? (
        <>
          <Stat
            label="Last"
            value={`$${stats.last.toFixed(2)}`}
            className="text-white font-bold"
          />
          <Stat
            label="24h Change"
            value={`${stats.change >= 0 ? '+' : ''}${stats.change.toFixed(2)} (${stats.changePct}%)`}
            className={stats.change >= 0 ? 'text-green-400' : 'text-red-400'}
          />
          <Stat label="24h High" value={`$${stats.high.toFixed(2)}`} className="text-slate-300" />
          <Stat label="24h Low" value={`$${stats.low.toFixed(2)}`} className="text-slate-300" />
          <Stat
            label="Volume"
            value={stats.volume.toFixed(4)}
            className="text-slate-300"
          />
          <Stat label="Trades" value={String(trades.length)} className="text-slate-300" />
        </>
      ) : (
        <span className="text-slate-500">No market data</span>
      )}
    </div>
  );
}

function Stat({
  label,
  value,
  className,
}: {
  label: string;
  value: string;
  className?: string;
}) {
  return (
    <div className="shrink-0">
      <div className="text-slate-500">{label}</div>
      <div className={className ?? 'text-white'}>{value}</div>
    </div>
  );
}
