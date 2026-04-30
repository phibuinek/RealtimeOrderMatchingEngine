'use client';

import { useState } from 'react';
import { User } from '@/lib/types';

interface Props {
  onAuth: (token: string, user: User) => void;
}

const API = process.env.NEXT_PUBLIC_API_URL || 'http://localhost:3001';

export default function AuthForm({ onAuth }: Props) {
  const [tab, setTab] = useState<'login' | 'register'>('login');
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [displayName, setDisplayName] = useState('');
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState('');

  const submit = async (e: React.FormEvent) => {
    e.preventDefault();
    setError('');
    setLoading(true);
    try {
      const body = tab === 'login'
        ? { email, password }
        : { email, password, displayName };

      const res = await fetch(`${API}/api/v1/auth/${tab}`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify(body),
      });

      const data = await res.json();
      if (!res.ok) throw new Error(data.message || 'Authentication failed');
      onAuth(data.token, data.user);
    } catch (err: any) {
      setError(err.message);
    } finally {
      setLoading(false);
    }
  };

  const fillDemo = (emailVal: string, passVal: string, nameVal?: string) => {
    setEmail(emailVal);
    setPassword(passVal);
    if (nameVal) setDisplayName(nameVal);
  };

  return (
    <div className="min-h-screen bg-slate-900 flex items-center justify-center p-4">
      <div className="w-full max-w-sm">
        {/* Logo */}
        <div className="text-center mb-8">
          <div className="text-sky-400 font-bold text-3xl tracking-widest mb-1">OME</div>
          <div className="text-slate-400 text-sm">Realtime Order Matching Engine</div>
        </div>

        <div className="bg-slate-800 rounded-xl border border-slate-700 overflow-hidden shadow-2xl">
          {/* Tabs */}
          <div className="flex border-b border-slate-700">
            {(['login', 'register'] as const).map((t) => (
              <button
                key={t}
                type="button"
                onClick={() => { setTab(t); setError(''); }}
                className={`flex-1 py-3 text-sm font-semibold capitalize transition-colors ${
                  tab === t
                    ? 'text-sky-400 border-b-2 border-sky-400 bg-slate-800'
                    : 'text-slate-400 hover:text-slate-200 bg-slate-900/50'
                }`}
              >
                {t}
              </button>
            ))}
          </div>

          <form onSubmit={submit} className="flex flex-col gap-4 p-6">
            {tab === 'register' && (
              <div>
                <label className="text-xs text-slate-400 mb-1 block">Display Name</label>
                <input
                  type="text"
                  value={displayName}
                  onChange={(e) => setDisplayName(e.target.value)}
                  required
                  placeholder="e.g. Alice"
                  className="w-full bg-slate-700 border border-slate-600 rounded-lg px-3 py-2.5 text-sm text-white placeholder-slate-500 focus:outline-none focus:border-sky-500"
                />
              </div>
            )}

            <div>
              <label className="text-xs text-slate-400 mb-1 block">Email</label>
              <input
                type="email"
                value={email}
                onChange={(e) => setEmail(e.target.value)}
                required
                placeholder="you@example.com"
                className="w-full bg-slate-700 border border-slate-600 rounded-lg px-3 py-2.5 text-sm text-white placeholder-slate-500 focus:outline-none focus:border-sky-500"
              />
            </div>

            <div>
              <label className="text-xs text-slate-400 mb-1 block">Password</label>
              <input
                type="password"
                value={password}
                onChange={(e) => setPassword(e.target.value)}
                required
                placeholder="••••••••"
                className="w-full bg-slate-700 border border-slate-600 rounded-lg px-3 py-2.5 text-sm text-white placeholder-slate-500 focus:outline-none focus:border-sky-500"
              />
            </div>

            {error && (
              <div className="text-red-400 text-xs bg-red-900/20 rounded-lg px-3 py-2 border border-red-900/50">
                {error}
              </div>
            )}

            <button
              type="submit"
              disabled={loading}
              className="w-full py-2.5 rounded-lg font-semibold text-sm bg-sky-600 hover:bg-sky-500 text-white transition-colors disabled:opacity-50 disabled:cursor-not-allowed mt-1"
            >
              {loading ? (tab === 'login' ? 'Logging in...' : 'Registering...') : (tab === 'login' ? 'Log In' : 'Register')}
            </button>
          </form>

          {/* Demo shortcuts */}
          <div className="px-6 pb-6">
            <div className="border-t border-slate-700 pt-4">
              <p className="text-xs text-slate-500 mb-2 text-center">Demo accounts (click to fill)</p>
              <div className="flex gap-2">
                {[
                  { name: 'Alice', email: 'alice@demo.com', pass: 'demo1234' },
                  { name: 'Bob', email: 'bob@demo.com', pass: 'demo1234' },
                  { name: 'Charlie', email: 'charlie@demo.com', pass: 'demo1234' },
                ].map((d) => (
                  <button
                    key={d.name}
                    type="button"
                    onClick={() => fillDemo(d.email, d.pass, d.name)}
                    className="flex-1 py-1.5 text-xs rounded border border-slate-600 text-slate-300 hover:bg-slate-700 hover:border-slate-500 transition-colors"
                  >
                    {d.name}
                  </button>
                ))}
              </div>
              <p className="text-xs text-slate-600 mt-2 text-center">
                {tab === 'login' ? 'First time? Switch to Register tab.' : 'Register then log in.'}
              </p>
            </div>
          </div>
        </div>
      </div>
    </div>
  );
}
