import type { Metadata } from 'next';
import './globals.css';

export const metadata: Metadata = {
  title: 'Event Management & Registration Platform',
  description: 'Phase 0 foundation shell for the Event Management & Registration Platform.',
};

export default function RootLayout({
  children,
}: Readonly<{
  children: React.ReactNode;
}>) {
  return (
    <html lang="en">
      <body className="min-h-screen antialiased">{children}</body>
    </html>
  );
}
