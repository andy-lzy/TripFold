import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { LinearGradient } from 'expo-linear-gradient';
import { Redirect, useLocalSearchParams, useRouter } from 'expo-router';
import { useState } from 'react';
import {
  ActivityIndicator,
  Pressable,
  ScrollView,
  StyleSheet,
  Text,
  TextInput,
  View,
} from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';

import { ConfirmDialog } from '@/components/ConfirmDialog';
import { useAuth } from '@/providers/auth-provider';
import { deleteTrip, getTrip, updateTrip } from '@/services/trips';
import { listDays } from '@/services/days';
import { DayCard } from '@/features/itinerary/DayCard';
import { coverGradient, dayCount, formatDateRange } from '@/features/trips/trip-display';
import { fonts, palette, radii, spacing } from '@/theme/tokens';

/**
 * Trip detail — the itinerary overview (Days list) plus trip settings.
 * Map / Bookings tabs land in later phases.
 */
export default function TripDetailScreen() {
  const { id } = useLocalSearchParams<{ id: string }>();
  const { session, loading } = useAuth();
  const router = useRouter();
  const qc = useQueryClient();
  const [editing, setEditing] = useState(false);
  const [name, setName] = useState('');
  const [confirmingDelete, setConfirmingDelete] = useState(false);
  const [settingsOpen, setSettingsOpen] = useState(false);

  const trip = useQuery({
    queryKey: ['trip', id],
    queryFn: () => getTrip(id!),
    enabled: !!session && !!id,
  });

  const daysQuery = useQuery({
    queryKey: ['days', id],
    queryFn: () => listDays(id!),
    enabled: !!session && !!id,
  });

  const save = useMutation({
    mutationFn: (newName: string) => updateTrip(id!, { name: newName }),
    onSuccess: () => {
      qc.invalidateQueries({ queryKey: ['trips'] });
      qc.invalidateQueries({ queryKey: ['trip', id] });
      setEditing(false);
    },
  });

  if (loading) return null;
  if (!session) return <Redirect href="/sign-in" />;

  if (trip.isLoading) {
    return (
      <View style={styles.center}>
        <ActivityIndicator color={palette.ink} />
      </View>
    );
  }
  if (!trip.data) {
    return (
      <View style={styles.center}>
        <Text style={styles.missing}>Trip not found.</Text>
        <Pressable onPress={() => router.replace('/')} hitSlop={8}>
          <Text style={styles.link}>Back to trips</Text>
        </Pressable>
      </View>
    );
  }

  const t = trip.data;
  const [c0, c1, c2] = coverGradient(t);
  const days = dayCount(t);

  const runDelete = () =>
    deleteTrip(t.id).then(() => {
      qc.invalidateQueries({ queryKey: ['trips'] });
      router.replace('/');
    });

  return (
    <View style={styles.screen}>
      <View style={styles.hero}>
        <LinearGradient colors={[c0, c1, c2]} start={{ x: 0, y: 0 }} end={{ x: 0.6, y: 1 }} style={StyleSheet.absoluteFill} />
        <LinearGradient colors={['transparent', 'rgba(8,10,22,0.7)']} style={styles.veil} />
        <SafeAreaView edges={['top']} style={styles.heroInner}>
          <Pressable onPress={() => router.replace('/')} hitSlop={10} style={styles.back}>
            <Text style={styles.backText}>‹</Text>
          </Pressable>
          <View style={styles.heroTitle}>
            <Text style={styles.name}>{t.name}</Text>
            <Text style={styles.meta}>
              {formatDateRange(t)}
              {days ? `  ·  ${days} ${days === 1 ? 'DAY' : 'DAYS'}` : ''}
              {t.destination ? `  ·  ${t.destination.toUpperCase()}` : ''}
            </Text>
          </View>
        </SafeAreaView>
      </View>

      <ScrollView contentContainerStyle={styles.body}>
        {daysQuery.isLoading ? (
          <ActivityIndicator color={palette.ink} style={{ marginTop: spacing.lg }} />
        ) : (
          <View style={{ gap: spacing.sm }}>
            {(daysQuery.data ?? []).map((d) => (
              <DayCard key={d.id} day={d} />
            ))}
          </View>
        )}

        <Pressable style={styles.settingsToggle} onPress={() => setSettingsOpen((v) => !v)}>
          <Text style={styles.settingsToggleText}>
            Trip settings {settingsOpen ? '▲' : '▾'}
          </Text>
        </Pressable>

        {settingsOpen && (
          <View style={{ gap: spacing.sm }}>
            {editing ? (
              <View style={{ gap: spacing.sm }}>
                <TextInput
                  style={styles.input}
                  value={name}
                  onChangeText={setName}
                  autoFocus
                  placeholder={t.name}
                  placeholderTextColor={palette.muted}
                />
                <View style={styles.editRow}>
                  <Pressable onPress={() => setEditing(false)} hitSlop={8}>
                    <Text style={styles.cancel}>Cancel</Text>
                  </Pressable>
                  <Pressable onPress={() => name.trim() && save.mutate(name.trim())} hitSlop={8}>
                    <Text style={styles.saveName}>Save name</Text>
                  </Pressable>
                </View>
              </View>
            ) : (
              <Pressable
                style={styles.action}
                onPress={() => {
                  setName(t.name);
                  setEditing(true);
                }}
              >
                <Text style={styles.actionText}>Rename trip</Text>
              </Pressable>
            )}

            <Pressable
              style={[styles.action, styles.danger]}
              onPress={() => setConfirmingDelete(true)}
            >
              <Text style={[styles.actionText, { color: palette.now }]}>Delete trip</Text>
            </Pressable>
          </View>
        )}
      </ScrollView>

      <ConfirmDialog
        visible={confirmingDelete}
        title="Delete trip?"
        message={`"${t.name}" will be permanently deleted.`}
        confirmLabel="Delete"
        destructive
        onCancel={() => setConfirmingDelete(false)}
        onConfirm={() => {
          setConfirmingDelete(false);
          runDelete();
        }}
      />
    </View>
  );
}

