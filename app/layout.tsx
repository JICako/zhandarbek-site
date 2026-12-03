import type { ReactNode } from 'react';
import { preload } from 'react-dom';

export const metadata = { title: 'Информатика порталы', icons: { icon: '/assets/img/favicon.svg' } };

const themeScript = `try{document.documentElement.dataset.theme=JSON.parse(localStorage.getItem('portal_theme'))||'dark'}catch(e){}`;

// скрипты, которые нужны на каждой странице, начинают скачиваться сразу, а не после запуска React
const EVERY_PAGE = ['/assets/js/data/modules-raw.js', '/assets/js/data/modules.js', '/assets/js/i18n.js', '/assets/js/layout.js'];

export default function RootLayout({ children }: { children: ReactNode }) {
  for (const src of EVERY_PAGE) preload(src, { as: 'script' });
  return (
    <html lang="kk" data-theme="dark" suppressHydrationWarning>
      <head>
        <link rel="preconnect" href="https://fonts.googleapis.com" />
        <link rel="preconnect" href="https://fonts.gstatic.com" crossOrigin="" />
        <link href="https://fonts.googleapis.com/css2?family=Inter:wght@400;500;600;700;800&family=JetBrains+Mono:wght@500;700&display=swap" rel="stylesheet" />
        <link rel="stylesheet" href="https://cdnjs.cloudflare.com/ajax/libs/font-awesome/6.5.2/css/all.min.css" />
        <link rel="stylesheet" href="/assets/css/style.css" />
        <script dangerouslySetInnerHTML={{ __html: themeScript }} />
      </head>
      <body suppressHydrationWarning>{children}</body>
    </html>
  );
}
