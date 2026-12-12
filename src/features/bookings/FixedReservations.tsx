import { Pressable, Text, View } from 'react-native';
import type { Item } from '@/services/items';
import type { TripDay } from '@/services/days';
import { fonts, palette, spacing } from '@/theme/tokens';
import { bookingDetailsActionLabel } from './booking-details';
import { isFixedReservation } from './fixed-reservation';

type ReservationRow = {
  item: Item;
  endpoint: 'pickup' | 'drop-off' | null;
  date: string | null;
  time: string | null;
  location?: string | null;
};

function reservationRows(item: Item): ReservationRow[] {
  const rental = item.type === 'car_rental';
  if (rental && item.booking_state === 'skipped') return [];
  const rows: ReservationRow[] = [];
  if (isFixedReservation(item)) {
    rows.push({ item, endpoint: rental ? 'pickup' : null, date: item.reservation_date, time: item.start_time,
      location: rental ? item.location_text : null });
  }
  if (rental && item.arrival_date) {
    rows.push({ item, endpoint: 'drop-off', date: item.arrival_date, time: item.end_time, location: item.end_location_text });
  }
  return rows;
}

/** Missing/out-of-range dates remain discoverable above the days. */
export function FixedReservations({ items, days, date, onOpen }: { items: Item[]; days: TripDay[]; date?: string | null; onOpen: (item: Item) => void }) {
  const visible = items.flatMap(reservationRows).filter((row) => date === undefined
    ? !row.date || !days.some((day) => day.date === row.date)
    : !!date && row.date === date);
  if (!visible.length) return null;
  return <View style={{ gap: spacing.sm }}>{visible.map(({ item, endpoint, date: reservationDate, time, location }) => <Pressable key={`${item.id}:${endpoint}`} accessibilityRole="button" accessibilityLabel={endpoint ? `View rental ${endpoint} for ${item.title}` : bookingDetailsActionLabel(item) ?? `Edit fixed reservation ${item.title}`} onPress={() => onOpen(item)} style={{ padding: spacing.md, backgroundColor: palette.card, borderWidth: 1, borderColor: palette.line, borderRadius: 12 }}>
    <Text style={{ fontSize: 11, color: palette.muted }}>{endpoint ? `CAR RENTAL · ${endpoint.toUpperCase()}` : 'FIXED RESERVATION'}</Text>
    <Text style={{ fontFamily: fonts.display, fontSize: 18, color: palette.ink }}>{item.title}</Text>
    <Text style={{ fontFamily: fonts.mono, fontSize: 12, color: palette.ink }}>{reservationDate ?? 'Date not recorded'}{time ? ` · ${time.slice(0, 5)} local time` : ' · Time not recorded'}</Text>
    {location && <Text style={{ color: palette.muted, fontSize: 13 }}>{location}</Text>}
    {date === undefined && <Text style={{ color: '#925914', fontSize: 13 }}>{reservationDate ? 'Outside scheduled trip dates. Your reservation has not moved.' : 'Record the reservation date to place it in the itinerary.'}</Text>}
  </Pressable>)}</View>;
}
