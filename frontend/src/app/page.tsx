'use client';

import { useEffect, useState, useCallback, useRef } from 'react';
import { getSocket, subscribeSymbol, unsubscribeSymbol } from '@/lib/socket';
import OrderBook from '@/components/OrderBook';
import OrderForm from '@/components/OrderForm';
import TradeHistory from '@/components/TradeHistory';
import MarketStats from '@/components/MarketStats';
import AuthForm from '@/components/AuthForm';
import { Order, Trade, OrderBookSnapshot, OrderStatus, User } from '@/lib/types';

const DEFAULT_SYMBOL = 'BTC-USD';
const API = process.env.NEXT_PUBLIC_API_URL || 'http://localhost:3001';
const MAX_TRADES = 200;
const PRESET_SYMBOLS = ['BTC-USD', 'ETH-USD', 'SOL-USD', 'BNB-USD', 'DOGE-USD'];

export default function Home() {
  const [user, setUser] = useState<User | null>(null);
  const [token, setToken] = useState<string | null>(null);
  const [hydrated, setHydrated] = useState(false);

  const [symbol, setSymbol] = useState(DEFAULT_SYMBOL);
  const [inputSymbol, setInputSymbol] = useState(DEFAULT_SYMBOL);
  const [connected, setConnected] = useState(false);
  const [orderBook, setOrderBook] = useState<OrderBookSnapshot | null>(null);
  const [trades, setTrades] = useState<Trade[]>([]);
  const [myOrders, setMyOrders] = useState<Order[]>([]);
  const [myOrderIds, setMyOrderIds] = useState<Set<string>>(new Set());
  const [lastPrice, setLastPrice] = useState<number | null>(null);
  const currentSymbol = useRef(symbol);

  useEffect(() => { currentSymbol.current = symbol; }, [symbol]);

  // Restore auth from localStorage on mount
  useEffect(() => {
    const savedToken = localStorage.getItem('ome_token');
    const savedUser = localStorage.getItem('ome_user');
    if (savedToken && savedUser) {
      setToken(savedToken);
      setUser(JSON.parse(savedUser));
    }
    setHydrated(true);
  }, []);

  const handleAuth = useCallback((t: string, u: User) => {
    localStorage.setItem('ome_token', t);
    localStorage.setItem('ome_user', JSON.stringify(u));
    setToken(t);
    setUser(u);
    setMyOrders([]);
    setMyOrderIds(new Set());
  }, []);

  const handleLogout = useCallback(() => {
    localStorage.removeItem('ome_token');
    localStorage.removeItem('ome_user');
    setToken(null);
    setUser(null);
    setMyOrders([]);
    setMyOrderIds(new Set());
  }, []);

  const handleResetDemo = useCallback(async () => {
    if (!confirm('Xóa toàn bộ dữ liệu demo? Hành động này không thể hoàn tác.')) return;
    await fetch(`${API}/api/v1/admin/reset-demo`, { method: 'POST' });
    setOrderBook(null);
    setTrades([]);
    setMyOrders([]);
    setMyOrderIds(new Set());
  }, []);

  // Load initial market data
  useEffect(() => {
    if (!user) return;
    const loadInitial = async () => {
      try {
        const [bookRes, tradesRes] = await Promise.all([
          fetch(`${API}/api/v1/orderbook/${symbol}?depth=20`),
          fetch(`${API}/api/v1/trades/${symbol}?limit=50`),
        ]);
        if (bookRes.ok) setOrderBook(await bookRes.json());
        if (tradesRes.ok) {
          const data = await tradesRes.json();
          setTrades(data.trades || []);
          if (data.trades?.length > 0) setLastPrice(data.trades[0].price);
        }
      } catch (e) {
        console.warn('Failed to load initial data:', e);
      }
    };
    loadInitial();
  }, [symbol, user]);

  // Load my orders from server on login or symbol change
  useEffect(() => {
    if (!user || !token) return;
    fetch(`${API}/api/v1/my-orders?symbol=${symbol}&limit=50`, {
      headers: { Authorization: `Bearer ${token}` },
    })
      .then((r) => (r.ok ? r.json() : null))
      .then((data) => {
        if (data?.orders) {
          setMyOrders(data.orders);
          setMyOrderIds(new Set<string>(data.orders.map((o: Order) => o.id)));
        }
      })
      .catch(() => {});
  }, [user, token, symbol]);

  // WebSocket setup
  useEffect(() => {
    if (!user) return;
    const socket = getSocket();

    const onConnect = () => { setConnected(true); subscribeSymbol(symbol); };
    const onDisconnect = () => setConnected(false);
    const onOrderBook = (snap: OrderBookSnapshot) => {
      if (snap.symbol === currentSymbol.current) setOrderBook(snap);
    };
    const onTrades = (newTrades: Trade[]) => {
      if (!newTrades.length || newTrades[0].symbol !== currentSymbol.current) return;
      setTrades((prev) => [...prev, ...newTrades].slice(-MAX_TRADES));
      setLastPrice(newTrades[newTrades.length - 1].price);
    };
    const onOrderUpdate = (updated: Order) => {
      setMyOrders((prev) =>
        prev.map((o) => (o.id === updated.id ? updated : o)),
      );
    };

    socket.on('connect', onConnect);
    socket.on('disconnect', onDisconnect);
    socket.on('orderbook_update', onOrderBook);
    socket.on('trades', onTrades);
    socket.on('order_update', onOrderUpdate);
    if (socket.connected) onConnect();

    return () => {
      unsubscribeSymbol(symbol);
      socket.off('connect', onConnect);
      socket.off('disconnect', onDisconnect);
      socket.off('orderbook_update', onOrderBook);
      socket.off('trades', onTrades);
      socket.off('order_update', onOrderUpdate);
    };
  }, [symbol, user]);

  const handleOrderPlaced = useCallback((order: Order, newTrades: Trade[]) => {
    setMyOrders((prev) => [order, ...prev.slice(0, 49)]);
    setMyOrderIds((prev) => new Set([...prev, order.id]));
    // Don't add trades here — WebSocket will push them, avoids duplicates
  }, []);

  const handleCancelOrder = async (orderId: string) => {
    if (!token) return;
    try {
      await fetch(`${API}/api/v1/orders`, {
        method: 'DELETE',
        headers: {
          'Content-Type': 'application/json',
          Authorization: `Bearer ${token}`,
        },
        body: JSON.stringify({ orderId, symbol }),
      });
      setMyOrders((prev) =>
        prev.map((o) => (o.id === orderId ? { ...o, status: OrderStatus.CANCELLED } : o)),
      );
    } catch (e) {
      console.error('Cancel failed:', e);
    }
  };

  const changeSymbol = () => {
    const s = inputSymbol.trim().toUpperCase();
    if (s && s !== symbol) { setSymbol(s); setOrderBook(null); setTrades([]); }
  };

  // Show nothing until localStorage is read (avoids flash)
  if (!hydrated) return null;

  // Not logged in → show auth screen
  if (!user || !token) return <AuthForm onAuth={handleAuth} />;

  return (
    <div className="h-screen flex flex-col overflow-hidden bg-slate-900">
      {/* Top bar */}
      <div className="flex items-center gap-3 px-4 py-2 border-b border-slate-700 bg-slate-900">
        <span className="text-sky-400 font-bold text-lg tracking-widest shrink-0">OME</span>

        {/* Preset symbol buttons */}
        <div className="flex gap-1">
          {PRESET_SYMBOLS.map((s) => (
            <button
              key={s}
              onClick={() => { setSymbol(s); setInputSymbol(s); setOrderBook(null); setTrades([]); }}
              className={`px-3 py-1 text-xs rounded font-medium transition-colors ${
                symbol === s
                  ? 'bg-sky-600 text-white'
                  : 'bg-slate-800 text-slate-400 hover:bg-slate-700 hover:text-white border border-slate-600'
              }`}
            >
              {s}
            </button>
          ))}
        </div>

        {/* Custom symbol input */}
        <div className="flex gap-1 items-center">
          <input
            value={inputSymbol}
            onChange={(e) => setInputSymbol(e.target.value.toUpperCase())}
            onKeyDown={(e) => e.key === 'Enter' && changeSymbol()}
            placeholder="Khác..."
            className="bg-slate-800 border border-slate-600 rounded px-2 py-1 text-xs text-white w-20 focus:outline-none focus:border-sky-500 placeholder-slate-600"
          />
          <button
            onClick={changeSymbol}
            className="px-2 py-1 text-xs bg-slate-700 hover:bg-slate-600 text-slate-300 rounded border border-slate-600"
          >
            GO
          </button>
        </div>

        {/* User info + logout */}
        <div className="ml-auto flex items-center gap-3">
          <div className="flex items-center gap-2">
            <div className="w-6 h-6 rounded-full bg-sky-600 flex items-center justify-center text-xs font-bold text-white">
              {user.displayName.charAt(0).toUpperCase()}
            </div>
            <span className="text-sm text-slate-300 font-medium">{user.displayName}</span>
            <span className="text-xs text-slate-500">{user.email}</span>
          </div>
          <button
            onClick={handleLogout}
            className="px-3 py-1 text-xs text-slate-400 hover:text-white border border-slate-600 hover:border-slate-400 rounded transition-colors"
          >
            Log out
          </button>
        </div>
      </div>

      {/* Market Stats bar */}
      <MarketStats symbol={symbol} trades={trades} connected={connected} />

      {/* Main content */}
      <div className="flex flex-1 overflow-hidden">
        {/* Order Book */}
        <div className="w-64 border-r border-slate-700 flex flex-col">
          <div className="px-3 py-2 border-b border-slate-700 text-xs font-semibold text-slate-400 uppercase tracking-wider">
            Order Book
          </div>
          <div className="flex-1 overflow-hidden">
            <OrderBook snapshot={orderBook} lastPrice={lastPrice} />
          </div>
        </div>

        {/* Center: Trade History */}
        <div className="flex-1 flex flex-col border-r border-slate-700">
          <div className="px-3 py-2 border-b border-slate-700 text-xs font-semibold text-slate-400 uppercase tracking-wider">
            Recent Trades
          </div>
          <div className="flex-1 overflow-hidden">
            <TradeHistory trades={trades} myOrderIds={myOrderIds} />
          </div>
        </div>

        {/* Right: Order Form + My Orders */}
        <div className="w-72 flex flex-col">
          <div className="border-b border-slate-700">
            <div className="px-3 py-2 text-xs font-semibold text-slate-400 uppercase tracking-wider">
              Place Order
            </div>
            <OrderForm symbol={symbol} token={token} onOrderPlaced={handleOrderPlaced} />
          </div>
          <div className="flex-1 flex flex-col overflow-hidden">
            <div className="px-3 py-2 border-b border-slate-700 text-xs font-semibold text-slate-400 uppercase tracking-wider">
              My Orders
            </div>
            <div className="flex-1 overflow-y-auto">
              {myOrders.length === 0 ? (
                <div className="p-4 text-slate-500 text-xs text-center">No orders yet</div>
              ) : (
                myOrders.map((order) => (
                  <div key={order.id} className="border-b border-slate-800 px-3 py-2 text-xs">
                    <div className="flex justify-between items-start">
                      <div>
                        <span className={`font-semibold ${order.side === 'BUY' ? 'text-green-400' : 'text-red-400'}`}>
                          {order.side}
                        </span>{' '}
                        <span className="text-slate-300">{order.type}</span>
                      </div>
                      <span className={`text-xs px-1 rounded ${
                        order.status === 'FILLED' ? 'bg-green-900/40 text-green-400'
                        : order.status === 'CANCELLED' ? 'bg-slate-700 text-slate-400'
                        : order.status === 'PARTIALLY_FILLED' ? 'bg-yellow-900/40 text-yellow-400'
                        : order.status === 'OPEN' ? 'bg-sky-900/40 text-sky-400'
                        : 'bg-slate-700 text-slate-400'
                      }`}>
                        {order.status}
                      </span>
                    </div>
                    <div className="flex justify-between mt-0.5 text-slate-400">
                      <span>{order.price > 0 ? `$${order.price.toFixed(2)}` : 'MKT'} × {order.quantity}</span>
                      <span>{order.filledQuantity}/{order.quantity} filled</span>
                    </div>
                    {(order.status === 'OPEN' || order.status === 'PARTIALLY_FILLED') && (
                      <button
                        onClick={() => handleCancelOrder(order.id)}
                        className="mt-1 text-red-400 hover:text-red-300 text-xs"
                      >
                        Cancel
                      </button>
                    )}
                  </div>
                ))
              )}
            </div>
          </div>
        </div>
      </div>
    </div>
  );
}
