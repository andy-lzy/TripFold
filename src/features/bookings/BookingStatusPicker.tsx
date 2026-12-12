import { Pressable, StyleSheet, Text, View } from 'react-native';

import type { BookingState } from '@/services/items';
import { palette, radii, spacing } from '@/theme/tokens';

type Props = {
  label: string;
  selected: BookingState;
  choices: readonly { state: BookingState; label: string }[];
  pending: boolean;
  onChange: (state: BookingState) => void;
};

export function BookingStatusPicker({ label, selected, choices, pending, onChange }: Props) {
  return (
    <View accessibilityRole="radiogroup" accessibilityLabel={label} style={styles.choices}>
      {choices.map(({ state, label: title }) => (
        <Pressable
          key={state}
          accessibilityRole="radio"
          aria-checked={selected === state}
          disabled={pending}
          onPress={() => onChange(state)}
          style={[styles.choice, selected === state && styles.selected]}
        >
          <Text style={[styles.choiceText, selected === state && styles.selectedText]}>{title}</Text>
        </Pressable>
      ))}
    </View>
  );
}

const styles = StyleSheet.create({
  choices: { flexDirection: 'row', flexWrap: 'wrap', gap: spacing.xs },
  choice: {
    minHeight: 44, justifyContent: 'center', paddingHorizontal: spacing.md, backgroundColor: palette.card,
    borderColor: palette.line, borderWidth: 1, borderRadius: radii.pill,
  },
  selected: { backgroundColor: palette.ink, borderColor: palette.ink },
  choiceText: { color: palette.ink, fontSize: 13, fontWeight: '600' },
  selectedText: { color: '#fff' },
});
