import { createFileRoute } from '@tanstack/react-router';

export const Route = createFileRoute('/brand/$asset')({
  server: {
    handlers: {
      GET: async ({ params }) => {
        const { brandAsset } = await import('@/lib/brand-assets.server');
        return brandAsset(params.asset);
      },
    },
  },
});
