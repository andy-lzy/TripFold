/**
 * Session state for the whole app. Solo-v1 scope: magic-link email auth.
 * (Apple/Google sign-in and invites arrive in later phases.)
 */
import type { Session } from '@supabase/supabase-js';
import * as Linking from 'expo-linking';
import {
  createContext,
  useContext,
  useEffect,
  useState,
  type PropsWithChildren,
} from 'react';
import { Platform } from 'react-native';

import { supabase } from '@/services/supabase';

type AuthState = { session: Session | null; loading: boolean };

const AuthContext = createContext<AuthState>({ session: null, loading: true });

export const useAuth = () => useContext(AuthContext);

/** Native only: a magic link re-enters the app as a deep link carrying ?code= (PKCE). */
async function completeSignInFromUrl(url: string) {
  const { queryParams } = Linking.parse(url);
  const code = typeof queryParams?.code === 'string' ? queryParams.code : undefined;
  if (!code) return;
  const { error } = await supabase.auth.exchangeCodeForSession(code);
  if (error) console.warn('Magic link exchange failed:', error.message);
}

export function AuthProvider({ children }: PropsWithChildren) {
  const [session, setSession] = useState<Session | null>(null);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    supabase.auth.getSession().then(({ data }) => {
      setSession(data.session);
      setLoading(false);
    });
    const { data: sub } = supabase.auth.onAuthStateChange((_event, next) => {
      setSession(next);
    });
    return () => sub.subscription.unsubscribe();
  }, []);

  useEffect(() => {
    if (Platform.OS === 'web') return; // web: detectSessionInUrl covers this
    Linking.getInitialURL().then((url) => {
      if (url) completeSignInFromUrl(url);
    });
    const sub = Linking.addEventListener('url', ({ url }) => completeSignInFromUrl(url));
    return () => sub.remove();
  }, []);

  return <AuthContext.Provider value={{ session, loading }}>{children}</AuthContext.Provider>;
}
