import * as Clipboard from 'expo-clipboard';
import { useState } from 'react';
import { ActivityIndicator, Pressable, ScrollView, StyleSheet, Text, View } from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';

import { formatTime } from '@/features/itinerary/item-display';
import type { BookingState, Item } from '@/services/items';
import { fonts, palette, radii, spacing } from '@/theme/tokens';
import { recordedBookingCost } from './booking-costs';
import { bookingDetailsKind } from './booking-details';
import { isBookedState } from './booking-status';
import { stayStatus } from './stay-coverage';

const bookingLabels: Record<BookingState, string> = {
  'n/a': 'Booking not recorded',
  needed: 'Needs booking',
  optional: 'Optional',
  skipped: 'Skipped',
  booked: 'Marked booked',
  confirmed: 'Marked booked',
};

type Props = {
  booking: Item | undefined;
  plannedDate: string | null;
  loading: boolean;
  failed: boolean;
  onRetry: () => void;
  onBack: () => void;
  onEdit: (booking: Item) => void;
};

export function BookingDetails({ booking, plannedDate, loading, failed, onRetry, onBack, onEdit }: Props) {
  const kind = booking && bookingDetailsKind(booking);
  return (
    <SafeAreaView style={styles.screen}>
      <View style={styles.nav}>
        <Pressable accessibilityRole="button" accessibilityLabel="Back to trip" onPress={onBack} style={styles.action}>
          <Text style={styles.actionText}>‹ Back to trip</Text>
        </Pressable>
      </View>
      <ScrollView contentContainerStyle={styles.body}>
        {loading ? <ActivityIndicator accessibilityLabel="Loading booking details" color={palette.ink} />
          : failed ? <Pressable accessibilityRole="button" onPress={onRetry} style={styles.action}>
            <Text style={styles.actionText}>Could not load booking details. Try again</Text>
          </Pressable>
          : booking && kind ? <BookingDetailsContent item={booking} kind={kind} plannedDate={plannedDate} onEdit={onEdit} />
          : <Text accessibilityRole="header" style={styles.title}>Booking not found</Text>}
      </ScrollView>
    </SafeAreaView>
  );
}

function BookingDetailsContent({ item, kind, plannedDate, onEdit }: {
  item: Item;
  kind: NonNullable<ReturnType<typeof bookingDetailsKind>>;
  plannedDate: string | null;
  onEdit: (item: Item) => void;
}) {
  const ticket = kind === 'ticket';
  const rental = kind === 'rental';
  const stay = kind === 'stay';
  const kindLabel = rental ? 'car rental' : kind;
  const dateFromPlan = ticket && !item.reservation_date && !!plannedDate;
  const code = typeof item.booking?.confirmation === 'string' ? item.booking.confirmation.trim() : '';
  const driver = typeof item.booking?.driver === 'string' ? item.booking.driver.trim() : '';
  const provider = typeof item.booking?.provider === 'string' ? item.booking.provider.trim() : '';
  const cost = stay || ticket ? recordedBookingCost(item) : null;
  const status = rental && item.booking_state !== 'skipped' && !isBookedState(item.booking_state) ? 'optional' : item.booking_state;
  let endpoints: { label: string; date: string | null; time?: string | null; zone?: string | null; place?: string | null }[];
  if (stay) {
    endpoints = [
      { label: 'Check-in', date: item.stay_check_in },
      { label: 'Check-out', date: item.stay_check_out },
    ];
  } else if (ticket) {
    endpoints = [{ label: 'Activity', date: item.reservation_date ?? plannedDate, time: item.start_time, place: item.location_text }];
  } else {
    endpoints = [
      { label: rental ? 'Pickup' : 'Departure', date: item.reservation_date, time: item.start_time, zone: item.departure_timezone, place: item.location_text },
      { label: rental ? 'Drop-off' : 'Arrival', date: item.arrival_date, time: item.end_time, zone: item.arrival_timezone, place: item.end_location_text },
    ];
  }
  return <View testID="booking-details" style={styles.sections}>
    <View style={styles.intro}>
      <Text style={styles.eyebrow}>{ticket ? 'Activity ticket' : `${kindLabel} booking`}</Text>
      <Text accessibilityRole="header" style={styles.title}>{item.title}</Text>
    </View>
    <View style={styles.card}>
      <Text accessibilityRole="header" style={styles.eyebrow}>When</Text>
      <View style={styles.columns}>
        {endpoints.map(({ label, date, time, zone }) => <View key={label} style={styles.endpoint}>
          {!ticket && <Text style={styles.label}>{label}</Text>}
          {dateFromPlan && <Text style={styles.label}>Planned date</Text>}
          <Text style={styles.fact}>{date || 'Date not recorded'}</Text>
          {!stay && <Text style={styles.fact}>{time ? `${formatTime(time)} local time` : 'Time not recorded'}</Text>}
          {!stay && !ticket && <Text style={styles.secondary}>{zone?.trim() || 'Time zone not recorded'}</Text>}
        </View>)}
      </View>
    </View>
    <View style={styles.card}>
      <Text accessibilityRole="header" style={styles.eyebrow}>Where</Text>
      {stay ? <Text selectable style={styles.secondary}>{item.location_text?.trim() || 'No address recorded'}</Text> : <View style={styles.columns}>
        {endpoints.map(({ label, place }) => <View key={label} style={styles.endpoint}>
          {!ticket && <Text style={styles.label}>{label}</Text>}
          <Text style={styles.secondary}>{place?.trim() || (ticket ? 'Venue not recorded' : 'Location not recorded')}</Text>
        </View>)}
      </View>}
    </View>
    <View style={styles.card}>
      <Text accessibilityRole="header" style={styles.eyebrow}>Proof</Text>
      <Text style={styles.label}>{stay ? stayStatus(item) : ticket && status === 'needed' ? 'Needs ticket' : bookingLabels[status]}</Text>
      {rental && <Text style={styles.secondary}>{driver ? `Driver · ${driver}` : 'Driver not recorded'}</Text>}
      {stay && <Text selectable style={styles.secondary}>{provider || 'No provider recorded'}</Text>}
      {code ? <ConfirmationCode key={code} code={code} /> : <Text style={styles.secondary}>No confirmation code recorded</Text>}
      {cost && <Text selectable style={styles.fact}>Booking cost · {cost}</Text>}
    </View>
    {stay && !!item.description?.trim() && <View style={styles.card}>
      <Text accessibilityRole="header" style={styles.eyebrow}>Notes</Text>
      <Text selectable style={styles.secondary}>{item.description}</Text>
    </View>}
    <Pressable accessibilityRole="button" onPress={() => onEdit(item)} style={[styles.action, styles.primary]}>
      <Text style={styles.primaryText}>Edit {kindLabel}</Text>
    </Pressable>
  </View>;
}

