import { io, Socket } from 'socket.io-client';

let socket: Socket | null = null;

export function getSocket(): Socket {
  if (!socket) {
    socket = io(process.env.NEXT_PUBLIC_WS_URL || 'http://localhost:3001', {
      transports: ['websocket'],
      autoConnect: true,
      reconnection: true,
      reconnectionAttempts: 10,
      reconnectionDelay: 1000,
    });
  }
  return socket;
}

export function subscribeSymbol(symbol: string): void {
  getSocket().emit('subscribe', { symbol });
}

export function unsubscribeSymbol(symbol: string): void {
  getSocket().emit('unsubscribe', { symbol });
}
