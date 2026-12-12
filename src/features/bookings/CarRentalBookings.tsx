import { useState } from 'react';
import { Pressable, StyleSheet, Text, View } from 'react-native';

import { bookingDetailsActionLabel } from '@/features/bookings/booking-details';
import { isBookedState } from '@/features/bookings/booking-status';
import { formatTime } from '@/features/itinerary/item-display';
import { formatDayDate } from '@/features/trips/trip-display';
import type { Item } from '@/services/items';
import { fonts, palette, radii, spacing } from '@/theme/tokens';

export function CarRentalBookings({ items, onOpen }: { items: Item[]; onOpen: (item: Item) => void }) {
  const [showSkipped, setShowSkipped] = useState(false);
  const rentals = items.filter((item) => item.type === 'car_rental');
  if (!rentals.length) return null;

  const visible = showSkipped ? rentals : rentals.filter((item) => item.booking_state !== 'skipped');
  const hasSkipped = rentals.some((item) => item.booking_state === 'skipped');

  return (
    <View style={styles.section}>
      <Text accessibilityRole="header" style={styles.heading}>Car rentals</Text>
      {visible.map((item) => {
        const booked = isBookedState(item.booking_state);
        const status = booked ? 'Booked' : item.booking_state === 'skipped' ? 'Skipped' : 'Optional';
        const pickup = [formatDayDate(item.reservation_date), formatTime(item.start_time), item.location_text].filter(Boolean).join(' · ');
        const dropoff = [formatDayDate(item.arrival_date), formatTime(item.end_time), item.end_location_text].filter(Boolean).join(' · ');
        return (
          <Pressable key={item.id} accessibilityRole="button" accessibilityLabel={bookingDetailsActionLabel(item)}
            onPress={() => onOpen(item)} style={styles.card}>
            <Text style={styles.title}>{item.title}</Text>
            <Text style={[styles.status, booked && styles.bookedStatus]}>{status}</Text>
            {!!pickup && <Text style={styles.detail}>Pickup · {pickup}</Text>}
            {!!dropoff && <Text style={styles.detail}>Drop-off · {dropoff}</Text>}
          </Pressable>
        );
      })}
      {hasSkipped && (
        <Pressable accessibilityRole="button" aria-expanded={showSkipped} style={styles.toggle} onPress={() => setShowSkipped(!showSkipped)}>
          <Text style={styles.toggleText}>{showSkipped ? 'Hide skipped rentals' : 'Show skipped rentals'}</Text>
        </Pressable>
      )}
    </View>
  );
}

const styles = StyleSheet.create({
  section: { gap: spacing.sm },
  heading: { color: palette.ink, fontFamily: fonts.display, fontSize: 23 },
  card: {
    minHeight: 44, gap: spacing.xs, backgroundColor: palette.card, borderColor: palette.line,
    borderWidth: 1, borderRadius: radii.card, padding: spacing.md,
  },
  title: { color: palette.ink, fontSize: 15, fontWeight: '600' },
  detail: { color: palette.muted, fontSize: 13 },
  status: { color: palette.muted, fontSize: 13, fontWeight: '600' },
  bookedStatus: { color: '#087364' },
  toggle: { minHeight: 44, alignSelf: 'flex-start', justifyContent: 'center' },
  toggleText: { color: palette.ink, fontSize: 14, fontWeight: '600' },
});
