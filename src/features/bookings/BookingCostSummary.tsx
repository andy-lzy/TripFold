import { StyleSheet, Text, View } from 'react-native';

import { bookingCostCategories, bookingCostTotals, formatBookingCost } from '@/features/bookings/booking-costs';
import type { Item } from '@/services/items';
import { fonts, palette, radii, spacing } from '@/theme/tokens';

export function BookingCostSummary({ items }: { items: Item[] }) {
  const totals = bookingCostTotals(items);
  if (!totals.length) return null;

  return (
    <View style={styles.section}>
      <Text accessibilityRole="header" style={styles.heading}>Booking costs</Text>
      {totals.map(({ currency, total, digits, categories }) => (
        <View key={currency} testID={`booking-costs-${currency}`} style={styles.card}>
          <Text style={styles.total}>{`${currency} ${formatBookingCost(total, digits)}`}</Text>
          {bookingCostCategories.map((category) => {
            const units = categories.get(category);
            return units === undefined ? null : (
              <View key={category} style={styles.row}>
                <Text style={styles.category}>{category}</Text>
                <Text style={styles.amount}>{formatBookingCost(units, digits)}</Text>
              </View>
            );
          })}
        </View>
      ))}
    </View>
  );
}

const styles = StyleSheet.create({
  section: { gap: spacing.sm },
  heading: { color: palette.ink, fontFamily: fonts.display, fontSize: 23 },
  card: {
    gap: spacing.sm, backgroundColor: palette.card, borderColor: palette.line,
    borderRadius: radii.card, borderWidth: 1, padding: spacing.md,
  },
  total: { color: palette.ink, fontFamily: fonts.mono, fontSize: 18 },
  row: { flexDirection: 'row', justifyContent: 'space-between', alignItems: 'baseline', gap: spacing.sm },
  category: { color: palette.muted, fontSize: 13 },
  amount: { color: palette.ink, fontFamily: fonts.mono, fontSize: 13 },
});
