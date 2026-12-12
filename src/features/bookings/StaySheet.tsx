import { useState } from 'react';
import { Modal, Pressable, ScrollView, StyleSheet, Text, TextInput, View } from 'react-native';

import { DateRangeField } from '@/components/DateRangePicker';
import { bookingCostChanges } from '@/features/bookings/booking-costs';
import { BookingCostFields } from '@/features/bookings/BookingCostFields';
import type { BookingProofPatch, BookingState, Item, StayInput } from '@/services/items';
import { fonts, palette, radii, spacing } from '@/theme/tokens';
import { nextDate, stayIsBooked, validDate } from './stay-coverage';

export type StayRequest = { item?: Item; date?: string; title?: string };
type Props = {
  request: StayRequest;
  onClose: () => void;
  onSave: (input: StayInput, item?: Item, proof?: BookingProofPatch) => Promise<void>;
  onDelete: (item: Item) => void;
};

/** Mounted per opening: the draft never leaks to the next stay. */
export function StaySheet({ request, onClose, onSave, onDelete }: Props) {
  const item = request.item;
  const [title, setTitle] = useState(item?.title ?? request.title ?? '');
  const [checkIn, setCheckIn] = useState<string | null>(item?.stay_check_in ?? request.date ?? null);
  const [checkOut, setCheckOut] = useState<string | null>(item?.stay_check_out ?? (request.date ? nextDate(request.date) : null));
  const [bookingState, setBookingState] = useState<BookingState>(item?.booking_state ?? 'needed');
  const [address, setAddress] = useState(item?.location_text ?? '');
  const [provider, setProvider] = useState(item?.booking?.provider ?? '');
  const [code, setCode] = useState(item?.booking?.confirmation ?? '');
  const [notes, setNotes] = useState(item?.description ?? '');
  const [amount, setAmount] = useState(item?.cost_amount ?? '');
  const [currency, setCurrency] = useState(item?.cost_currency ?? '');
  const [pending, setPending] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const booked = bookingState === 'booked' || bookingState === 'confirmed';
  const close = () => { if (!pending) onClose(); };

  const submit = async () => {
    if (!title.trim()) return setError('Enter a hotel or stay name.');
    if (!validDate(checkIn) || !validDate(checkOut) || checkOut <= checkIn) {
      return setError('Choose check-in and check-out dates, with at least one night.');
    }
    const cost = bookingCostChanges(amount, currency, item);
    if (cost.error) return setError(cost.error);
    const providerText = provider.trim();
    const confirmation = code.trim();
    const proof: BookingProofPatch = {};
    if (providerText !== (item?.booking?.provider ?? '').trim()) proof.provider = providerText || null;
    if (confirmation !== (item?.booking?.confirmation ?? '').trim()) proof.confirmation = confirmation || null;
    setPending(true);
    setError(null);
    try {
      await onSave({
        title: title.trim(), stay_check_in: checkIn, stay_check_out: checkOut,
        ...(!item || bookingState !== item.booking_state ? { booking_state: bookingState } : {}),
        location_text: address.trim() || null,
        description: notes.trim() || null,
        ...cost.patch,
      }, item, Object.keys(proof).length ? proof : undefined);
      onClose();
    } catch (e) {
      setError(e instanceof Error ? e.message : 'Could not save this stay. Your changes are still here; try again.');
    } finally { setPending(false); }
  };

  return (
    <Modal visible transparent animationType="fade" onRequestClose={close}>
      <View style={s.backdrop}>
        <View style={s.sheet}>
          <ScrollView contentContainerStyle={s.content} keyboardShouldPersistTaps="handled">
            <View style={s.row}>
              <Text style={s.title}>{item ? 'Edit stay' : 'Add stay'}</Text>
              <Pressable accessibilityRole="button" disabled={pending} onPress={close} style={s.tap}><Text style={s.link}>Close</Text></Pressable>
            </View>
            <Text style={s.label}>STAY NAME</Text>
            <TextInput accessibilityLabel="Stay name" style={s.input} value={title} onChangeText={setTitle} placeholder="Hotel or accommodation" editable={!pending} />
            <Text style={s.label}>WHEN · CHECK-IN → CHECK-OUT</Text>
            <DateRangeField start={checkIn} end={checkOut} nights accessibilityLabel="Stay dates" onChange={(a, b) => { setCheckIn(a); setCheckOut(b); }} />
            <Text style={s.hint}>These dates stay fixed when you change your trip dates.</Text>
            <Text style={s.label}>WHERE</Text>
            <TextInput accessibilityLabel="Stay address" style={s.input} value={address} onChangeText={setAddress} placeholder="Address (optional)" editable={!pending} />
            <Text style={s.label}>BOOKING STATUS</Text>
            <View style={s.row}>
              {(['needed', 'booked', 'optional', 'skipped'] as const).map((state) => {
                const selected = state === 'booked' ? booked : bookingState === state || (state === 'needed' && bookingState === 'n/a');
                const label = { needed: 'Not booked', booked: 'Booked', optional: 'Optional', skipped: 'Skipped' }[state];
                return <Pressable key={state} accessibilityRole="radio" aria-checked={selected} disabled={pending}
                  onPress={() => setBookingState(state === 'booked' && item && stayIsBooked(item) ? item.booking_state : state)}
                  style={[s.choice, selected && s.selected]}>
                  <Text style={{ color: selected ? '#fff' : palette.ink }}>{label}</Text>
                </Pressable>;
              })}
            </View>
            <Text style={s.hint}>Only stays you mark booked cover nights. A code alone does not change the status.</Text>
            <Text style={s.label}>PROOF · OPTIONAL DETAILS</Text>
            <TextInput accessibilityLabel="Booking provider" style={s.input} value={provider} onChangeText={setProvider} placeholder="Provider (optional)" editable={!pending} />
            <TextInput accessibilityLabel="Confirmation code" style={[s.input, { fontFamily: fonts.mono }]} value={code} onChangeText={setCode} placeholder="Confirmation code (optional)" autoCapitalize="none" editable={!pending} />
            <BookingCostFields amount={amount} currency={currency} pending={pending} onAmountChange={setAmount} onCurrencyChange={setCurrency} />
            <TextInput accessibilityLabel="Stay notes" style={s.input} value={notes} onChangeText={setNotes} placeholder="Check-in instructions or notes" multiline editable={!pending} />
            {error && <Text accessibilityRole="alert" style={s.error}>{error}</Text>}
            <Pressable accessibilityRole="button" disabled={pending} onPress={submit} style={[s.primary, pending && { opacity: 0.5 }]}><Text style={s.primaryText}>{pending ? 'Saving…' : 'Save stay'}</Text></Pressable>
            {item && <Pressable accessibilityRole="button" disabled={pending} onPress={() => { onDelete(item); onClose(); }} style={s.tap}><Text style={s.error}>Delete stay</Text></Pressable>}
          </ScrollView>
        </View>
      </View>
    </Modal>
  );
}

