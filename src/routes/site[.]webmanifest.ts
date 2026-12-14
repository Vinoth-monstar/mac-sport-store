import { createFileRoute } from '@tanstack/react-router';

export const Route = createFileRoute('/site.webmanifest')({
  server: {
    handlers: {
      GET: () => new Response(JSON.stringify({
        id: '/', name: 'MAC Sport', short_name: 'MAC Sport',
        description: 'Activewear and sportswear from Kumbakonam, Tamil Nadu, India.',
        lang: 'en-IN', start_url: '/', scope: '/', display: 'browser',
        theme_color: '#d95608', background_color: '#ffffff',
        icons: [192, 512].map(size => ({
          src: `/brand/mac-sport-icon-${size}.png`,
          sizes: `${size}x${size}`, type: 'image/png', purpose: 'any',
        })),
      }), { headers: {
        'content-type': 'application/manifest+json; charset=utf-8',
        'cache-control': 'public, max-age=3600',
      } }),
    },
  },
});
