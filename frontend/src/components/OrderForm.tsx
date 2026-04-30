'use client';

import { useState } from 'react';
import { OrderSide, OrderType, Order, Trade } from '@/lib/types';
import { v4 as uuidv4 } from 'uuid';

interface Props {
  symbol: string;
  token: string;
  onOrderPlaced: (order: Order, trades: Trade[]) => void;
}

const API = process.env.NEXT_PUBLIC_API_URL || 'http://localhost:3001';

export default function OrderForm({ symbol, token, onOrderPlaced }: Props) {
  const [side, setSide] = useState<OrderSide>(OrderSide.BUY);
  const [type, setType] = useState<OrderType>(OrderType.LIMIT);
  const [price, setPrice] = useState('');
  const [qty, setQty] = useState('');
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState('');
  const [lastLatency, setLastLatency] = useState<number | null>(null);

  const submit = async (e: React.FormEvent) => {
    e.preventDefault();
    setError('');
    setLoading(true);

    try {
      const body: any = {
        clientOrderId: uuidv4(),
        symbol,
        side,
        type,
        quantity: parseFloat(qty),
      };
      if (type === OrderType.LIMIT) body.price = parseFloat(price);

      const res = await fetch(`${API}/api/v1/orders`, {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
          'Authorization': `Bearer ${token}`,
        },
        body: JSON.stringify(body),
      });

      if (!res.ok) {
        const err = await res.json();
        throw new Error(err.message || 'Order rejected');
      }

      const data = await res.json();
      setLastLatency(data.latencyMs);
      onOrderPlaced(data.order, data.trades || []);
      setQty('');
    } catch (err: any) {
      setError(err.message);
    } finally {
      setLoading(false);
    }
  };

  const cancelOrder = async (orderId: string) => {
    await fetch(`${API}/api/v1/orders`, {
      method: 'DELETE',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ orderId, symbol }),
    });
  };

  return (
    <form onSubmit={submit} className="flex flex-col gap-3 p-4">
      {/* Buy/Sell toggle */}
      <div className="flex rounded overflow-hidden border border-slate-600">
        <button
          type="button"
          onClick={() => setSide(OrderSide.BUY)}
          className={`flex-1 py-2 text-sm font-semibold transition-colors ${
            side === OrderSide.BUY
              ? 'bg-green-600 text-white'
              : 'bg-slate-800 text-slate-400 hover:bg-slate-700'
          }`}
        >
          BUY
        </button>
        <button
          type="button"
          onClick={() => setSide(OrderSide.SELL)}
          className={`flex-1 py-2 text-sm font-semibold transition-colors ${
            side === OrderSide.SELL
              ? 'bg-red-600 text-white'
              : 'bg-slate-800 text-slate-400 hover:bg-slate-700'
          }`}
        >
          SELL
        </button>
      </div>

      {/* Order type */}
      <div className="flex gap-2">
        {[OrderType.LIMIT, OrderType.MARKET].map((t) => (
          <button
            key={t}
            type="button"
            onClick={() => setType(t)}
            className={`flex-1 py-1.5 text-xs rounded border transition-colors ${
              type === t
                ? 'border-sky-500 text-sky-400 bg-sky-500/10'
                : 'border-slate-600 text-slate-400 hover:border-slate-500'
            }`}
          >
            {t}
          </button>
        ))}
      </div>

      {/* Price (limit only) */}
      {type === OrderType.LIMIT && (
        <div>
          <label className="text-xs text-slate-400 mb-1 block">Price (USD)</label>
          <input
            type="number"
            step="0.01"
            min="0.01"
            value={price}
            onChange={(e) => setPrice(e.target.value)}
            required
            placeholder="0.00"
            className="w-full bg-slate-800 border border-slate-600 rounded px-3 py-2 text-sm text-white placeholder-slate-600 focus:outline-none focus:border-sky-500"
          />
        </div>
      )}

      {/* Quantity */}
      <div>
        <label className="text-xs text-slate-400 mb-1 block">Quantity</label>
        <input
          type="number"
          step="0.0001"
          min="0.0001"
          value={qty}
          onChange={(e) => setQty(e.target.value)}
          required
          placeholder="0.0000"
          className="w-full bg-slate-800 border border-slate-600 rounded px-3 py-2 text-sm text-white placeholder-slate-600 focus:outline-none focus:border-sky-500"
        />
      </div>

      {error && (
        <div className="text-red-400 text-xs bg-red-900/20 rounded px-2 py-1 border border-red-900">
          {error}
        </div>
      )}

      <button
        type="submit"
        disabled={loading}
        className={`w-full py-2.5 rounded font-semibold text-sm transition-all ${
          side === OrderSide.BUY
            ? 'bg-green-600 hover:bg-green-500 text-white'
            : 'bg-red-600 hover:bg-red-500 text-white'
        } disabled:opacity-50 disabled:cursor-not-allowed`}
      >
        {loading ? 'Placing...' : `Place ${side} Order`}
      </button>

      {lastLatency !== null && (
        <div className="text-center text-slate-500 text-xs">
          Last order: <span className={lastLatency < 50 ? 'text-green-400' : 'text-yellow-400'}>{lastLatency}ms</span>
        </div>
      )}
    </form>
  );
}
