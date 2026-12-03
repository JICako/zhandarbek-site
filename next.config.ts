import type { NextConfig } from 'next';

const nextConfig: NextConfig = {
  reactStrictMode: false, // старые скрипты не рассчитаны на двойной запуск эффектов
  poweredByHeader: false,
  compress: true,
  async headers() {
    // Файлы из public не имеют хэша в имени, поэтому кэшируем умеренно: браузер не ходит на сервер, а в фоне обновляет.
    const swr = (s: number, w: number) => [{ key: 'Cache-Control', value: `public, max-age=${s}, stale-while-revalidate=${w}` }];
    return [
      { source: '/assets/img/:path*', headers: swr(604800, 2592000) },
      { source: '/assets/lectures/img/:path*', headers: swr(604800, 2592000) },
      { source: '/assets/plans/img/:path*', headers: swr(604800, 2592000) },
      { source: '/assets/css/:path*', headers: swr(3600, 86400) },
      { source: '/assets/js/:path*', headers: swr(3600, 86400) },
      { source: '/portal-db/hook.js', headers: swr(3600, 86400) },
      { source: '/portal-db/arrays.js', headers: swr(3600, 86400) },
    ];
  },
  async rewrites() {
    // Старые ссылки вида kiru.html?next=… продолжают работать
    return [
      { source: '/index.html', destination: '/' },
      { source: '/:slug\\.html', destination: '/:slug' },
    ];
  },
};

export default nextConfig;
