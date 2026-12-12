import { DateRangeField } from '@/components/DateRangePicker';
import { bookingCostCategory, bookingCostChanges } from '@/features/bookings/booking-costs';
import { isBookedState } from '@/features/bookings/booking-status';
import { BookingCostFields } from '@/features/bookings/BookingCostFields';
import { BookingStatusPicker } from '@/features/bookings/BookingStatusPicker';
import { validDate } from '@/features/bookings/stay-coverage';
import { isTicketedActivity } from '@/features/bookings/ticket-coverage';
import { TicketFields } from '@/features/bookings/TicketFields';
import { isTransitType } from '@/features/bookings/transit-coverage';
import {
  changedTransportDetails, LOCAL_TIME_PATTERN, normalizeLocalTime, normalizeTransportDetails,
  transportDetailsError, transportScheduleError, type TransportDetailsDraft,
} from '@/features/bookings/transport-details';
import { TransportDetailsFields } from '@/features/bookings/TransportDetailsFields';
import { useState } from 'react';
import {
  Dimensions,
  Modal,
  Pressable,
  ScrollView,
  StyleSheet,
  Text,
  TextInput,
  View,
} from 'react-native';

import type { TripDay } from '@/services/days';
import { bucketForTime, type BookingCost, type BookingProofPatch, type Bucket, type Item, type ItemType, type TransportDetails } from '@/services/items';
import { TypePicker } from '@/features/itinerary/TypePicker';
import { BucketPicker } from '@/features/itinerary/BucketPicker';
import { formatTime } from '@/features/itinerary/item-display';
import { fonts, palette, radii, spacing } from '@/theme/tokens';

export type ItemEditPatch = Pick<Item, 'title' | 'type' | 'description' | 'time_bucket' | 'start_time' | 'day_id' | 'reservation_date'>
  & Partial<Pick<Item, 'booking_state'> & TransportDetails & BookingCost>;

type Props = {
  item: Item | null;
  days: TripDay[];
  onClose: () => void;
  onSave: (patch: ItemEditPatch, proof?: BookingProofPatch) => Promise<void>;
  onDelete: (item: Item) => void;
};

const rentalChoices = [
  { state: 'optional', label: 'Optional' },
  { state: 'booked', label: 'Marked booked' },
  { state: 'skipped', label: 'Skip rental' },
] as const;

/** Bottom sheet to edit an item's title, type, and notes (or delete it). */
export function ItemEditSheet(props: Props) {
  return props.item ? <ItemEditor key={props.item.id} {...props} item={props.item} /> : null;
}

