import type { Metadata } from 'next';
import { JetBrains_Mono, Plus_Jakarta_Sans } from 'next/font/google';
import './globals.css';
import Providers from '@/components/Providers';
import Navbar from '@/components/Navbar';

const jakarta = Plus_Jakarta_Sans({
  subsets: ['latin'],
  weight: ['400', '500', '600', '700'],
  variable: '--font-jakarta',
  display: 'swap',
});

const jetbrains = JetBrains_Mono({
  subsets: ['latin'],
  weight: ['400', '500', '600'],
  variable: '--font-jetbrains',
  display: 'swap',
});

export const metadata: Metadata = {
  title: 'Neuropetra IP — SOC Threat Intelligence & Abuse Investigation',
  description: 'Internal threat intelligence lookup and attack telemetry for SOC analysts',
};

const themeInitScript =
  "try{if(localStorage.getItem('neuropetra-theme')==='dark')document.documentElement.dataset.mode='dark'}catch{}";

export default function RootLayout({
  children,
}: {
  children: React.ReactNode;
}) {
  return (
    <html
      lang="en"
      className={`${jakarta.variable} ${jetbrains.variable} h-full antialiased`}
      suppressHydrationWarning
    >
      <head>
        <script dangerouslySetInnerHTML={{ __html: themeInitScript }} />
      </head>
      <body className="min-h-screen bg-paper text-ink flex flex-col font-sans">
        <Providers>
          <Navbar />
          <main className="flex-1 w-full">{children}</main>
          <footer className="border-t border-rule bg-paper-2 py-3.5 text-xs text-muted">
            <div className="mx-auto max-w-7xl px-4 sm:px-6 lg:px-8 flex flex-col sm:flex-row justify-between items-center gap-2">
              <span className="font-medium text-ink-2">ACAD CSIRT / SGU SOC Threat Intel Core</span>
              <span className="text-xs text-muted">PostgreSQL abuseip, Read-Only Telemetry View</span>
            </div>
          </footer>
        </Providers>
      </body>
    </html>
  );
}