const styles = StyleSheet.create({
  screen: { flex: 1, backgroundColor: palette.cloud },
  center: {
    flex: 1,
    backgroundColor: palette.cloud,
    alignItems: 'center',
    justifyContent: 'center',
    gap: spacing.md,
  },
  missing: { fontSize: 15, color: palette.ink },
  link: { fontSize: 14, color: palette.now, fontWeight: '600' },
  hero: { height: 210, justifyContent: 'flex-end' },
  veil: { position: 'absolute', left: 0, right: 0, bottom: 0, height: '65%' },
  heroInner: { flex: 1, justifyContent: 'space-between' },
  back: { paddingHorizontal: spacing.lg, paddingTop: spacing.sm },
  backText: { color: '#fff', fontSize: 30, fontWeight: '300', lineHeight: 32 },
  heroTitle: { padding: spacing.lg },
  name: { fontFamily: fonts.display, fontSize: 28, fontWeight: '600', color: '#fff' },
  meta: {
    fontFamily: fonts.mono,
    fontSize: 10,
    letterSpacing: 1.2,
    color: 'rgba(255,255,255,0.9)',
    marginTop: 5,
  },
  body: { padding: spacing.lg, gap: spacing.md, maxWidth: 560, width: '100%', alignSelf: 'center' },
  settingsToggle: { paddingVertical: spacing.sm, marginTop: spacing.sm },
  settingsToggleText: {
    fontFamily: fonts.mono,
    fontSize: 11,
    letterSpacing: 0.8,
    color: palette.muted,
  },
  input: {
    backgroundColor: palette.card,
    borderWidth: 1,
    borderColor: palette.line,
    borderRadius: radii.card,
    paddingHorizontal: spacing.lg,
    paddingVertical: 13,
    fontSize: 16,
    color: palette.ink,
  },
  editRow: { flexDirection: 'row', justifyContent: 'flex-end', gap: spacing.lg },
  cancel: { fontSize: 14, color: palette.muted },
  saveName: { fontSize: 14, fontWeight: '700', color: palette.now },
  action: {
    backgroundColor: palette.card,
    borderWidth: 1,
    borderColor: palette.line,
    borderRadius: radii.card,
    paddingVertical: 14,
    alignItems: 'center',
  },
  danger: { borderColor: palette.nowSoft },
  actionText: { fontSize: 14, fontWeight: '600', color: palette.ink },
});
