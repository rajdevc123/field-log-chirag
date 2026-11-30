import type { Metadata, Viewport } from 'next';
import { JetBrains_Mono } from 'next/font/google';
import './globals.css';
import { siteConfig } from '@/content/site';
import { StefanChrome } from '@/components/StefanChrome';
import { UnderConstructionGate } from '@/components/UnderConstructionGate';
import { GoatCounter } from '@/components/GoatCounter';

const mono = JetBrains_Mono({
  subsets: ['latin'],
  variable: '--font-mono',
  display: 'swap',
});

export const metadata: Metadata = {
  metadataBase: new URL(siteConfig.metadata.url),
  title: siteConfig.metadata.title,
  description: siteConfig.metadata.description,
  authors: [{ name: siteConfig.identity.name }],
  openGraph: {
    type: 'website',
    siteName: siteConfig.identity.name,
    title: siteConfig.metadata.title,
    description: siteConfig.metadata.description,
    url: '/',
    locale: 'en_IN',
  },
  twitter: {
    card: 'summary_large_image',
    title: siteConfig.metadata.title,
    description: siteConfig.metadata.description,
  },
};

export const viewport: Viewport = {
  themeColor: '#f1efeb',
};

export default function RootLayout({
  children,
}: Readonly<{
  children: React.ReactNode;
}>) {
  return (
    <html lang="en" className={`loaded ${mono.variable}`}>
      <head>
        <link
          rel="preload"
          href="/fonts/HelveticaNowDisplay-Medium.woff2"
          as="font"
          type="font/woff2"
          crossOrigin="anonymous"
        />
        <link
          rel="preload"
          href="/fonts/HelveticaNowDisplay-Bold.woff2"
          as="font"
          type="font/woff2"
          crossOrigin="anonymous"
        />
      </head>
      <body>
        <UnderConstructionGate>
          <StefanChrome>{children}</StefanChrome>
        </UnderConstructionGate>
        <GoatCounter />
      </body>
    </html>
  );
}
