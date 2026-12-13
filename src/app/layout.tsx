import type { Metadata } from "next";
import "./globals.css";

export const metadata: Metadata = {
  title: "Telewave",
  description: "Telewave — fictional messaging reference clone inspired by Telegram Web. Not affiliated with Telegram.",
};

export default function RootLayout({ children }: { children: React.ReactNode }) {
  return (
    <html lang="en">
      <body>{children}</body>
    </html>
  );
}
