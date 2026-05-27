import type { Metadata } from "next";
import "./globals.css";

export const metadata: Metadata = {
  title: "Home-Pay-Pro",
  description: "Property management payment portal",
};

export default function RootLayout({
  children,
}: Readonly<{
  children: React.ReactNode;
}>) {
  return (
    <html lang="ko">
      <body
        suppressHydrationWarning
        className="min-h-screen bg-slate-50 text-slate-900 antialiased"
      >
        {children}
      </body>
    </html>
  );
}
