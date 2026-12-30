import type { Metadata } from "next";
import "./globals.css";

export const metadata: Metadata = {
  title: "Film Map",
  description: "Where films were shot and where they're set.",
};

export default function RootLayout({ children }: LayoutProps<"/">) {
  return (
    <html lang="en" className="antialiased">
      <body>{children}</body>
    </html>
  );
}
