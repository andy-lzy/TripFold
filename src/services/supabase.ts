/**
 * Supabase client — the single entry point for all backend access.
 * Adapter-seam rule (docs/decisions.md D19): no other module talks to the
 * network directly; external services live behind one module each.
 *
 * Access model: RLS via trip_members (see supabase/migrations/). The
 * publishable key is public-safe by design; secrets exist only server-side.
 */
import AsyncStorage from '@react-native-async-storage/async-storage';
import { createClient } from '@supabase/supabase-js';
import { Platform } from 'react-native';

const url = process.env.EXPO_PUBLIC_SUPABASE_URL;
const key = process.env.EXPO_PUBLIC_SUPABASE_KEY;

if (!url || !key) {
  throw new Error(
    'Missing EXPO_PUBLIC_SUPABASE_URL / EXPO_PUBLIC_SUPABASE_KEY — copy .env.example to .env',
  );
}

export const supabase = createClient(url, key, {
  auth: {
    // AsyncStorage persists sessions on native; the web target uses the
    // default localStorage. detectSessionInUrl only makes sense on web
    // (magic-link redirects land in the browser).
    ...(Platform.OS !== 'web' ? { storage: AsyncStorage } : {}),
    autoRefreshToken: true,
    persistSession: true,
    detectSessionInUrl: Platform.OS === 'web',
    // Web uses the implicit flow so a magic link works in ANY browser (tokens
    // ride in the URL fragment; PKCE links only complete in the browser that
    // requested them, which breaks request-on-laptop/click-in-other-browser).
    // Native keeps PKCE: the deep link's ?code= is exchanged by AuthProvider.
    flowType: Platform.OS === 'web' ? 'implicit' : 'pkce',
  },
});
