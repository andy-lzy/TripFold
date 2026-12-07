import { useState } from 'react';
import { Modal, Pressable, ScrollView, StyleSheet, Text, TextInput, View } from 'react-native';

import { DateRangeField } from '@/components/DateRangePicker';
import type { Item, StayInput } from '@/services/items';
import { fonts, palette, radii, spacing } from '@/theme/tokens';
import { isDatedStay, nextDate, stayIsBooked, stayStatus, validDate } from './stay-coverage';

export type StayRequest = { item?: Item; date?: string; title?: string };
type Props = {
  request: StayRequest;
  onClose: () => void;
  onSave: (input: StayInput, item?: Item) => Promise<void>;
  onDelete: (item: Item) => void;
};

/** Mounted per opening: the draft never leaks to the next stay. */
export function StaySheet({ request, onClose, onSave, onDelete }: Props) {
  const item = request.item;
  const [editing, setEditing] = useState(!item || !isDatedStay(item));
  const [title, setTitle] = useState(item?.title ?? request.title ?? '');
  const [checkIn, setCheckIn] = useState<string | null>(item?.stay_check_in ?? request.date ?? null);
  const [checkOut, setCheckOut] = useState<string | null>(item?.stay_check_out ?? (request.date ? nextDate(request.date) : null));
  const [booked, setBooked] = useState(item ? stayIsBooked(item) : false);
  const [address, setAddress] = useState(item?.location_text ?? '');
  const [provider, setProvider] = useState(item?.booking?.provider ?? '');
  const [code, setCode] = useState(item?.booking?.confirmation ?? '');
  const [notes, setNotes] = useState(item?.description ?? '');
  const [pending, setPending] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const close = () => { if (!pending) onClose(); };

  const submit = async () => {
    if (!title.trim()) return setError('Enter a hotel or stay name.');
    if (!validDate(checkIn) || !validDate(checkOut) || checkOut <= checkIn) {
      return setError('Choose check-in and check-out dates, with at least one night.');
    }
    setPending(true);
    setError(null);
    try {
      await onSave({
        title: title.trim(), stay_check_in: checkIn, stay_check_out: checkOut,
        booking_state: booked ? 'booked' : 'needed', location_text: address.trim() || null,
        description: notes.trim() || null,
        booking: { ...item?.booking, provider: provider.trim(), confirmation: code.trim() },
      }, item);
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
              <Text style={s.title}>{editing ? (item ? 'Edit stay' : 'Add stay') : item?.title}</Text>
              <Pressable accessibilityRole="button" disabled={pending} onPress={close} style={s.tap}><Text style={s.link}>Close</Text></Pressable>
            </View>
            {editing ? <>
              <Text style={s.label}>STAY NAME</Text>
              <TextInput accessibilityLabel="Stay name" style={s.input} value={title} onChangeText={setTitle} placeholder="Hotel or accommodation" editable={!pending} />
              <Text style={s.label}>WHEN · CHECK-IN → CHECK-OUT</Text>
              <DateRangeField start={checkIn} end={checkOut} nights accessibilityLabel="Stay dates" onChange={(a, b) => { setCheckIn(a); setCheckOut(b); }} />
              <Text style={s.hint}>These dates stay fixed when you change your trip dates.</Text>
              <Text style={s.label}>WHERE</Text>
              <TextInput accessibilityLabel="Stay address" style={s.input} value={address} onChangeText={setAddress} placeholder="Address (optional)" editable={!pending} />
              <Text style={s.label}>BOOKING STATUS</Text>
              <View style={s.row}>
                {[false, true].map((value) => <Pressable key={String(value)} accessibilityRole="radio" accessibilityState={{ checked: booked === value }} disabled={pending} onPress={() => setBooked(value)} style={[s.choice, booked === value && s.selected]}>
                  <Text style={{ color: booked === value ? '#fff' : palette.ink }}>{value ? 'Booked' : 'Not booked'}</Text>
                </Pressable>)}
              </View>
              <Text style={s.hint}>Only stays you mark booked cover nights. A code alone does not change the status.</Text>
              <Text style={s.label}>PROOF · OPTIONAL DETAILS</Text>
              <TextInput accessibilityLabel="Booking provider" style={s.input} value={provider} onChangeText={setProvider} placeholder="Provider (optional)" editable={!pending} />
              <TextInput accessibilityLabel="Confirmation code" style={[s.input, { fontFamily: fonts.mono }]} value={code} onChangeText={setCode} placeholder="Confirmation code (optional)" autoCapitalize="none" editable={!pending} />
              <TextInput accessibilityLabel="Stay notes" style={s.input} value={notes} onChangeText={setNotes} placeholder="Check-in instructions or notes" multiline editable={!pending} />
              {error && <Text accessibilityRole="alert" style={s.error}>{error}</Text>}
              <Pressable accessibilityRole="button" disabled={pending} onPress={submit} style={[s.primary, pending && { opacity: 0.5 }]}><Text style={s.primaryText}>{pending ? 'Saving…' : 'Save stay'}</Text></Pressable>
            </> : item && <>
              <Text style={s.label}>WHEN</Text>
              <Text style={s.fact}>Check-in {item.stay_check_in}{'\n'}Check-out {item.stay_check_out}</Text>
              <Text style={s.label}>WHERE</Text>
              <Text selectable style={s.body}>{item.location_text || 'No address recorded'}</Text>
              <Text style={s.label}>PROOF</Text>
              <Text style={s.body}>{stayStatus(item)}</Text>
              <Text selectable style={s.fact}>{item.booking?.provider || 'No provider recorded'}{'\n'}{item.booking?.confirmation || 'No confirmation code recorded'}</Text>
              <Text style={s.hint}>Booking details are recorded by you, not verified with the provider.</Text>
              {item.description && <Text selectable style={s.body}>{item.description}</Text>}
              <Pressable accessibilityRole="button" onPress={() => setEditing(true)} style={s.primary}><Text style={s.primaryText}>Edit stay</Text></Pressable>
            </>}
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
  body: { fontSize: 16, color: palette.ink, lineHeight: 24 },
  fact: { fontFamily: fonts.mono, color: palette.ink, fontSize: 14, lineHeight: 24 },
  tap: { minHeight: 44, justifyContent: 'center', paddingHorizontal: 8 },
  link: { color: palette.ink, fontWeight: '600' },
  choice: { borderWidth: 1, borderColor: palette.line, borderRadius: radii.pill, padding: 12, minHeight: 44 },
  selected: { backgroundColor: palette.ink, borderColor: palette.ink },
  primary: { backgroundColor: palette.ink, padding: 14, borderRadius: radii.pill, alignItems: 'center', minHeight: 44 },
  primaryText: { color: '#fff', fontWeight: '600' },
  error: { color: '#AD3420', fontSize: 14 },
});
