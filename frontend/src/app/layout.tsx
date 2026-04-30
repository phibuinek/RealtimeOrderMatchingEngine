import type { Metadata } from 'next';
import './globals.css';

export const metadata: Metadata = {
  title: 'Order Matching Engine',
  description: 'Realtime High-Performance Order Matching Engine',
};

export default function RootLayout({ children }: { children: React.ReactNode }) {
  return (
    <html lang="en">
      <body>{children}</body>
    </html>
  );
}
