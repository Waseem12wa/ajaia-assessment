import "./globals.css";
import Toaster from "@/components/Toaster";

export const metadata = { title: "Ajaia Docs", description: "A collaborative rich-text document workspace." };

export default function RootLayout({ children }: { children: React.ReactNode }) {
  return (
    <html lang="en">
      <body>
        {children}
        <Toaster />
      </body>
    </html>
  );
}