/** Each opening/item gets a fresh draft; background refetches preserve edits. */
function ItemEditor({ item, days, onClose, onSave, onDelete }: Omit<Props, 'item'> & { item: Item }) {
  const recordedCode = typeof item.booking?.confirmation === 'string' ? item.booking.confirmation : '';
  const recordedDriver = typeof item.booking?.driver === 'string' ? item.booking.driver : '';
  const [title, setTitle] = useState(item.title);
  const [type, setType] = useState<ItemType>(item.type);
  const [notes, setNotes] = useState(item.description ?? '');
  const [bucket, setBucket] = useState<Bucket | null>(item.time_bucket);
  const [time, setTime] = useState(formatTime(item.start_time) ?? '');
  const [dayId, setDayId] = useState<string | null>(item.day_id);
  const [bookingState, setBookingState] = useState(item.booking_state);
  const [fixedByChoice, setFixedByChoice] = useState(!!item.reservation_date);
  const [reservationDate, setReservationDate] = useState(item.reservation_date ?? days.find(d => d.id === item.day_id)?.date ?? '');
  const [ticketVenue, setTicketVenue] = useState(item.location_text ?? '');
  const [ticketCode, setTicketCode] = useState(recordedCode);
  const [amount, setAmount] = useState(item.cost_amount ?? '');
  const [currency, setCurrency] = useState(item.cost_currency ?? '');
  const [detailsDraft, setDetailsDraft] = useState<TransportDetailsDraft>({
    location_text: item.location_text ?? '',
    end_location_text: item.end_location_text ?? '',
    end_time: formatTime(item.end_time) ?? '',
    arrival_date: item.arrival_date ?? '',
    departure_timezone: item.departure_timezone ?? '',
    arrival_timezone: item.arrival_timezone ?? '',
    confirmation: recordedCode,
    driver: recordedDriver,
  });
  const [error, setError] = useState<string | null>(null);
  const [pending, setPending] = useState(false);
  const close = () => { if (!pending) onClose(); };
  const [timeError, setTimeError] = useState(false);
  const transit = isTransitType(type);
  const rental = type === 'car_rental';
  const transport = transit || rental;
  const endpoint = rental ? 'Pickup' : 'Departure';
  const activity = type === 'activity';
  const activeBookingState = bookingState;
  const booked = isBookedState(activeBookingState);
  const bookedState = (type === item.type || (transit && isTransitType(item.type))) && isBookedState(item.booking_state)
    ? item.booking_state : 'booked';
  const ticketed = isTicketedActivity({ type, booking_state: activeBookingState });
  const canRecordCost = bookingCostCategory({ type, booking_state: activeBookingState }) !== null;
  const fixed = fixedByChoice || booked;

  // A valid exact time dictates the part-of-day bucket (and chronological slot,
  // computed on save). The manual picker just previews that while a time is set.
  const timedValid = LOCAL_TIME_PATTERN.test(time.trim());
  const effectiveBucket = timedValid ? bucketForTime(time.trim()) : bucket;
  const changeType = (next: ItemType) => {
    if (next === type) return;
    if (!isTransitType(next) || !transit) setBookingState(next === item.type ? item.booking_state : 'n/a');
    setType(next);
  };

  const save = async () => {
    if (pending) return;
    setError(null);
    if (fixed && !validDate(reservationDate)) return setError(transport ? `Choose a ${endpoint.toLowerCase()} date.` : 'Choose a reservation date.');
    if (fixed && type === 'lodging') return setError("Remove fixed reservation before changing to a stay; use stay check-in/out dates.");
    if (!title.trim()) return;
    const displayTime = normalizeLocalTime(time);
    if (displayTime && !LOCAL_TIME_PATTERN.test(displayTime)) {
      setTimeError(true);
      return;
    }
    const startTime = displayTime === formatTime(item.start_time) ? item.start_time : displayTime;
    const startDate = fixed ? reservationDate : null;
    // Older fixed bookings can still have a day link. Detach when the fixed date changes.
    const currentDay = fixed ? item.day_id : dayId;
    const detachedFromDay = fixed && startDate !== item.reservation_date;
    const details = transport ? normalizeTransportDetails(detailsDraft) : undefined;
    const detailsChanges = details && changedTransportDetails(details, item);
    const detailsError = detailsChanges && transportDetailsError(detailsChanges, rental);
    if (detailsError) return setError(detailsError);
    if (details && detailsChanges && (type !== item.type || startTime !== item.start_time || startDate !== item.reservation_date
      || 'arrival_date' in detailsChanges || 'end_time' in detailsChanges
      || 'departure_timezone' in detailsChanges || 'arrival_timezone' in detailsChanges)) {
      const endTime = 'end_time' in detailsChanges ? details.end_time : item.end_time;
      const scheduleError = transportScheduleError({ ...details, end_time: endTime }, startDate, startTime, rental);
      if (scheduleError) return setError(scheduleError);
    }
    const cost = canRecordCost ? bookingCostChanges(amount, currency, item) : undefined;
    if (cost?.error) return setError(cost.error);
    const proof: BookingProofPatch = {};
    const code = (transport ? detailsDraft.confirmation : ticketCode).trim();
    if ((transport || ticketed) && code !== recordedCode.trim()) proof.confirmation = code || null;
    const driver = detailsDraft.driver.trim();
    if (rental && driver !== recordedDriver.trim()) proof.driver = driver || null;
    const venue = ticketVenue.trim() || null;
    setPending(true);
    try { await onSave({
      title: title.trim(),
      type,
      description: notes.trim() || null,
      time_bucket: startTime === item.start_time ? bucket : effectiveBucket,
      start_time: startTime,
      day_id: detachedFromDay ? null : currentDay,
      reservation_date: startDate,
      ...detailsChanges,
      ...(ticketed && venue !== item.location_text ? { location_text: venue } : {}),
      ...(activeBookingState !== item.booking_state ? { booking_state: activeBookingState } : {}),
      ...cost?.patch,
    }, Object.keys(proof).length ? proof : undefined);
    onClose();
    } catch { setError('Could not save. Your changes are still here; try again.'); }
    finally { setPending(false); }
  };

  return (
    <Modal visible transparent animationType="fade" onRequestClose={close}>
      <Pressable style={styles.backdrop} onPress={close}>
        <Pressable style={styles.sheet} onPress={() => {}}>
          <View style={styles.grab} />
          <ScrollView
            style={{ maxHeight: Dimensions.get('window').height * 0.8 }}
            contentContainerStyle={styles.scrollContent}
            keyboardShouldPersistTaps="handled"
            showsVerticalScrollIndicator={false}
          >
              <Text style={styles.heading}>Edit item</Text>

            <Text style={styles.label}>TITLE</Text>
            <TextInput
              style={styles.input}
              editable={!pending}
              value={title}
              onChangeText={setTitle}
              placeholder="What is it?"
              placeholderTextColor={palette.muted}
            />

            <Text style={styles.label}>TYPE</Text>
            <TypePicker value={type} onChange={changeType} />

            <Text style={styles.label}>TIME OF DAY</Text>
            <BucketPicker
              value={effectiveBucket}
              onChange={timedValid ? () => {} : setBucket}
            />
            {timedValid ? (
              <Text style={styles.hintText}>Set by the exact time below</Text>
            ) : null}

            <Text style={styles.label}>{transport ? `${endpoint.toUpperCase()} LOCAL TIME (OPTIONAL)` : 'EXACT TIME (OPTIONAL)'}</Text>
            <TextInput
              accessibilityLabel={transport ? `${endpoint} local time` : undefined}
              style={[styles.input, styles.timeInput, timeError && styles.inputError]}
              editable={!pending}
              value={time}
              onChangeText={(v) => {
                setTime(v);
                setTimeError(false);
              }}
              placeholder="09:30"
              placeholderTextColor={palette.muted}
              inputMode={transport ? 'text' : 'numeric'}
            />
            {timeError ? <Text style={styles.errorText}>Use 24-hour HH:MM (e.g. 14:05)</Text> : null}

            {transit && (
              <Pressable accessibilityRole="checkbox" accessibilityLabel="Marked booked" aria-checked={booked} disabled={pending} onPress={() => setBookingState(booked ? 'needed' : bookedState)} style={styles.dayChip}>
                <Text style={styles.hintText}>{booked ? '✓ ' : ''}Marked booked</Text>
              </Pressable>
            )}
            {activity && (
              <TicketFields state={activeBookingState} venue={ticketVenue} confirmation={ticketCode} pending={pending}
                onStateChange={(state) => setBookingState(state === 'booked' ? bookedState : state)}
                onVenueChange={setTicketVenue} onConfirmationChange={setTicketCode} />
            )}
            {rental && <>
              <Text style={styles.label}>RENTAL STATUS</Text>
              <BookingStatusPicker label="Rental status" choices={rentalChoices} pending={pending}
                selected={booked ? 'booked' : activeBookingState === 'skipped' ? 'skipped' : 'optional'}
                onChange={(state) => setBookingState(state === 'booked' ? bookedState : state)} />
            </>}
            {type !== 'lodging' && <>
              <Pressable accessibilityRole="checkbox" accessibilityLabel="Fixed reservation" aria-checked={fixed} disabled={pending || booked} onPress={() => setFixedByChoice(!fixedByChoice)} style={styles.dayChip}>
                <Text style={styles.hintText}>{fixed ? '✓ ' : ''}Fixed reservation</Text>
              </Pressable>
              <Text style={styles.hintText}>Keep its calendar date and local time when the trip changes. Edit these details only after checking your reservation.</Text>
              {(fixed || transport) && <>
                {transport && <Text style={styles.label}>{endpoint.toUpperCase()} DATE</Text>}
                <DateRangeField
                  accessibilityLabel={transport ? `${endpoint} date` : 'Reservation date'}
                  placeholder={transport ? `Add ${endpoint.toLowerCase()} date` : undefined}
                  disabled={pending}
                  singleDate
                  start={fixed ? reservationDate || null : null}
                  end={fixed ? reservationDate || null : null}
                  referenceDate={validDate(reservationDate) ? reservationDate : null}
                  onChange={(date) => {
                    setReservationDate(date ?? '');
                    if (transport) setFixedByChoice(!!date);
                  }}
                />
              </>}
            </>}
            {!fixed && <>
            <Text style={styles.label}>DAY</Text>
            <View style={styles.dayRow}>
              <Pressable
                onPress={() => setDayId(null)}
                style={[styles.dayChip, dayId === null && styles.dayChipActive]}
                hitSlop={4}
              >
                <Text style={[styles.dayChipText, dayId === null && styles.dayChipTextActive]}>
                  Ideas
                </Text>
              </Pressable>
              {days.map((d) => {
                const active = d.id === dayId;
                return (
                  <Pressable
                    key={d.id}
                    onPress={() => setDayId(d.id)}
                    style={[styles.dayChip, active && styles.dayChipActive]}
                    hitSlop={4}
                  >
                    <Text style={[styles.dayChipText, active && styles.dayChipTextActive]}>
                      Day {d.day_number}
                    </Text>
                  </Pressable>
                );
              })}
            </View>

            </>}
            {transport && (
              <TransportDetailsFields
                draft={detailsDraft}
                startDate={validDate(reservationDate) ? reservationDate : null}
                pending={pending}
                rental={rental}
                onChange={(field, value) => setDetailsDraft((draft) => ({ ...draft, [field]: value }))}
              />
            )}
            {canRecordCost && (
              <BookingCostFields amount={amount} currency={currency} pending={pending} onAmountChange={setAmount} onCurrencyChange={setCurrency} />
            )}
            <Text style={styles.label}>NOTES</Text>
            <TextInput
              style={[styles.input, styles.notes]}
              editable={!pending}
              value={notes}
              onChangeText={setNotes}
              placeholder="Anything to remember…"
              placeholderTextColor={palette.muted}
              multiline
            />

              {error && <Text accessibilityRole="alert" style={styles.errorText}>{error}</Text>}
              <View style={styles.actions}>
                <Pressable disabled={pending} onPress={() => item && onDelete(item)} hitSlop={8}>
                  <Text style={styles.delete}>Delete</Text>
                </Pressable>
                <View style={styles.rightActions}>
                  <Pressable onPress={close} hitSlop={8}>
                    <Text style={styles.cancel}>Cancel</Text>
                  </Pressable>
                  <Pressable disabled={pending} onPress={save} style={styles.saveBtn} hitSlop={8}>
                    <Text style={styles.saveText}>{pending ? 'Saving…' : 'Save'}</Text>
                  </Pressable>
                </View>
              </View>
          </ScrollView>
        </Pressable>
      </Pressable>
    </Modal>
  );
}

