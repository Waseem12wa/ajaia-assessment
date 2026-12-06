import "./globals.css";
import Toaster from "@/components/Toaster";

export const metadata = { title: "Ajaia Docs", description: "A collaborative rich-text document workspace." };

export default function RootLayout({ children }: { children: React.ReactNode }) {
  return (
    <html lang="en">
      <head>
        <link rel="preconnect" href="https://fonts.googleapis.com" />
        <link rel="preconnect" href="https://fonts.gstatic.com" crossOrigin="anonymous" />
        <link
          href="https://fonts.googleapis.com/css2?family=Inter:wght@400..800&display=swap"
          rel="stylesheet"
        />
        <link rel="icon" href="data:image/svg+xml,%3Csvg xmlns='http://www.w3.org/2000/svg' viewBox='0 0 32 32'%3E%3Cdefs%3E%3ClinearGradient id='g' x1='0' y1='0' x2='32' y2='32'%3E%3Cstop offset='0' stop-color='%235b50f0'/%3E%3Cstop offset='1' stop-color='%239333ea'/%3E%3C/linearGradient%3E%3C/defs%3E%3Crect width='32' height='32' rx='9' fill='url(%23g)'/%3E%3Cpath d='M10.5 8.5h5.8l3.7 3.7v10.3a1.6 1.6 0 0 1-1.6 1.6h-7.9a1.6 1.6 0 0 1-1.6-1.6V10.1a1.6 1.6 0 0 1 1.6-1.6Z' fill='%23fff'/%3E%3Crect x='11.6' y='15.2' width='6.8' height='1.55' rx='0.78' fill='%235b50f0'/%3E%3Crect x='11.6' y='18.4' width='4.9' height='1.55' rx='0.78' fill='%23b6aef4'/%3E%3C/svg%3E" />
      </head>
      <body>
        {children}
        <Toaster />
      </body>
    </html>
  );
}
