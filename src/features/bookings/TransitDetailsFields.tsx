import { StyleSheet, Text, TextInput, View } from 'react-native';

import { DateRangeField } from '@/components/DateRangePicker';
import type { TransitDetailsDraft } from '@/features/bookings/transit-details';
import { fonts, palette, radii, spacing } from '@/theme/tokens';

type Props = {
  draft: TransitDetailsDraft;
  onChange: (field: keyof TransitDetailsDraft, value: string) => void;
  departureDate: string | null;
  pending: boolean;
};

export function TransitDetailsFields({ draft, onChange, departureDate, pending }: Props) {
  const field = (name: keyof TransitDetailsDraft, label: string, placeholder: string) => (
    <View style={styles.field}>
      <Text style={styles.label}>{label}</Text>
      <TextInput
        accessibilityLabel={label}
        value={draft[name]}
        onChangeText={(value) => onChange(name, value)}
        placeholder={placeholder}
        placeholderTextColor={palette.muted}
        autoCapitalize="none"
        autoCorrect={false}
        editable={!pending}
        style={styles.input}
      />
    </View>
  );

  return (
    <View style={styles.section}>
      {field('departure_timezone', 'Departure time zone', 'e.g. America/Chicago')}
      <View style={styles.field}>
        <Text style={styles.label}>Arrival date</Text>
        <DateRangeField
          singleDate
          start={draft.arrival_date || null}
          end={draft.arrival_date || null}
          referenceDate={departureDate}
          accessibilityLabel="Arrival date"
          placeholder="Add arrival date"
          disabled={pending}
          onChange={(date) => onChange('arrival_date', date ?? '')}
        />
      </View>
      {field('end_time', 'Arrival local time', '24-hour HH:MM')}
      {field('arrival_timezone', 'Arrival time zone', 'e.g. Europe/Paris')}
      <Text style={styles.heading}>WHERE</Text>
      {field('location_text', 'Departure location', 'Airport, station or stop')}
      {field('end_location_text', 'Arrival location', 'Airport, station or stop')}
      <Text style={styles.heading}>PROOF</Text>
      {field('confirmation', 'Confirmation code', 'Optional')}
    </View>
  );
}

const styles = StyleSheet.create({
  section: { gap: spacing.md, marginTop: spacing.sm },
  field: { gap: spacing.xs },
  label: { color: palette.ink, fontSize: 13 },
  heading: { color: palette.muted, fontFamily: fonts.mono, fontSize: 10, letterSpacing: 1.2 },
  input: {
    backgroundColor: palette.card, borderColor: palette.line, borderWidth: 1,
    borderRadius: radii.card, color: palette.ink, fontSize: 15,
    minHeight: 44, paddingHorizontal: spacing.lg, paddingVertical: spacing.sm,
  },
});
