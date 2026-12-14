import { createFileRoute } from '@tanstack/react-router';

export const Route = createFileRoute('/favicon.ico')({
  server: {
    handlers: {
      GET: async () => {
        const { brandAsset } = await import('@/lib/brand-assets.server');
        return brandAsset('mac-sport-favicon.ico');
      },
    },
  },
});
