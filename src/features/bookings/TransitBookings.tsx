import { useState } from 'react';
import { Pressable, StyleSheet, Text, View } from 'react-native';

import { isBookedState } from '@/features/bookings/booking-status';
import { isTransitType, transitNeeds } from '@/features/bookings/transit-coverage';
import { formatDayDate } from '@/features/trips/trip-display';
import type { Item } from '@/services/items';
import type { TransitLeg, Trip } from '@/services/trips';
import { fonts, palette, radii, spacing } from '@/theme/tokens';

type Props = {
  trip: Trip;
  items: Item[];
  onChange: (leg: TransitLeg, notNeeded: boolean) => void;
  onLink: (item: Item, leg: TransitLeg | null) => Promise<void>;
  onOpen: (item: Item) => void;
  onOpenItinerary: () => void;
  saving: boolean;
  failed: boolean;
};

const legLabels = { outbound: 'Outbound', return: 'Return' };
const dateLabels = { outbound: 'Trip starts', return: 'Trip ends' };
const statusLabels = { booked: 'Booked', review: 'Needs review', 'not-needed': 'No booking needed' };

export function TransitBookings({ trip, items, onChange, onLink, onOpen, onOpenItinerary, saving, failed }: Props) {
  const [choosingLeg, setChoosingLeg] = useState<TransitLeg | null>(null);
  const needs = transitNeeds(trip, items);
  const unlinked = items.filter((item) => isTransitType(item.type) && item.transit_leg === null);
  if (!needs.length) return null;

  const changeLink = async (item: Item, leg: TransitLeg | null) => {
    try {
      await onLink(item, leg);
      setChoosingLeg(null);
    } catch {
      // The mutation reports the error and refreshes the available items.
    }
  };

  return (
    <View style={styles.section}>
      <Text accessibilityRole="header" style={styles.heading}>Transit</Text>
      {needs.map(({ leg, tripDate, items: linked, status }) => (
        <View key={leg} testID={`transit-${leg}`} style={[styles.row, status === 'review' && styles.reviewRow]}>
          <View style={styles.summary}>
            <View style={styles.details}>
              <Text style={styles.title}>{legLabels[leg]}</Text>
              <Text style={styles.date}>{dateLabels[leg]} · {formatDayDate(tripDate)}</Text>
              <Text style={[styles.status, status === 'review' && styles.reviewStatus, status === 'booked' && styles.bookedStatus]}>
                {statusLabels[status]}
              </Text>
            </View>
            {!linked.length && (
              <Pressable
                accessibilityRole="button"
                accessibilityLabel={status === 'not-needed' ? `Restore ${leg} booking` : `No booking needed for ${leg}`}
                disabled={saving}
                onPress={() => { setChoosingLeg(null); onChange(leg, status !== 'not-needed'); }}
                style={[styles.action, saving && styles.saving]}
              >
                <Text style={styles.actionText}>{status === 'not-needed' ? 'Restore' : 'Not needed'}</Text>
              </Pressable>
            )}
          </View>
          {linked.map((item) => (
            <View key={item.id} style={styles.linked}>
              <Pressable accessibilityRole="button" accessibilityLabel={`View ${item.type} ${item.title}`} onPress={() => onOpen(item)} style={styles.item}>
                <Text style={styles.actionText}>{item.title}</Text>
                {item.location_text && <Text style={styles.status}>From {item.location_text}</Text>}
                {item.end_location_text && <Text style={styles.status}>To {item.end_location_text}</Text>}
                <Text style={styles.status}>
                  {isBookedState(item.booking_state) ? 'Marked booked' : item.booking_state === 'optional' ? 'Optional' : item.booking_state === 'skipped' ? 'Skipped' : 'Booking not recorded'}
                  {item.reservation_date ? ` · ${formatDayDate(item.reservation_date)}` : ''}
                </Text>
              </Pressable>
              <Pressable accessibilityRole="button" accessibilityLabel={`Unlink ${item.title}`} disabled={saving} onPress={() => void changeLink(item, null)} style={styles.action}>
                <Text style={styles.actionText}>Unlink</Text>
              </Pressable>
            </View>
          ))}
          {status !== 'not-needed' && unlinked.length > 0 && (
            <>
              <Pressable
                accessibilityRole="button"
                accessibilityLabel={choosingLeg === leg ? `Cancel linking ${leg}` : `Link existing transport to ${leg}`}
                aria-expanded={choosingLeg === leg}
                disabled={saving}
                onPress={() => setChoosingLeg(choosingLeg === leg ? null : leg)}
                style={styles.linkAction}
              >
                <Text style={styles.actionText}>{choosingLeg === leg ? 'Cancel' : 'Link existing transport'}</Text>
              </Pressable>
              {choosingLeg === leg && unlinked.map((item) => (
                <Pressable key={item.id} accessibilityRole="button" accessibilityLabel={`Link ${item.title} to ${leg}`} disabled={saving} onPress={() => void changeLink(item, leg)} style={styles.choice}>
                  <Text style={styles.actionText}>{item.title}</Text>
                  <Text style={styles.status}>{item.type === 'flight' ? 'Flight' : 'Transport'}</Text>
                </Pressable>
              ))}
            </>
          )}
        </View>
      ))}
      {!unlinked.length && needs.some(({ status }) => status === 'review') && (
        <Pressable accessibilityRole="button" onPress={onOpenItinerary} style={styles.linkAction}>
          <Text style={styles.actionText}>Add transport in Itinerary</Text>
        </Pressable>
      )}
      {failed && <Text accessibilityRole="alert" style={styles.error}>Could not update transit. Try again.</Text>}
    </View>
  );
}

const styles = StyleSheet.create({
  section: { gap: spacing.sm },
  heading: { color: palette.ink, fontFamily: fonts.display, fontSize: 23 },
  row: {
    gap: spacing.sm,
    backgroundColor: palette.card, borderColor: palette.line, borderWidth: 1,
    borderRadius: radii.card, padding: spacing.md,
  },
  reviewRow: { borderColor: palette.action, borderStyle: 'dashed' },
  summary: { alignItems: 'center', flexDirection: 'row', flexWrap: 'wrap', gap: spacing.sm },
  details: { flex: 1, minWidth: 132, gap: spacing.xs },
  title: { color: palette.ink, fontSize: 15, fontWeight: '600' },
  date: { color: palette.muted, fontFamily: fonts.mono, fontSize: 11 },
  status: { color: palette.muted, fontSize: 13 },
  reviewStatus: { color: '#925914' },
  bookedStatus: { color: '#087364' },
  linked: { alignItems: 'center', flexDirection: 'row', gap: spacing.sm, borderTopColor: palette.line, borderTopWidth: 1 },
  item: { flex: 1, minHeight: 44, justifyContent: 'center', paddingVertical: spacing.sm, gap: spacing.xs },
  action: { justifyContent: 'center', minHeight: 44, paddingHorizontal: spacing.sm },
  linkAction: { alignSelf: 'flex-start', justifyContent: 'center', minHeight: 44 },
  choice: { minHeight: 44, justifyContent: 'center', backgroundColor: palette.cloud, borderRadius: radii.row, padding: spacing.sm },
  actionText: { color: palette.ink, fontSize: 14, fontWeight: '600' },
  saving: { opacity: 0.5 },
  error: { color: '#925914', fontSize: 13 },
});
