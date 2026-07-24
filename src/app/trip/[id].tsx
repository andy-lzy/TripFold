import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { LinearGradient } from 'expo-linear-gradient';
import { Redirect, useLocalSearchParams, useRouter } from 'expo-router';
import { useEffect, useRef, useState } from 'react';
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
import { Toast } from '@/components/Toast';
import { useAuth } from '@/providers/auth-provider';
import { deleteTrip, getTrip, updateTrip } from '@/services/trips';
import { listDays } from '@/services/days';
import {
  appendOrderKey,
  createItem,
  deleteItem,
  listItems,
  placeByTime,
  swapItemOrder,
  updateItem,
  type Bucket,
  type Item,
  type ItemType,
} from '@/services/items';
import { ItineraryBoard } from '@/features/itinerary/ItineraryBoard';
import { ItemEditSheet } from '@/features/itinerary/ItemEditSheet';
import type { ItemMovePatch } from '@/features/itinerary/drag-model';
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
  const [destination, setDestination] = useState('');
  const [startDate, setStartDate] = useState('');
  const [endDate, setEndDate] = useState('');
  const [formError, setFormError] = useState<string | null>(null);
  const [confirmingDelete, setConfirmingDelete] = useState(false);
  const [settingsOpen, setSettingsOpen] = useState(false);
  const [editingItem, setEditingItem] = useState<Item | null>(null);
  const [pendingDelete, setPendingDelete] = useState<Item | null>(null);
  const deleteTimer = useRef<ReturnType<typeof setTimeout> | null>(null);
  const pendingRef = useRef<Item | null>(null);

  const UNDO_WINDOW_MS = 5000;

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

  const itemsQuery = useQuery({
    queryKey: ['items', id],
    queryFn: () => listItems(id!),
    enabled: !!session && !!id,
  });

  const addItem = useMutation({
    mutationFn: (input: {
      dayId: string | null;
      title: string;
      type: ItemType;
      bucket: Bucket | null;
      orderKey: string;
    }) =>
      createItem({
        trip_id: id!,
        day_id: input.dayId,
        title: input.title,
        type: input.type,
        time_bucket: input.bucket,
        order_key: input.orderKey,
      }),
    onSuccess: () => qc.invalidateQueries({ queryKey: ['items', id] }),
  });

  const editItem = useMutation({
    mutationFn: (input: {
      id: string;
      patch: {
        title: string;
        type: ItemType;
        description: string | null;
        time_bucket: Bucket | null;
        start_time: string | null;
        day_id: string | null;
        order_key?: string;
      };
    }) => updateItem(input.id, input.patch),
    onSuccess: () => qc.invalidateQueries({ queryKey: ['items', id] }),
  });

  const reorder = useMutation({
    mutationFn: ({ a, b }: { a: Item; b: Item }) => swapItemOrder(a, b),
    // Optimistic: swap the two order keys in cache and re-sort so the row moves
    // instantly; the two writes + refetch reconcile in the background.
    onMutate: async ({ a, b }) => {
      await qc.cancelQueries({ queryKey: ['items', id] });
      const prev = qc.getQueryData<Item[]>(['items', id]);
      qc.setQueryData<Item[]>(['items', id], (old) =>
        (old ?? [])
          .map((it) =>
            it.id === a.id
              ? { ...it, order_key: b.order_key }
              : it.id === b.id
                ? { ...it, order_key: a.order_key }
                : it,
          )
          .sort((x, y) => (x.order_key < y.order_key ? -1 : x.order_key > y.order_key ? 1 : 0)),
      );
      return { prev };
    },
    onError: (_e, _v, ctx) => {
      if (ctx?.prev) qc.setQueryData(['items', id], ctx.prev);
    },
    onSettled: () => qc.invalidateQueries({ queryKey: ['items', id] }),
  });

  // Web drag drop: apply the item's new day/bucket/time/order to cache instantly,
  // then persist and reconcile.
  const moveItem = useMutation({
    mutationFn: ({ item, patch }: { item: Item; patch: ItemMovePatch }) =>
      updateItem(item.id, patch),
    onMutate: async ({ item, patch }) => {
      await qc.cancelQueries({ queryKey: ['items', id] });
      const prev = qc.getQueryData<Item[]>(['items', id]);
      qc.setQueryData<Item[]>(['items', id], (old) =>
        (old ?? [])
          .map((it) => (it.id === item.id ? { ...it, ...patch } : it))
          .sort((x, y) => (x.order_key < y.order_key ? -1 : x.order_key > y.order_key ? 1 : 0)),
      );
      return { prev };
    },
    onError: (_e, _v, ctx) => {
      if (ctx?.prev) qc.setQueryData(['items', id], ctx.prev);
    },
    onSettled: () => qc.invalidateQueries({ queryKey: ['items', id] }),
  });

  // The DB delete. Cache is already updated optimistically at queue time, so this
  // only commits to Postgres and reconciles on settle (a failure refetches the
  // still-present row back into view).
  const removeItem = useMutation({
    mutationFn: (item: Item) => deleteItem(item.id),
    onSettled: () => qc.invalidateQueries({ queryKey: ['items', id] }),
  });

  const clearDeleteTimer = () => {
    if (deleteTimer.current) {
      clearTimeout(deleteTimer.current);
      deleteTimer.current = null;
    }
  };

  const removeFromCache = (item: Item) =>
    qc.setQueryData<Item[]>(['items', id], (old) =>
      (old ?? []).filter((it) => it.id !== item.id),
    );

  const restoreToCache = (item: Item) =>
    qc.setQueryData<Item[]>(['items', id], (old) =>
      [...(old ?? []).filter((it) => it.id !== item.id), item].sort((x, y) =>
        x.order_key < y.order_key ? -1 : x.order_key > y.order_key ? 1 : 0,
      ),
    );

  // Undo-toast delete: hide the row now, defer the real delete for a grace window.
  // Undo cancels the timer and restores the row — no re-insert, so id/order survive.
  const queueDelete = (item: Item) => {
    clearDeleteTimer();
    // Only one pending slot; committing a prior delete before starting a new one.
    if (pendingRef.current && pendingRef.current.id !== item.id) {
      removeItem.mutate(pendingRef.current);
    }
    removeFromCache(item);
    pendingRef.current = item;
    setPendingDelete(item);
    deleteTimer.current = setTimeout(() => {
      deleteTimer.current = null;
      const it = pendingRef.current;
      pendingRef.current = null;
      setPendingDelete(null);
      if (it) removeItem.mutate(it);
    }, UNDO_WINDOW_MS);
  };

  const undoDelete = () => {
    clearDeleteTimer();
    const it = pendingRef.current;
    pendingRef.current = null;
    setPendingDelete(null);
    if (it) restoreToCache(it);
  };

  // Flush a queued delete if we unmount mid-window so it isn't silently lost.
  useEffect(() => {
    return () => {
      clearDeleteTimer();
      if (pendingRef.current) {
        deleteItem(pendingRef.current.id).catch(() => {});
        pendingRef.current = null;
      }
    };
  }, []);

  const save = useMutation({
    mutationFn: (patch: {
      name: string;
      destination: string | null;
      start_date: string | null;
      end_date: string | null;
    }) => updateTrip(id!, patch),
    onSuccess: () => {
      qc.invalidateQueries({ queryKey: ['trips'] });
      qc.invalidateQueries({ queryKey: ['trip', id] });
      qc.invalidateQueries({ queryKey: ['days', id] }); // dates changed → days regrow
      setEditing(false);
    },
  });

  const DATE_RE = /^\d{4}-\d{2}-\d{2}$/;

  const openEditor = () => {
    if (!trip.data) return;
    setName(trip.data.name);
    setDestination(trip.data.destination ?? '');
    setStartDate(trip.data.start_date ?? '');
    setEndDate(trip.data.end_date ?? '');
    setFormError(null);
    setEditing(true);
  };

  const submitEdit = () => {
    if (!name.trim()) return setFormError('Give your trip a name');
    if (startDate && !DATE_RE.test(startDate)) return setFormError('Start date must be YYYY-MM-DD');
    if (endDate && !DATE_RE.test(endDate)) return setFormError('End date must be YYYY-MM-DD');
    if (startDate && endDate && endDate < startDate)
      return setFormError('End date is before the start date');
    setFormError(null);
    save.mutate({
      name: name.trim(),
      destination: destination.trim() || null,
      start_date: startDate || null,
      end_date: endDate || startDate || null,
    });
  };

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
          <ItineraryBoard
            days={daysQuery.data ?? []}
            items={itemsQuery.data ?? []}
            onAddItem={(dayId, title, type, bucket, orderKey) =>
              addItem.mutate({ dayId, title, type, bucket, orderKey })
            }
            onEditItem={(item) => setEditingItem(item)}
            onDeleteItem={queueDelete}
            onReorder={(a, b) => reorder.mutate({ a, b })}
            onMoveItem={(item, patch) => moveItem.mutate({ item, patch })}
          />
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
                <Text style={styles.fieldLabel}>NAME</Text>
                <TextInput
                  style={styles.input}
                  value={name}
                  onChangeText={setName}
                  autoFocus
                  placeholder="Trip name"
                  placeholderTextColor={palette.muted}
                />
                <Text style={styles.fieldLabel}>DESTINATION</Text>
                <TextInput
                  style={styles.input}
                  value={destination}
                  onChangeText={setDestination}
                  placeholder="Where to"
                  placeholderTextColor={palette.muted}
                />
                <View style={styles.dateRow}>
                  <View style={{ flex: 1, gap: spacing.xs }}>
                    <Text style={styles.fieldLabel}>START</Text>
                    <TextInput
                      style={styles.input}
                      value={startDate}
                      onChangeText={setStartDate}
                      placeholder="2026-09-16"
                      placeholderTextColor={palette.muted}
                      inputMode="numeric"
                    />
                  </View>
                  <View style={{ flex: 1, gap: spacing.xs }}>
                    <Text style={styles.fieldLabel}>END</Text>
                    <TextInput
                      style={styles.input}
                      value={endDate}
                      onChangeText={setEndDate}
                      placeholder="2026-09-19"
                      placeholderTextColor={palette.muted}
                      inputMode="numeric"
                    />
                  </View>
                </View>
                {formError ? <Text style={styles.formError}>{formError}</Text> : null}
                <View style={styles.editRow}>
                  <Pressable onPress={() => setEditing(false)} hitSlop={8}>
                    <Text style={styles.cancel}>Cancel</Text>
                  </Pressable>
                  <Pressable onPress={submitEdit} hitSlop={8} disabled={save.isPending}>
                    <Text style={[styles.saveName, save.isPending && { opacity: 0.5 }]}>
                      Save changes
                    </Text>
                  </Pressable>
                </View>
              </View>
            ) : (
              <Pressable style={styles.action} onPress={openEditor}>
                <Text style={styles.actionText}>Edit trip details</Text>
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

      <ItemEditSheet
        item={editingItem}
        days={daysQuery.data ?? []}
        onClose={() => setEditingItem(null)}
        onSave={(patch) => {
          if (editingItem) {
            const items = itemsQuery.data ?? [];
            let next: typeof patch & { order_key?: string } = patch;
            if (patch.start_time && patch.day_id) {
              // Saved with an exact time on a real day: derive the bucket and
              // slot this item chronologically, moving nothing else.
              const placed = placeByTime(items, {
                id: editingItem.id,
                dayId: patch.day_id,
                startTime: patch.start_time,
              });
              next = { ...patch, time_bucket: placed.time_bucket, order_key: placed.order_key };
            } else if (patch.day_id !== editingItem.day_id) {
              // Moved to another day/Ideas without a time: append to the target.
              next = {
                ...patch,
                order_key: appendOrderKey(items.filter((it) => it.day_id === patch.day_id)),
              };
            }
            editItem.mutate({ id: editingItem.id, patch: next });
          }
          setEditingItem(null);
        }}
        onDelete={(item) => {
          queueDelete(item);
          setEditingItem(null);
        }}
      />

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

      <Toast
        visible={!!pendingDelete}
        message="Item deleted"
        actionLabel="Undo"
        onAction={undoDelete}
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
  fieldLabel: { fontFamily: fonts.mono, fontSize: 10, letterSpacing: 1.2, color: palette.muted },
  dateRow: { flexDirection: 'row', gap: spacing.md },
  formError: { fontSize: 13, color: palette.now },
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