const s = StyleSheet.create({
  backdrop: { flex: 1, justifyContent: 'center', alignItems: 'center', backgroundColor: 'rgba(12,17,32,0.45)', padding: spacing.lg },
  sheet: { maxHeight: '90%', width: '100%', maxWidth: 520, backgroundColor: palette.cloud, borderRadius: radii.cover, overflow: 'hidden' },
  content: { padding: spacing.lg, gap: spacing.md },
  row: { flexDirection: 'row', alignItems: 'center', gap: spacing.sm, flexWrap: 'wrap' },
  title: { flex: 1, fontFamily: fonts.display, fontSize: 24, color: palette.ink },
  label: { fontFamily: fonts.mono, fontSize: 11, letterSpacing: 1, color: palette.muted },
  input: { backgroundColor: palette.card, borderWidth: 1, borderColor: palette.line, borderRadius: radii.row, padding: 12, fontSize: 15, color: palette.ink, minHeight: 44 },
  hint: { fontSize: 12, lineHeight: 18, color: palette.muted },
  tap: { minHeight: 44, justifyContent: 'center', paddingHorizontal: 8 },
  link: { color: palette.ink, fontWeight: '600' },
  choice: { borderWidth: 1, borderColor: palette.line, borderRadius: radii.pill, padding: 12, minHeight: 44 },
  selected: { backgroundColor: palette.ink, borderColor: palette.ink },
  primary: { backgroundColor: palette.ink, padding: 14, borderRadius: radii.pill, alignItems: 'center', minHeight: 44 },
  primaryText: { color: '#fff', fontWeight: '600' },
  error: { color: '#AD3420', fontSize: 14 },
});
