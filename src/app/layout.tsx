import type { Metadata, Viewport } from "next";
import "./globals.css";

export const metadata: Metadata = {
  title: "Wallet Report Card · Solana",
  description: "Paste a Solana wallet and get a plain PnL report card: realized and unrealized PnL, win rate, best and worst trades, recent swaps. Data by CoinGecko API.",
};
export const viewport: Viewport = { themeColor: "#f3efe6" };

export default function RootLayout({ children }: Readonly<{ children: React.ReactNode }>) {
  return (
    <html lang="en">
      <body className="min-h-screen font-sans antialiased">{children}</body>
    </html>
  );
}
