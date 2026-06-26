import type { Metadata } from "next";
import "./globals.css";
import { Nav } from "@/components/Nav";
import Providers from "./providers";

export const metadata: Metadata = {
  title: "TalentLens AI",
  description: "Explainable Recruiter Intelligence Platform",
};

export default function RootLayout({ children }: { children: React.ReactNode }) {
  return (
    <html lang="en">
      <body className="bg-bg text-ink antialiased">
        <Providers>
          <div className="flex min-h-screen">
            <Nav />
            <main className="flex-1 px-8 py-7 overflow-auto min-h-screen">
              {children}
            </main>
          </div>
        </Providers>
      </body>
    </html>
  );
}
