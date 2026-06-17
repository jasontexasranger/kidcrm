import type { Metadata } from "next";
import "./globals.css";

export const metadata: Metadata = {
  title: "HomeCrew",
  description: "A mobile-first chores and schedule app for families."
};

export default function RootLayout({ children }: { children: React.ReactNode }) {
  return (
    <html lang="en">
      <body>{children}</body>
    </html>
  );
}
