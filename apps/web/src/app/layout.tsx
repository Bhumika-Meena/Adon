import type { Metadata } from 'next';
import './globals.css';

export const metadata: Metadata = {
  title: 'Adon — Event Management & Registration Platform',
  description:
    'Create and publish events, build custom landing pages and dynamic registration forms, manage free ticket capacity, and export participants.',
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
