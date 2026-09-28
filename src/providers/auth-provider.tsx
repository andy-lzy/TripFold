/**
 * Session state for the whole app. Solo-v1 scope: magic-link email auth.
 * (Apple/Google sign-in and invites arrive in later phases.)
 */
import type { Session } from '@supabase/supabase-js';
import { QueryClientProvider } from '@tanstack/react-query';
import * as Linking from 'expo-linking';
import {
  createContext,
  useCallback,
  useContext,
  useEffect,
  useState,
  type PropsWithChildren,
} from 'react';
import { Platform } from 'react-native';

import { supabase } from '@/services/supabase';
import { createAccountCache } from '@/providers/account-cache';

type AuthState = { session: Session | null; loading: boolean; isCurrentAccount: () => boolean };

const AuthContext = createContext<AuthState>({ session: null, loading: true, isCurrentAccount: () => false });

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
  const [accountCache] = useState(createAccountCache);
  const [state, setState] = useState(() => ({
    session: null as Session | null,
    loading: true,
    ...accountCache.current(),
  }));
  const isCurrentAccount = useCallback(
    () => accountCache.current().generation === state.generation,
    [accountCache, state.generation],
  );

  useEffect(() => {
    let active = true;
    let receivedAuthEvent = false;
    const publish = (session: Session | null) => {
      if (!active) return;
      // Publish identity and cache atomically. Same-user token refreshes keep both
      // the cache and mounted screens; identity changes reset local form state too.
      setState({ session, loading: false, ...accountCache.transition(session?.user.id ?? null) });
    };
    const { data: sub } = supabase.auth.onAuthStateChange((_event, next) => {
      receivedAuthEvent = true;
      publish(next);
    });
    void supabase.auth.getSession().then(({ data }) => {
      // A slow bootstrap read must not restore the account that just signed out.
      if (!receivedAuthEvent) publish(data.session);
    }).catch(() => {
      if (!receivedAuthEvent) publish(null);
    });
    return () => {
      active = false;
      sub.subscription.unsubscribe();
    };
  }, [accountCache]);

  useEffect(() => {
    if (Platform.OS === 'web') return; // web: detectSessionInUrl covers this
    Linking.getInitialURL().then((url) => {
      if (url) completeSignInFromUrl(url);
    });
    const sub = Linking.addEventListener('url', ({ url }) => completeSignInFromUrl(url));
    return () => sub.remove();
  }, []);

  return (
    <AuthContext.Provider value={{
      session: state.session,
      loading: state.loading,
      isCurrentAccount,
    }}>
      <QueryClientProvider key={state.generation} client={state.client}>
        {children}
      </QueryClientProvider>
    </AuthContext.Provider>
  );
}