const styles = StyleSheet.create({
  backdrop: {
    flex: 1,
    backgroundColor: 'rgba(12,17,32,0.45)',
    justifyContent: 'flex-end',
    zIndex: 100, // keep the sheet above the page's scroll content on web
  },
  sheet: {
    backgroundColor: palette.cloud,
    borderTopLeftRadius: 24,
    borderTopRightRadius: 24,
    paddingTop: spacing.md,
  },
  scrollContent: {
    paddingHorizontal: spacing.xl,
    paddingBottom: spacing.xl + spacing.lg,
    gap: spacing.sm,
  },
  grab: {
    width: 40,
    height: 4,
    borderRadius: 4,
    backgroundColor: palette.line,
    alignSelf: 'center',
    marginBottom: spacing.sm,
  },
  heading: { fontFamily: fonts.display, fontSize: 19, fontWeight: '600', color: palette.ink },
  label: {
    fontFamily: fonts.mono,
    fontSize: 10,
    letterSpacing: 1.2,
    color: palette.muted,
    marginTop: spacing.sm,
  },
  input: {
    backgroundColor: palette.card,
    borderWidth: 1,
    borderColor: palette.line,
    borderRadius: radii.card,
    paddingHorizontal: spacing.lg,
    paddingVertical: 12,
    fontSize: 15,
    color: palette.ink,
  },
  notes: { minHeight: 64, textAlignVertical: 'top' },
  timeInput: { alignSelf: 'flex-start', minWidth: 110 },
  inputError: { borderColor: palette.now },
  errorText: { fontSize: 12, color: palette.now },
  hintText: { fontSize: 12, color: palette.muted },
  dayRow: { flexDirection: 'row', flexWrap: 'wrap', gap: 6 },
  dayChip: {
    borderWidth: 1,
    borderColor: palette.line,
    borderRadius: radii.pill,
    paddingHorizontal: 12,
    paddingVertical: 6,
    backgroundColor: palette.card,
  },
  dayChipActive: { borderColor: palette.ink, backgroundColor: palette.ink },
  dayChipText: { fontFamily: fonts.mono, fontSize: 12, color: palette.muted },
  dayChipTextActive: { color: '#fff', fontWeight: '700' },
  actions: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    marginTop: spacing.lg,
  },
  delete: { fontSize: 14, fontWeight: '600', color: palette.now },
  rightActions: { flexDirection: 'row', alignItems: 'center', gap: spacing.lg },
  cancel: { fontSize: 14, color: palette.muted },
  saveBtn: {
    backgroundColor: palette.ink,
    borderRadius: radii.pill,
    paddingHorizontal: spacing.lg,
    paddingVertical: 9,
  },
  saveText: { fontSize: 14, fontWeight: '700', color: '#fff' },
});
