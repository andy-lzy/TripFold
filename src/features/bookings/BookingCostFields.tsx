import { StyleSheet, Text, TextInput, View } from 'react-native';

import { fonts, palette, radii, spacing } from '@/theme/tokens';

type Props = {
  amount: string;
  currency: string;
  pending: boolean;
  onAmountChange: (value: string) => void;
  onCurrencyChange: (value: string) => void;
};

export function BookingCostFields({ amount, currency, pending, onAmountChange, onCurrencyChange }: Props) {
  return (
    <View style={styles.section}>
      <Text style={styles.heading}>BOOKING COST (OPTIONAL)</Text>
      <View style={styles.row}>
        <View style={styles.amount}>
          <Text style={styles.label}>Amount</Text>
          <TextInput
            accessibilityLabel="Booking amount" value={amount} onChangeText={onAmountChange}
            placeholder="120.50" placeholderTextColor={palette.muted} editable={!pending}
            inputMode="decimal" style={styles.input}
          />
        </View>
        <View style={styles.currency}>
          <Text style={styles.label}>Currency</Text>
          <TextInput
            accessibilityLabel="Booking currency" value={currency} onChangeText={onCurrencyChange}
            placeholder="USD" placeholderTextColor={palette.muted} editable={!pending}
            autoCapitalize="characters" autoCorrect={false} style={styles.input}
          />
        </View>
      </View>
    </View>
  );
}

const styles = StyleSheet.create({
  section: { gap: spacing.sm, marginTop: spacing.sm },
  heading: { color: palette.muted, fontFamily: fonts.mono, fontSize: 10, letterSpacing: 1.2 },
  row: { flexDirection: 'row', gap: spacing.sm },
  amount: { flex: 1, gap: spacing.xs },
  currency: { width: 104, gap: spacing.xs },
  label: { color: palette.ink, fontSize: 13 },
  input: {
    color: palette.ink, backgroundColor: palette.card, borderColor: palette.line, borderWidth: 1,
    borderRadius: radii.card, minHeight: 44, fontFamily: fonts.mono, fontSize: 15, padding: spacing.sm,
  },
});
