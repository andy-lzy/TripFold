import { accountKeys } from '@/providers/account-cache';
import { useQuery } from '@tanstack/react-query';
import { Redirect, useRouter } from 'expo-router';
import { useState } from 'react';
import {
  ActivityIndicator,
  Pressable,
  ScrollView,
  StyleSheet,
  Text,
  View,
} from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';

import { ConfirmDialog } from '@/components/ConfirmDialog';
import { useAuth } from '@/providers/auth-provider';
import { supabase } from '@/services/supabase';
import { deleteTrip, listTrips, type Trip } from '@/services/trips';
import { TripArchiveRow, TripCover } from '@/features/trips/TripCover';
import { tripStatus } from '@/features/trips/trip-display';
import { fonts, palette, radii, spacing } from '@/theme/tokens';

export default function ShelfScreen() {
  const { session, loading } = useAuth();
  const router = useRouter();
  const trips = useQuery({ queryKey: accountKeys.trips(session?.user.id), queryFn: listTrips, enabled: !!session });
  const [pendingDelete, setPendingDelete] = useState<Trip | null>(null);

  if (loading) {
    return (
      <View style={styles.center}>
        <ActivityIndicator color={palette.ink} />
      </View>
    );
  }
  if (!session) return <Redirect href="/sign-in" />;

  const all = trips.data ?? [];
  const ongoing = all.filter((t) => tripStatus(t) === 'ongoing');
  const upcoming = all.filter((t) => tripStatus(t) === 'upcoming' || tripStatus(t) === 'undated');
  const past = all.filter((t) => tripStatus(t) === 'past');

  const runDelete = () => {
    if (!pendingDelete) return;
    deleteTrip(pendingDelete.id).then(() => {
      setPendingDelete(null);
      trips.refetch();
    });
  };

  return (
    <SafeAreaView style={styles.screen} edges={['top']}>
      <ScrollView contentContainerStyle={styles.content}>
        <View style={styles.header}>
          <Text style={styles.title}>Your trips</Text>
          <Pressable onPress={() => supabase.auth.signOut()} hitSlop={8}>
            <Text style={styles.signOut}>Sign out</Text>
          </Pressable>
        </View>

        {trips.isLoading ? (
          <ActivityIndicator color={palette.ink} style={{ marginTop: spacing.xl }} />
        ) : all.length === 0 ? (
          <View style={styles.empty}>
            <Text style={styles.emptyTitle}>No trips yet</Text>
            <Text style={styles.emptyBody}>
              Create your first trip — give it a name, and dates when you have them.
            </Text>
          </View>
        ) : (
          <View style={{ gap: spacing.md }}>
            {ongoing.length > 0 && (
              <Section label="Now">
                {ongoing.map((t) => (
                  <TripCover
                    key={t.id}
                    trip={t}
                    onPress={() => router.push({ pathname: '/trip/[id]', params: { id: t.id } })}
                    onLongPress={() => setPendingDelete(t)}
                  />
                ))}
              </Section>
            )}
            {upcoming.length > 0 && (
              <Section label="Upcoming">
                {upcoming.map((t) => (
                  <TripCover
                    key={t.id}
                    trip={t}
                    onPress={() => router.push({ pathname: '/trip/[id]', params: { id: t.id } })}
                    onLongPress={() => setPendingDelete(t)}
                  />
                ))}
              </Section>
            )}
            {past.length > 0 && (
              <Section label="Past">
                {past.map((t) => (
                  <TripArchiveRow
                    key={t.id}
                    trip={t}
                    onPress={() => router.push({ pathname: '/trip/[id]', params: { id: t.id } })}
                    onLongPress={() => setPendingDelete(t)}
                  />
                ))}
              </Section>
            )}
          </View>
        )}
      </ScrollView>

      <Pressable
        onPress={() => router.push('/new-trip')}
        style={({ pressed }) => [styles.fab, pressed && { opacity: 0.9 }]}
      >
        <Text style={styles.fabText}>
          <Text style={styles.fabPlus}>+ </Text>New trip
        </Text>
      </Pressable>

      <ConfirmDialog
        visible={!!pendingDelete}
        title="Delete trip?"
        message={pendingDelete ? `"${pendingDelete.name}" will be permanently deleted.` : undefined}
        confirmLabel="Delete"
        destructive
        onCancel={() => setPendingDelete(null)}
        onConfirm={runDelete}
      />
    </SafeAreaView>
  );
}

function Section({ label, children }: { label: string; children: React.ReactNode }) {
  return (
    <View style={{ gap: spacing.sm }}>
      <Text style={styles.sectionLabel}>{label.toUpperCase()}</Text>
      {children}
    </View>
  );
}

const styles = StyleSheet.create({
  center: { flex: 1, backgroundColor: palette.cloud, alignItems: 'center', justifyContent: 'center' },
  screen: { flex: 1, backgroundColor: palette.cloud },
  content: {
    padding: spacing.lg,
    paddingBottom: 96,
    gap: spacing.lg,
    maxWidth: 560,
    width: '100%',
    alignSelf: 'center',
  },
  header: {
    flexDirection: 'row',
    alignItems: 'baseline',
    justifyContent: 'space-between',
    marginTop: spacing.sm,
  },
  title: { fontFamily: fonts.display, fontSize: 30, fontWeight: '600', color: palette.ink },
  signOut: { fontSize: 13, color: palette.muted },
  sectionLabel: {
    fontFamily: fonts.mono,
    fontSize: 10,
    letterSpacing: 1.6,
    color: palette.muted,
  },
  empty: { marginTop: spacing.xl, gap: spacing.sm },
  emptyTitle: { fontFamily: fonts.display, fontSize: 20, fontWeight: '600', color: palette.ink },
  emptyBody: { fontSize: 14, color: palette.muted, lineHeight: 21 },
  fab: {
    position: 'absolute',
    right: spacing.lg,
    bottom: spacing.xl,
    backgroundColor: palette.ink,
    borderRadius: radii.pill,
    paddingHorizontal: 20,
    paddingVertical: 13,
  },
  fabText: { color: '#fff', fontSize: 14, fontWeight: '700' },
  fabPlus: { color: '#FFB4A4' },
});
