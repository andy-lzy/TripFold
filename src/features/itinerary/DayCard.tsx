import { StyleSheet, Text, View } from 'react-native';

import type { TripDay } from '@/services/days';
import { formatDayDate } from '@/features/trips/trip-display';
import { fonts, palette, radii, spacing } from '@/theme/tokens';

type Props = { day: TripDay };

/**
 * A single day in the itinerary overview. Step 1: header only.
 * Items render inside here from step 2 onward.
 */
export function DayCard({ day }: Props) {
  const dateLabel = formatDayDate(day.date);
  return (
    <View style={styles.card}>
      <View style={styles.header}>
        <Text style={styles.dayNo}>DAY {day.day_number}</Text>
        {dateLabel ? <Text style={styles.date}>{dateLabel}</Text> : null}
      </View>
      {day.title ? <Text style={styles.title}>{day.title}</Text> : null}
      <Text style={styles.empty}>Nothing planned yet</Text>
    </View>
  );
}

const styles = StyleSheet.create({
  card: {
    backgroundColor: palette.card,
    borderWidth: 1,
    borderColor: palette.line,
    borderRadius: radii.card,
    padding: spacing.md,
    gap: spacing.xs,
  },
  header: { flexDirection: 'row', alignItems: 'baseline', gap: spacing.sm },
  dayNo: {
    fontFamily: fonts.mono,
    fontSize: 11,
    letterSpacing: 1,
    fontWeight: '700',
    color: palette.ink,
  },
  date: { fontFamily: fonts.mono, fontSize: 10, letterSpacing: 0.8, color: palette.muted },
  title: { fontSize: 14, fontWeight: '600', color: palette.ink },
  empty: { fontSize: 12.5, color: palette.muted, marginTop: 2 },
});
