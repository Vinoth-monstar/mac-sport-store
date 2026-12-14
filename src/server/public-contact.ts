import { createServerFn } from '@tanstack/react-start';
import { desc, eq } from 'drizzle-orm';
import { currentUser } from '@/lib/session.server';
import { getDb } from '@/lib/db';
import { supportTickets } from '@/db/schema';

/** The contact page is public; only the authenticated owner's tickets are returned. */
export const getContactContext = createServerFn({ method: 'GET' }).handler(async () => {
  const viewer = await currentUser();
  const tickets = viewer
    ? await (await getDb()).select().from(supportTickets)
        .where(eq(supportTickets.userId, viewer.id))
        .orderBy(desc(supportTickets.createdAt)).limit(30)
    : [];
  return { viewer, tickets };
});
