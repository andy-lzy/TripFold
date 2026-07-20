import { Redirect } from 'expo-router';
import * as Linking from 'expo-linking';
import { useState } from 'react';
import {
  ActivityIndicator,
  KeyboardAvoidingView,
  Platform,
  Pressable,
  StyleSheet,
  Text,
  TextInput,
  View,
} from 'react-native';

import { useAuth } from '@/providers/auth-provider';
import { supabase } from '@/services/supabase';
import { fonts, palette, radii, spacing } from '@/theme/tokens';

type Status = 'idle' | 'sending' | 'sent';

export default function SignInScreen() {
  const { session } = useAuth();
  const [email, setEmail] = useState('');
  const [status, setStatus] = useState<Status>('idle');
  const [error, setError] = useState<string | null>(null);

  if (session) return <Redirect href="/" />;

  const sendLink = async () => {
    const address = email.trim().toLowerCase();
    if (!address.includes('@')) {
      setError('Enter your email address');
      return;
    }
    setError(null);
    setStatus('sending');
    const { error: sendError } = await supabase.auth.signInWithOtp({
      email: address,
      options: { emailRedirectTo: Linking.createURL('/') },
    });
    if (sendError) {
      setError(sendError.message);
      setStatus('idle');
    } else {
      setStatus('sent');
    }
  };

  return (
    <KeyboardAvoidingView
      style={styles.screen}
      behavior={Platform.OS === 'ios' ? 'padding' : undefined}
    >
      <View style={styles.card}>
        <Text style={styles.brand}>TripFold</Text>
        <Text style={styles.tagline}>Where your trip plan lives</Text>

        {status === 'sent' ? (
          <View style={styles.sentBox}>
            <Text style={styles.sentTitle}>Check your email</Text>
            <Text style={styles.sentBody}>
              We sent a sign-in link to {email.trim().toLowerCase()}. Open it on this device.
            </Text>
            <Pressable onPress={() => setStatus('idle')} hitSlop={8}>
              <Text style={styles.tryAgain}>Use a different email</Text>
            </Pressable>
          </View>
        ) : (
          <>
            <TextInput
              style={styles.input}
              placeholder="you@example.com"
              placeholderTextColor={palette.muted}
              autoCapitalize="none"
              autoComplete="email"
              inputMode="email"
              value={email}
              onChangeText={setEmail}
              onSubmitEditing={sendLink}
            />
            {error ? <Text style={styles.error}>{error}</Text> : null}
            <Pressable
              style={({ pressed }) => [styles.button, pressed && styles.buttonPressed]}
              onPress={sendLink}
              disabled={status === 'sending'}
            >
              {status === 'sending' ? (
                <ActivityIndicator color={palette.card} />
              ) : (
                <Text style={styles.buttonLabel}>Send sign-in link</Text>
              )}
            </Pressable>
            <Text style={styles.hint}>No password — we email you a link.</Text>
          </>
        )}
      </View>
    </KeyboardAvoidingView>
  );
}

const styles = StyleSheet.create({
  screen: {
    flex: 1,
    backgroundColor: palette.cloud,
    alignItems: 'center',
    justifyContent: 'center',
    padding: spacing.xl,
  },
  card: {
    width: '100%',
    maxWidth: 400,
    gap: spacing.md,
  },
  brand: {
    fontFamily: fonts.display,
    fontSize: 34,
    fontWeight: '600',
    color: palette.ink,
    textAlign: 'center',
  },
  tagline: {
    fontFamily: fonts.mono,
    fontSize: 11,
    letterSpacing: 1.5,
    textTransform: 'uppercase',
    color: palette.muted,
    textAlign: 'center',
    marginBottom: spacing.xl,
  },
  input: {
    backgroundColor: palette.card,
    borderWidth: 1,
    borderColor: palette.line,
    borderRadius: radii.card,
    paddingHorizontal: spacing.lg,
    paddingVertical: 14,
    fontSize: 16,
    color: palette.ink,
  },
  error: {
    color: palette.now,
    fontSize: 13,
  },
  button: {
    backgroundColor: palette.ink,
    borderRadius: radii.card,
    paddingVertical: 15,
    alignItems: 'center',
  },
  buttonPressed: {
    opacity: 0.85,
  },
  buttonLabel: {
    color: palette.card,
    fontSize: 15,
    fontWeight: '700',
  },
  hint: {
    fontSize: 12,
    color: palette.muted,
    textAlign: 'center',
  },
  sentBox: {
    backgroundColor: palette.confirmedSoft,
    borderRadius: radii.card,
    padding: spacing.xl,
    gap: spacing.sm,
    alignItems: 'center',
  },
  sentTitle: {
    fontSize: 17,
    fontWeight: '700',
    color: palette.confirmed,
  },
  sentBody: {
    fontSize: 13.5,
    color: palette.ink,
    textAlign: 'center',
    lineHeight: 19,
  },
  tryAgain: {
    fontSize: 13,
    color: palette.muted,
    textDecorationLine: 'underline',
    marginTop: spacing.sm,
  },
});