function ConfirmationCode({ code }: { code: string }) {
  const [feedback, setFeedback] = useState('');
  const copy = async () => {
    try {
      if (await Clipboard.setStringAsync(code)) {
        setFeedback('Code copied');
        return;
      }
    } catch {
      // Selecting the displayed code still works when clipboard access is unavailable.
    }
    setFeedback('Could not copy. Select the code to copy it.');
  };
  return <>
    <Text style={styles.secondary}>Confirmation code</Text>
    <Text selectable style={styles.code}>{code}</Text>
    <Pressable accessibilityRole="button" onPress={copy} style={styles.action}>
      <Text style={styles.actionText}>Copy code</Text>
    </Pressable>
    {!!feedback && <Text role="status" accessibilityLiveRegion="polite" style={styles.secondary}>{feedback}</Text>}
  </>;
}

const styles = StyleSheet.create({
  screen: { flex: 1, backgroundColor: palette.cloud },
  nav: { width: '100%', maxWidth: 680, alignSelf: 'center', paddingHorizontal: spacing.lg },
  body: { width: '100%', maxWidth: 680, alignSelf: 'center', padding: spacing.lg },
  sections: { gap: spacing.lg },
  intro: { gap: spacing.xs, marginBottom: spacing.sm },
  title: { color: palette.ink, fontFamily: fonts.display, fontSize: 32 },
  eyebrow: { color: palette.muted, fontFamily: fonts.mono, fontSize: 12, letterSpacing: 1, textTransform: 'uppercase' },
  card: { gap: spacing.sm, backgroundColor: palette.card, padding: spacing.lg, borderWidth: 1, borderColor: palette.line, borderRadius: radii.card },
  columns: { flexDirection: 'row', flexWrap: 'wrap', gap: spacing.lg },
  endpoint: { flex: 1, minWidth: 128, gap: spacing.xs },
  label: { color: palette.ink, fontSize: 15, fontWeight: '600' },
  fact: { color: palette.ink, fontSize: 14, fontFamily: fonts.mono },
  secondary: { color: palette.muted, fontSize: 14, lineHeight: 20 },
  code: { color: palette.ink, fontFamily: fonts.mono, fontSize: 21 },
  action: { minHeight: 44, alignSelf: 'flex-start', justifyContent: 'center' },
  actionText: { color: palette.ink, fontSize: 15, fontWeight: '600' },
  primary: { backgroundColor: palette.ink, paddingHorizontal: spacing.lg, borderRadius: radii.pill },
  primaryText: { color: palette.card, fontSize: 15, fontWeight: '600' },
});
