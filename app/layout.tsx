import type { Metadata } from 'next';

export const metadata: Metadata = {
  title: 'Support Agentic AI',
  description: 'Internal tool for support ticket management',
};

export default function RootLayout({
  children,
}: {
  children: React.ReactNode;
}) {
  return (
    <html lang="en">
      <body>{children}</body>
    </html>
  );
}


