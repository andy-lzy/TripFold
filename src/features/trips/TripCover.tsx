import { LinearGradient } from 'expo-linear-gradient';
import { Pressable, StyleSheet, Text, View } from 'react-native';

import { fonts, palette, radii } from '@/theme/tokens';
import type { Trip } from '@/services/trips';
import {
  countdownLabel,
  coverGradient,
  dayCount,
  formatDateRange,
  tripStatus,
} from './trip-display';

type Props = { trip: Trip; onPress?: () => void; onLongPress?: () => void };

/** Full-bleed magazine cover for Upcoming / Ongoing trips (ui_design.md §3.1). */
export function TripCover({ trip, onPress, onLongPress }: Props) {
  const [c0, c1, c2] = coverGradient(trip);
  const status = tripStatus(trip);
  const chip = status === 'ongoing' ? 'ONGOING' : countdownLabel(trip);
  const days = dayCount(trip);

  return (
    <Pressable
      onPress={onPress}
      onLongPress={onLongPress}
      style={({ pressed }) => [styles.card, pressed && styles.pressed]}
    >
      <LinearGradient
        colors={[c0, c1, c2]}
        start={{ x: 0, y: 0 }}
        end={{ x: 0.6, y: 1 }}
        style={StyleSheet.absoluteFill}
      />
      <LinearGradient
        colors={['transparent', 'rgba(8,10,22,0.78)']}
        style={styles.veil}
      />
      {chip ? (
        <View style={styles.chip}>
          <Text style={styles.chipText}>{chip}</Text>
        </View>
      ) : null}
      <View style={styles.title}>
        <Text style={styles.name} numberOfLines={2}>
          {trip.name}
        </Text>
        <Text style={styles.meta}>
          {formatDateRange(trip)}
          {days ? `  ·  ${days} ${days === 1 ? 'DAY' : 'DAYS'}` : ''}
        </Text>
      </View>
    </Pressable>
  );
}

const styles = StyleSheet.create({
  card: {
    height: 170,
    borderRadius: radii.cover,
    overflow: 'hidden',
    justifyContent: 'flex-end',
  },
  pressed: { opacity: 0.94 },
  veil: { position: 'absolute', left: 0, right: 0, bottom: 0, height: '60%' },
  chip: {
    position: 'absolute',
    top: 12,
    left: 12,
    backgroundColor: 'rgba(16,20,34,0.42)',
    borderColor: 'rgba(255,255,255,0.22)',
    borderWidth: 1,
    borderRadius: radii.pill,
    paddingHorizontal: 11,
    paddingVertical: 5,
  },
  chipText: {
    fontFamily: fonts.mono,
    fontSize: 10,
    letterSpacing: 0.8,
    color: '#fff',
    fontWeight: '600',
  },
  title: { padding: 16 },
  name: {
    fontFamily: fonts.display,
    fontSize: 22,
    fontWeight: '600',
    color: '#fff',
    letterSpacing: -0.2,
  },
  meta: {
    fontFamily: fonts.mono,
    fontSize: 10,
    letterSpacing: 1.2,
    color: 'rgba(255,255,255,0.9)',
    marginTop: 4,
  },
});

/** Compact desaturated row for the Past archive. */
export function TripArchiveRow({ trip, onPress, onLongPress }: Props) {
  const [c0, , c2] = coverGradient(trip);
  return (
    <Pressable
      onPress={onPress}
      onLongPress={onLongPress}
      style={({ pressed }) => [archive.row, pressed && styles.pressed]}
    >
      <LinearGradient colors={[c0, c2]} style={archive.thumb} />
      <View style={{ flex: 1 }}>
        <Text style={archive.name} numberOfLines={1}>
          {trip.name}
        </Text>
        <Text style={archive.meta}>{formatDateRange(trip)}</Text>
      </View>
    </Pressable>
  );
}

const archive = StyleSheet.create({
  row: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 12,
    backgroundColor: palette.card,
    borderWidth: 1,
    borderColor: palette.line,
    borderRadius: radii.card,
    padding: 10,
  },
  thumb: { width: 44, height: 44, borderRadius: 11, opacity: 0.6 },
  name: { fontSize: 14, fontWeight: '600', color: palette.ink },
  meta: {
    fontFamily: fonts.mono,
    fontSize: 10,
    letterSpacing: 0.8,
    color: palette.muted,
    marginTop: 2,
  },
});
