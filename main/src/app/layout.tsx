import type { Metadata, Viewport } from 'next';
import type { ReactNode } from 'react';
import '@fontsource/chakra-petch/latin-500.css';
import '@fontsource/chakra-petch/latin-600.css';
import '@fontsource/chakra-petch/latin-700.css';
import '@fontsource-variable/noto-sans-sc';
import './globals.css';
import './panels.css';
import './workshop.css';
import './flight.css';

export const metadata: Metadata = {
  title: '星航纪元 · STARWAKE',
  description: '研发引擎，组装你的探索舰。从近地轨道启航，探测遥远星球，建立第一座星际基地。',
};
export const viewport: Viewport = {
  themeColor: '#060a12',
  width: 'device-width',
  initialScale: 1,
  viewportFit: 'cover',
};
export default function RootLayout({ children }: { children: ReactNode }) {
  return (
    <html lang="zh-CN">
      <head>
        <link rel="preload" href="/space/ui.woff2" as="font" type="font/woff2" crossOrigin="anonymous" />
        <link rel="preload" href="/space/orbit.jpg" as="image" />
      </head>
      <body>{children}</body>
    </html>
  );
}
