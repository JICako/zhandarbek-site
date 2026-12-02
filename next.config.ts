import type { NextConfig } from 'next';

const nextConfig: NextConfig = {
  reactStrictMode: false, // старые скрипты не рассчитаны на двойной запуск эффектов
  async rewrites() {
    // Старые ссылки вида kiru.html?next=… продолжают работать
    return [
      { source: '/index.html', destination: '/' },
      { source: '/:slug\\.html', destination: '/:slug' },
    ];
  },
};

export default nextConfig;
