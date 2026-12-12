import { BookingCostSummary } from '@/features/bookings/BookingCostSummary';
import { BookingDetails } from '@/features/bookings/BookingDetails';
import { bookingDetailsKind } from '@/features/bookings/booking-details';
import { CarRentalBookings } from '@/features/bookings/CarRentalBookings';
import { StayBookings } from '@/features/bookings/StayBookings';
import { StaySheet, type StayRequest } from '@/features/bookings/StaySheet';
import { PastePlanSheet } from '@/features/import/PastePlanSheet';
import { TicketBookings } from '@/features/bookings/TicketBookings';
import { TransitBookings } from '@/features/bookings/TransitBookings';
import { listStayOverrides, setStayOverride } from '@/services/stay-overrides';
import { accountKeys } from '@/providers/account-cache';
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { LinearGradient } from 'expo-linear-gradient';
import { Redirect, useLocalSearchParams, useNavigation, useRouter } from 'expo-router';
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
import { DateRangeField } from '@/components/DateRangePicker';
import { Toast } from '@/components/Toast';
import { useAuth } from '@/providers/auth-provider';
import { deleteTrip, getTrip, updateTrip, type TransitLeg } from '@/services/trips';
import { listDays } from '@/services/days';
import { savePastedPlan, type PastedPlanEntry } from '@/services/plan-import';
import {
  appendOrderKey,
  createItem,
  deleteItem,
  listItems,
  saveStay,
  setItemTransitLeg,
  placeByTime,
  swapItemOrder,
  updateItem,
  type BookingProofPatch,
  type Bucket,
  type Item,
  type ItemType,
} from '@/services/items';
import { ItineraryBoard } from '@/features/itinerary/ItineraryBoard';
import { ItemEditSheet, type ItemEditPatch } from '@/features/itinerary/ItemEditSheet';
import type { ItemMovePatch } from '@/features/itinerary/drag-model';
import { coverGradient, dayCount, formatDateRange } from '@/features/trips/trip-display';
import { fonts, palette, radii, spacing } from '@/theme/tokens';

/**
 * Trip detail — the itinerary overview (Days list) plus trip settings.
 * Dated stays are shared with the Bookings coverage view.
 */
