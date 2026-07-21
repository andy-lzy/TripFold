import { Pressable, StyleSheet, Text, View } from 'react-native';

import type { Bucket } from '@/services/items';
import { bucketLabel } from '@/features/itinerary/item-display';
import { fonts, palette, radii } from '@/theme/tokens';

type Props = { value: Bucket | null; onChange: (b: Bucket | null) => void };

const OPTIONS: (Bucket | null)[] = [null, 'morning', 'afternoon', 'evening'];

/** Time-of-day selector. Buckets aren't categories, so they use a neutral
 *  (ink) active treatment rather than a category hue. */
export function BucketPicker({ value, onChange }: Props) {
  return (
    <View style={styles.row}>
      {OPTIONS.map((b) => {
        const active = b === value;
        return (
          <Pressable
            key={b ?? 'anytime'}
            onPress={() => onChange(b)}
            style={[styles.chip, active && styles.chipActive]}
            hitSlop={4}
          >
            <Text style={[styles.label, active && styles.labelActive]}>{bucketLabel(b)}</Text>
          </Pressable>
        );
      })}
    </View>
  );
}

const styles = StyleSheet.create({
  row: { flexDirection: 'row', flexWrap: 'wrap', gap: 6 },
  chip: {
    borderWidth: 1,
    borderColor: palette.line,
    borderRadius: radii.pill,
    paddingHorizontal: 12,
    paddingVertical: 6,
    backgroundColor: palette.card,
  },
  chipActive: { borderColor: palette.ink, backgroundColor: palette.ink },
  label: { fontFamily: fonts.sans, fontSize: 12.5, color: palette.muted },
  labelActive: { color: '#fff', fontWeight: '700' },
});
