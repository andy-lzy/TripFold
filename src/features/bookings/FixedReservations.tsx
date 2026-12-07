import { Pressable, Text, View } from 'react-native';
import type { Item } from '@/services/items';
import type { TripDay } from '@/services/days';
import { fonts, palette, spacing } from '@/theme/tokens';
import { isFixedReservation } from './fixed-reservation';

/** Missing/out-of-range dates remain discoverable above the days. */
export function FixedReservations({ items, days, date, onOpen }: { items: Item[]; days: TripDay[]; date?: string | null; onOpen: (item: Item) => void }) {
  const visible = items.filter(it => isFixedReservation(it) && (date === undefined
    ? !it.reservation_date || !days.some(d => d.date === it.reservation_date)
    : !!date && it.reservation_date === date));
  if (!visible.length) return null;
  return <View style={{ gap: spacing.sm }}>{visible.map(item => <Pressable key={item.id} accessibilityRole="button" accessibilityLabel={`Edit fixed reservation ${item.title}`} onPress={() => onOpen(item)} style={{ padding: spacing.md, backgroundColor: palette.card, borderWidth: 1, borderColor: palette.line, borderRadius: 12 }}>
    <Text style={{ fontSize: 11, color: palette.muted }}>FIXED RESERVATION</Text>
    <Text style={{ fontFamily: fonts.display, fontSize: 18, color: palette.ink }}>{item.title}</Text>
    <Text style={{ fontFamily: fonts.mono, fontSize: 12, color: palette.ink }}>{item.reservation_date ?? 'Date not recorded'}{item.start_time ? ` · ${item.start_time.slice(0, 5)} local time` : ' · Time not recorded'}</Text>
    {date === undefined && <Text style={{ color: '#925914', fontSize: 13 }}>{item.reservation_date ? 'Outside scheduled trip dates. Your reservation has not moved.' : 'Record the reservation date to place it in the itinerary.'}</Text>}
  </Pressable>)}</View>;
}
