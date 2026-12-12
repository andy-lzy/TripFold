import { Pressable, StyleSheet, Text, View } from 'react-native';

import { bookingDetailsActionLabel } from '@/features/bookings/booking-details';
import { isBookedState } from '@/features/bookings/booking-status';
import { ticketCoverage } from '@/features/bookings/ticket-coverage';
import { formatTime } from '@/features/itinerary/item-display';
import { formatDayDate } from '@/features/trips/trip-display';
import type { Item } from '@/services/items';
import { fonts, palette, radii, spacing } from '@/theme/tokens';

export function TicketBookings({ items, onOpen }: { items: Item[]; onOpen: (item: Item) => void }) {
  const { needed, booked } = ticketCoverage(items);
  const total = needed.length + booked.length;
  if (!total) return null;

  return (
    <View style={styles.section}>
      <Text accessibilityRole="header" style={styles.heading}>Tickets</Text>
      <Text style={styles.count}>{booked.length} of {total} {total === 1 ? 'activity' : 'activities'} booked</Text>
      {[...needed, ...booked].map((item) => {
        const recorded = isBookedState(item.booking_state);
        const schedule = [formatDayDate(item.reservation_date), formatTime(item.start_time)].filter(Boolean).join(' · ');
        return (
          <Pressable key={item.id} accessibilityRole="button" accessibilityLabel={bookingDetailsActionLabel(item)}
            onPress={() => onOpen(item)} style={[styles.card, !recorded && styles.needed]}>
            <Text style={styles.title}>{item.title}</Text>
            {item.location_text && <Text style={styles.detail}>{item.location_text}</Text>}
            {!!schedule && <Text style={styles.date}>{schedule}</Text>}
            <Text style={[styles.status, recorded ? styles.bookedStatus : styles.neededStatus]}>{recorded ? 'Booked' : 'Needs ticket'}</Text>
          </Pressable>
        );
      })}
    </View>
  );
}

const styles = StyleSheet.create({
  section: { gap: spacing.sm },
  heading: { color: palette.ink, fontFamily: fonts.display, fontSize: 23 },
  count: { color: palette.ink, fontFamily: fonts.mono, fontSize: 14 },
  card: {
    minHeight: 44, gap: spacing.xs, backgroundColor: palette.card, borderColor: palette.line,
    borderWidth: 1, borderRadius: radii.card, padding: spacing.md,
  },
  needed: { borderColor: palette.action, borderStyle: 'dashed' },
  title: { color: palette.ink, fontSize: 15, fontWeight: '600' },
  detail: { color: palette.muted, fontSize: 13 },
  date: { color: palette.muted, fontFamily: fonts.mono, fontSize: 11 },
  status: { fontSize: 13, fontWeight: '600' },
  bookedStatus: { color: '#087364' },
  neededStatus: { color: '#925914' },
});