export default function TripDetailScreen() {
  const { id, bookingId, transitId, flightId, tab: initialTab } = useLocalSearchParams<{
    id: string; bookingId?: string; transitId?: string; flightId?: string; tab?: string;
  }>();
  // Keep detail URLs created before tickets were supported working.
  const detailId = bookingId ?? transitId ?? flightId;
  const { session, loading, isCurrentAccount } = useAuth();
  const router = useRouter();
  const navigation = useNavigation();
  const qc = useQueryClient();
  const [tab, setTab] = useState<'itinerary' | 'bookings'>(initialTab === 'bookings' ? 'bookings' : 'itinerary');
  const [stayRequest, setStayRequest] = useState<StayRequest | null>(null);
  const [importOpen, setImportOpen] = useState(false);
  const [importedCount, setImportedCount] = useState<number | null>(null);
  const [editing, setEditing] = useState(false);
  const [name, setName] = useState('');
  const [startDate, setStartDate] = useState<string | null>(null);
  const [endDate, setEndDate] = useState<string | null>(null);
  const [formError, setFormError] = useState<string | null>(null);
  const [confirmingDelete, setConfirmingDelete] = useState(false);
  const [settingsOpen, setSettingsOpen] = useState(false);
  const [editingItem, setEditingItem] = useState<Item | null>(null);
  const [pendingDelete, setPendingDelete] = useState<Item | null>(null);
  const deleteTimer = useRef<ReturnType<typeof setTimeout> | null>(null);
  const pendingRef = useRef<Item | null>(null);

  const UNDO_WINDOW_MS = 5000;

  const trip = useQuery({
    queryKey: accountKeys.trip(session?.user.id, id),
    queryFn: () => getTrip(id!),
    enabled: !!session && !!id,
  });

  const daysQuery = useQuery({
    queryKey: accountKeys.days(session?.user.id, id),
    queryFn: () => listDays(id!),
    enabled: !!session && !!id,
  });

  const itemsQuery = useQuery({
    queryKey: accountKeys.items(session?.user.id, id),
    queryFn: () => listItems(id!),
    enabled: !!session && !!id,
  });

  const overridesQuery = useQuery({
    queryKey: accountKeys.stayOverrides(session?.user.id, id),
    queryFn: () => listStayOverrides(id!),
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
    onSuccess: () => qc.invalidateQueries({ queryKey: accountKeys.items(session?.user.id, id) }),
  });

  const editItem = useMutation({
    mutationFn: (input: {
      id: string;
      patch: ItemEditPatch & { order_key?: string };
      proof?: BookingProofPatch;
    }) => updateItem(input.id, input.patch, input.proof),
    onSuccess: () => qc.invalidateQueries({ queryKey: accountKeys.items(session?.user.id, id) }),
  });

  const reorder = useMutation({
    mutationFn: ({ a, b }: { a: Item; b: Item }) => swapItemOrder(a, b),
    // Optimistic: swap the two order keys in cache and re-sort so the row moves
    // instantly; the two writes + refetch reconcile in the background.
    onMutate: async ({ a, b }) => {
      await qc.cancelQueries({ queryKey: accountKeys.items(session?.user.id, id) });
      const prev = qc.getQueryData<Item[]>(accountKeys.items(session?.user.id, id));
      qc.setQueryData<Item[]>(accountKeys.items(session?.user.id, id), (old) =>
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
      if (ctx?.prev) qc.setQueryData(accountKeys.items(session?.user.id, id), ctx.prev);
    },
    onSettled: () => qc.invalidateQueries({ queryKey: accountKeys.items(session?.user.id, id) }),
  });

  // Web drag drop: apply the item's new day/bucket/time/order to cache instantly,
  // then persist and reconcile.
  const moveItem = useMutation({
    mutationFn: ({ item, patch }: { item: Item; patch: ItemMovePatch }) =>
      updateItem(item.id, patch),
    onMutate: async ({ item, patch }) => {
      await qc.cancelQueries({ queryKey: accountKeys.items(session?.user.id, id) });
      const prev = qc.getQueryData<Item[]>(accountKeys.items(session?.user.id, id));
      qc.setQueryData<Item[]>(accountKeys.items(session?.user.id, id), (old) =>
        (old ?? [])
          .map((it) => (it.id === item.id ? { ...it, ...patch } : it))
          .sort((x, y) => (x.order_key < y.order_key ? -1 : x.order_key > y.order_key ? 1 : 0)),
      );
      return { prev };
    },
    onError: (_e, _v, ctx) => {
      if (ctx?.prev) qc.setQueryData(accountKeys.items(session?.user.id, id), ctx.prev);
    },
    onSettled: () => qc.invalidateQueries({ queryKey: accountKeys.items(session?.user.id, id) }),
  });

  // The DB delete. Cache is already updated optimistically at queue time, so this
  // only commits to Postgres and reconciles on settle (a failure refetches the
  // still-present row back into view).
  const removeItem = useMutation({
    mutationFn: (item: Item) => deleteItem(item.id),
    onSettled: () => qc.invalidateQueries({ queryKey: accountKeys.items(session?.user.id, id) }),
  });

  const clearDeleteTimer = () => {
    if (deleteTimer.current) {
      clearTimeout(deleteTimer.current);
      deleteTimer.current = null;
    }
  };

  const removeFromCache = (item: Item) =>
    qc.setQueryData<Item[]>(accountKeys.items(session?.user.id, id), (old) =>
      (old ?? []).filter((it) => it.id !== item.id),
    );

  const restoreToCache = (item: Item) =>
    qc.setQueryData<Item[]>(accountKeys.items(session?.user.id, id), (old) =>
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
      if (pendingRef.current && isCurrentAccount()) {
        deleteItem(pendingRef.current.id).catch(() => {});
        pendingRef.current = null;
      }
    };
  }, [isCurrentAccount]);

  const save = useMutation({
    mutationFn: (patch: {
      name: string;
      start_date: string | null;
      end_date: string | null;
    }) => updateTrip(id!, patch),
    onSuccess: () => {
      qc.invalidateQueries({ queryKey: accountKeys.trips(session?.user.id) });
      qc.invalidateQueries({ queryKey: accountKeys.trip(session?.user.id, id) });
      qc.invalidateQueries({ queryKey: accountKeys.days(session?.user.id, id) }); // dates changed → days regrow
      // Regrow relocates items too: trimming a day sets its items' day_id to
      // NULL (schema: on delete set null = Ideas). Without this the item
      // vanishes from the board until a reload.
      qc.invalidateQueries({ queryKey: accountKeys.items(session?.user.id, id) });
      setEditing(false);
    },
  });

  const changeTransit = useMutation({
    mutationFn: async (change: { leg: TransitLeg; notNeeded: boolean } | { item: Item; leg: TransitLeg | null }) => {
      if ('item' in change) {
        await setItemTransitLeg(change.item, change.leg);
      } else {
        const column = change.leg === 'outbound' ? 'outbound_not_needed' : 'return_not_needed';
        await updateTrip(id!, { [column]: change.notNeeded });
      }
    },
    onSettled: async (_data, _error, change) => {
      if ('item' in change) {
        await qc.invalidateQueries({ queryKey: accountKeys.items(session?.user.id, id) });
        return;
      }
      await Promise.all([
        qc.invalidateQueries({ queryKey: accountKeys.trip(session?.user.id, id) }),
        qc.invalidateQueries({ queryKey: accountKeys.trips(session?.user.id) }),
      ]);
    },
  });

  const openEditor = () => {
    if (!trip.data) return;
    setName(trip.data.name);
    setStartDate(trip.data.start_date);
    setEndDate(trip.data.end_date);
    setFormError(null);
    setEditing(true);
  };

  const submitEdit = () => {
    if (!name.trim()) return setFormError('Give your trip a name');
    setFormError(null);
    save.mutate({
      name: name.trim(),
      start_date: startDate,
      end_date: endDate ?? startDate,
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
      if (!isCurrentAccount()) return;
      qc.invalidateQueries({ queryKey: accountKeys.trips(session?.user.id) });
      router.replace('/');
    });

  const openItem = (item: Item) => {
    if (bookingDetailsKind(item)) {
      router.push({ pathname: '/trip/[id]', params: { id, bookingId: item.id, tab } });
    } else {
      setEditingItem(item);
    }
  };
  const closeBooking = () => {
    if (router.canGoBack()) router.back();
    else router.replace({ pathname: '/trip/[id]', params: { id, tab } });
  };
  const detailBooking = detailId ? itemsQuery.data?.find((item) => item.id === detailId) : undefined;
  const ticketDayId = detailBooking?.type === 'activity' && !detailBooking.reservation_date ? detailBooking.day_id : null;
  const plannedDate = ticketDayId ? daysQuery.data?.find((day) => day.id === ticketDayId)?.date ?? null : null;

  const importPlan = async (entries: PastedPlanEntry[]) => {
    const [currentDays, currentItems] = await Promise.all([listDays(t.id), listItems(t.id)]);
    if (!isCurrentAccount()) return;
    qc.setQueryData(accountKeys.days(session.user.id, t.id), currentDays);
    await savePastedPlan(t.id, entries, currentDays, currentItems);
    if (!isCurrentAccount()) return;
    await qc.invalidateQueries({ queryKey: accountKeys.items(session.user.id, t.id) });
    setImportedCount(entries.length);
  };

  const tripOverview = (
    <>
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
            </Text>
          </View>
        </SafeAreaView>
      </View>

      <ScrollView contentContainerStyle={styles.body}>
        <View style={{ flexDirection: 'row', gap: spacing.lg }}>
          {(['itinerary', 'bookings'] as const).map((value) => <Pressable key={value} accessibilityRole="tab" aria-selected={tab === value} onPress={() => setTab(value)} style={{ paddingVertical: 12 }}>
            <Text style={{ color: tab === value ? palette.ink : palette.muted, fontWeight: '600' }}>{value === 'itinerary' ? 'Itinerary' : 'Bookings'}</Text>
          </Pressable>)}
        </View>
        {itemsQuery.isLoading || (tab === 'itinerary' ? daysQuery.isLoading : overridesQuery.isLoading) ? (
          <ActivityIndicator color={palette.ink} style={{ marginTop: spacing.lg }} />
        ) : itemsQuery.isError || (tab === 'itinerary' ? daysQuery.isError : overridesQuery.isError) ? (
          <Pressable accessibilityRole="button" onPress={() => { itemsQuery.refetch(); daysQuery.refetch(); overridesQuery.refetch(); }}><Text style={styles.formError}>Could not load your plans. Tap to retry.</Text></Pressable>
        ) : tab === 'bookings' ? (
          <>
            <StayBookings trip={t} items={itemsQuery.data ?? []} overrides={overridesQuery.data ?? []} onAddStay={setStayRequest} onOpenItem={openItem} onOverride={async (date, reason) => {
              await setStayOverride(id!, date, reason);
              await qc.invalidateQueries({ queryKey: accountKeys.stayOverrides(session?.user.id, id) });
            }} />
            <TransitBookings
              trip={t}
              items={itemsQuery.data ?? []}
              onChange={(leg, notNeeded) => changeTransit.mutate({ leg, notNeeded })}
              onLink={(item, leg) => changeTransit.mutateAsync({ item, leg })}
              onOpen={openItem}
              onOpenItinerary={() => setTab('itinerary')}
              saving={changeTransit.isPending}
              failed={changeTransit.isError}
            />
            <TicketBookings items={itemsQuery.data ?? []} onOpen={openItem} />
            <CarRentalBookings items={itemsQuery.data ?? []} onOpen={openItem} />
            <BookingCostSummary items={itemsQuery.data ?? []} />
          </>
        ) : (
          <>
            <Pressable accessibilityRole="button" style={styles.importAction} onPress={() => { setImportedCount(null); setImportOpen(true); }}>
              <Text style={styles.link}>Import plan</Text>
            </Pressable>
            {importedCount !== null && <Text role="status" accessibilityLiveRegion="polite" style={styles.importStatus}>
              Imported {importedCount} {importedCount === 1 ? 'entry' : 'entries'}
            </Text>}
            <ItineraryBoard
              days={daysQuery.data ?? []}
              items={itemsQuery.data ?? []}
              onAddItem={(dayId, title, type, bucket, orderKey) => {
                if (type === 'lodging') setStayRequest({ title, date: daysQuery.data?.find((d) => d.id === dayId)?.date ?? t.start_date ?? undefined });
                else addItem.mutate({ dayId, title, type, bucket, orderKey });
              }}
              onEditItem={openItem}
              onDeleteItem={queueDelete}
              onReorder={(a, b) => reorder.mutate({ a, b })}
              onMoveItem={(item, patch) => moveItem.mutate({ item, patch })}
            />
          </>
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
                <Text style={styles.fieldLabel}>DATES</Text>
                <DateRangeField
                  start={startDate}
                  end={endDate}
                  onChange={(s, e) => {
                    setStartDate(s);
                    setEndDate(e);
                  }}
                />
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
    </>
  );

  return (
    <View style={styles.screen}>
      {detailId ? (
        <BookingDetails
          key={detailId}
          booking={detailBooking}
          plannedDate={plannedDate}
          loading={itemsQuery.isLoading || (!!ticketDayId && daysQuery.isLoading)}
          failed={itemsQuery.isError}
          onRetry={() => { void itemsQuery.refetch(); }}
          onBack={closeBooking}
          onEdit={(item) => {
            if (item.type === 'lodging') setStayRequest({ item, date: tab === 'bookings' ? t.start_date ?? undefined : undefined });
            else setEditingItem(item);
          }}
        />
      ) : tripOverview}

      {importOpen && <PastePlanSheet tripId={t.id} days={daysQuery.data ?? []} onClose={() => setImportOpen(false)} onConfirm={importPlan} />}

      {stayRequest && <StaySheet request={stayRequest} onClose={() => setStayRequest(null)} onDelete={queueDelete} onSave={async (input, item, proof) => {
        const saved = await saveStay(id!, input, item, proof);
        await qc.cancelQueries({ queryKey: accountKeys.items(session?.user.id, id) });
        qc.setQueryData<Item[]>(accountKeys.items(session?.user.id, id), (old) => [...(old ?? []).filter((it) => it.id !== saved.id), saved]);
      }} />}

      <ItemEditSheet
        item={editingItem}
        days={daysQuery.data ?? []}
        onClose={() => setEditingItem(null)}
        onSave={async (patch, proof) => {
          if (editingItem) {
            const items = itemsQuery.data ?? [];
            let next: typeof patch & { order_key?: string } = patch;
            if (patch.start_time && patch.day_id && !patch.reservation_date
              && (patch.start_time !== editingItem.start_time || patch.day_id !== editingItem.day_id)) {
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
            const saved = await editItem.mutateAsync({ id: editingItem.id, patch: next, proof });
            if (detailId && !bookingDetailsKind(saved) && isCurrentAccount() && navigation.isFocused()) closeBooking();
          }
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
  importAction: { alignSelf: 'flex-start', minHeight: 44, justifyContent: 'center' },
  importStatus: { color: palette.ink, fontSize: 14 },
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
