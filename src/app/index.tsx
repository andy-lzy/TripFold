import { Redirect } from 'expo-router';
import { ActivityIndicator, Pressable, StyleSheet, Text, View } from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';

import { useAuth } from '@/providers/auth-provider';
import { supabase } from '@/services/supabase';
import { fonts, palette, radii, spacing } from '@/theme/tokens';

/**
 * Placeholder home: proves the auth gate end-to-end.
 * Replaced by the trip shelf in Phase 0 step 4.
 */
export default function HomeScreen() {
  const { session, loading } = useAuth();

  if (loading) {
    return (
      <View style={styles.center}>
        <ActivityIndicator color={palette.ink} />
      </View>
    );
  }

  if (!session) return <Redirect href="/sign-in" />;

  return (
    <SafeAreaView style={styles.screen}>
      <View style={styles.body}>
        <Text style={styles.title}>Your trips</Text>
        <Text style={styles.meta}>SIGNED IN AS {session.user.email?.toUpperCase()}</Text>
        <Text style={styles.placeholder}>
          The trip shelf lands here next — magazine covers, the Now strip, and the archive.
        </Text>
        <Pressable style={styles.signOut} onPress={() => supabase.auth.signOut()} hitSlop={8}>
          <Text style={styles.signOutLabel}>Sign out</Text>
        </Pressable>
      </View>
    </SafeAreaView>
  );
}

const styles = StyleSheet.create({
  center: {
    flex: 1,
    backgroundColor: palette.cloud,
    alignItems: 'center',
    justifyContent: 'center',
  },
  screen: {
    flex: 1,
    backgroundColor: palette.cloud,
  },
  body: {
    flex: 1,
    padding: spacing.xl,
    gap: spacing.md,
    maxWidth: 560,
    width: '100%',
    alignSelf: 'center',
  },
  title: {
    fontFamily: fonts.display,
    fontSize: 30,
    fontWeight: '600',
    color: palette.ink,
    marginTop: spacing.xl,
  },
  meta: {
    fontFamily: fonts.mono,
    fontSize: 10,
    letterSpacing: 1.4,
    color: palette.muted,
  },
  placeholder: {
    fontSize: 14,
    color: palette.muted,
    lineHeight: 21,
    marginTop: spacing.lg,
  },
  signOut: {
    marginTop: 'auto',
    alignSelf: 'flex-start',
    borderWidth: 1,
    borderColor: palette.line,
    borderRadius: radii.pill,
    paddingHorizontal: spacing.lg,
    paddingVertical: spacing.sm,
    backgroundColor: palette.card,
  },
  signOutLabel: {
    fontSize: 13,
    fontWeight: '600',
    color: palette.ink,
  },
});
