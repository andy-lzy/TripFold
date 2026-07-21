import { Pressable, StyleSheet, Text, View } from 'react-native';

import type { ItemType } from '@/services/items';
import { ITEM_TYPES, typeHue, typeLabel } from '@/features/itinerary/item-display';
import { fonts, palette, radii } from '@/theme/tokens';

type Props = { value: ItemType; onChange: (t: ItemType) => void };

/** A wrapping row of type chips; the selected one is tinted in its hue. */
export function TypePicker({ value, onChange }: Props) {
  return (
    <View style={styles.row}>
      {ITEM_TYPES.map((t) => {
        const active = t === value;
        const hue = typeHue(t);
        return (
          <Pressable
            key={t}
            onPress={() => onChange(t)}
            style={[
              styles.chip,
              { borderColor: active ? hue : palette.line, backgroundColor: active ? hue + '22' : palette.card },
            ]}
            hitSlop={4}
          >
            <View style={[styles.dot, { backgroundColor: hue }]} />
            <Text style={[styles.label, active && { color: palette.ink, fontWeight: '700' }]}>
              {typeLabel(t)}
            </Text>
          </Pressable>
        );
      })}
    </View>
  );
}

const styles = StyleSheet.create({
  row: { flexDirection: 'row', flexWrap: 'wrap', gap: 6 },
  chip: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 6,
    borderWidth: 1,
    borderRadius: radii.pill,
    paddingHorizontal: 10,
    paddingVertical: 6,
  },
  dot: { width: 8, height: 8, borderRadius: 4 },
  label: { fontFamily: fonts.sans, fontSize: 12.5, color: palette.muted },
});
