import { createClient, type SupabaseClient } from '@supabase/supabase-js';
import { test as base, type Page } from '@playwright/test';
import ws from 'ws';

import { assertLocalOnly, LOCAL_ANON_KEY, LOCAL_SERVICE_KEY, LOCAL_SUPABASE_URL } from './local';

/**
 * Test fixtures: a throwaway user per test, a signed-in page, and helpers to
 * seed and inspect data directly through the API.
 *
 * Seeding goes through the API rather than the UI so a drag test fails only
 * when dragging is broken. Assertions read the database back, because the
 * question "did this move persist" is not answerable from the DOM alone.
 */

export type Seeded = {
  tripId: string;
  dayIds: string[];
  itemIds: Record<string, string>; // title -> id
};

/**
 * One seeded item. `day` is an index into the trip's days, or null for the
 * Ideas bucket. Setting `bucket` on any item makes that day "bucketed", which
 * changes the board from one droppable list into Morning/Afternoon/Evening/
 * Anytime groups — a different drop-target shape worth testing.
 */
export type SeedItem = {
  title: string;
  day: number | null;
  bucket?: 'morning' | 'afternoon' | 'evening';
  time?: string; // 'HH:MM:SS'
};

type Fixtures = {
  /** Supabase client authenticated as this test's throwaway user. */
  db: SupabaseClient;
  /** A page already signed in as that user. */
  signedIn: Page;
  seed: (spec: { days: number; items: SeedItem[] }) => Promise<Seeded>;
};

/**
 * Node 20 has no global WebSocket, and supabase-js always builds a realtime
 * client. These tests never use realtime, but the constructor still needs a
 * transport, so hand it `ws`.
 */
function client(key: string, accessToken?: string) {
  assertLocalOnly(); // every client in e2e goes through here
  return createClient(LOCAL_SUPABASE_URL, key, {
    auth: { persistSession: false },
    realtime: { transport: ws as unknown as never },
    ...(accessToken
      ? { global: { headers: { Authorization: `Bearer ${accessToken}` } } }
      : {}),
  });
}

const admin = () => client(LOCAL_SERVICE_KEY);

/** Creates a confirmed user and returns a live session, bypassing email. */
export async function mintUser() {
  const email = `e2e-${Date.now()}-${Math.random().toString(36).slice(2, 8)}@tripfold.test`;
  const password = 'e2e-password-not-a-secret';

  const { data, error } = await admin().auth.admin.createUser({
    email,
    password,
    email_confirm: true,
  });
  if (error) throw new Error(`createUser failed: ${error.message}`);

  const anon = client(LOCAL_ANON_KEY);
  const signIn = await anon.auth.signInWithPassword({ email, password });
  if (signIn.error) throw new Error(`signIn failed: ${signIn.error.message}`);

  return { userId: data.user!.id, email, session: signIn.data.session! };
}

export const test = base.extend<Fixtures>({
  // eslint-disable-next-line no-empty-pattern
  db: async ({}, provide) => {
    const { session } = await mintUser();
    const asUser = client(LOCAL_ANON_KEY, session.access_token);
    // Stash the session so the signedIn fixture can reuse the same identity.
    (asUser as unknown as { __session: typeof session }).__session = session;
    await provide(asUser);
  },

  signedIn: async ({ page, db }, provide) => {
    const session = (db as unknown as { __session: { access_token: string; refresh_token: string } })
      .__session;
    // Same shape as a magic-link redirect; the app has detectSessionInUrl on web.
    await page.goto(
      `/#access_token=${session.access_token}&refresh_token=${session.refresh_token}` +
        `&expires_in=3600&token_type=bearer&type=magiclink`,
    );
    await page.getByText('Your trips').waitFor();
    await provide(page);
  },

  seed: async ({ db }, provide) => {
    await provide(async (spec) => {
      const start = new Date();
      const end = new Date(start.getTime() + (spec.days - 1) * 86_400_000);
      const iso = (d: Date) => d.toISOString().slice(0, 10);

      // create_trip returns the whole trips row (it inserts the owner
      // membership atomically so RLS lets us read it back).
      const { data: trip, error: tripErr } = await db.rpc('create_trip', {
        p_name: `E2E ${Date.now()}`,
        p_start_date: iso(start),
        p_end_date: iso(end),
      });
      if (tripErr) throw new Error(`create_trip failed: ${tripErr.message}`);
      const tripId = (trip as { id: string }).id;

      // Materialises trip_days from the dates (same RPC the app calls).
      const { data: days, error: dayErr } = await db.rpc('ensure_trip_days', { p_trip_id: tripId });
      if (dayErr) throw new Error(`ensure_trip_days failed: ${dayErr.message}`);
      const dayIds = (days as { id: string; day_number: number }[])
        .sort((a, b) => a.day_number - b.day_number)
        .map((d) => d.id);

      const itemIds: Record<string, string> = {};
      // 'a0', 'a1', ... keep insertion order lexicographic, like the real keys.
      for (const [i, it] of spec.items.entries()) {
        const { data, error } = await db
          .from('itinerary_items')
          .insert({
            trip_id: tripId,
            day_id: it.day === null ? null : dayIds[it.day], // null = Ideas
            type: 'place',
            title: it.title,
            time_bucket: it.bucket ?? null,
            start_time: it.time ?? null,
            order_key: `a${i}`,
          })
          .select('id')
          .single();
        if (error) throw new Error(`insert item failed: ${error.message}`);
        itemIds[it.title] = data.id as string;
      }

      return { tripId, dayIds, itemIds };
    });
  },
});

export const expect = test.expect;

/** Reads an item straight from the database — the source of truth for a move. */
export async function readItem(db: SupabaseClient, id: string) {
  const { data, error } = await db
    .from('itinerary_items')
    .select('id,day_id,time_bucket,start_time,order_key,title')
    .eq('id', id)
    .single();
  if (error) throw new Error(`readItem failed: ${error.message}`);
  return data;
}
