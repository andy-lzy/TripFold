import { StyleSheet, Text, TextInput, View } from 'react-native';

import { DateRangeField } from '@/components/DateRangePicker';
import type { TransportDetailsDraft } from '@/features/bookings/transport-details';
import { fonts, palette, radii, spacing } from '@/theme/tokens';

type Props = {
  draft: TransportDetailsDraft;
  onChange: (field: keyof TransportDetailsDraft, value: string) => void;
  startDate: string | null;
  pending: boolean;
  rental: boolean;
};

export function TransportDetailsFields({ draft, onChange, startDate, pending, rental }: Props) {
  const start = rental ? 'Pickup' : 'Departure';
  const end = rental ? 'Drop-off' : 'Arrival';
  const locationPlaceholder = rental ? 'Rental office or address' : 'Airport, station or stop';
  const field = (name: keyof TransportDetailsDraft, label: string, placeholder: string) => (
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
      {field('departure_timezone', `${start} time zone`, 'e.g. America/Chicago')}
      <View style={styles.field}>
        <Text style={styles.label}>{end} date</Text>
        <DateRangeField
          singleDate
          start={draft.arrival_date || null}
          end={draft.arrival_date || null}
          referenceDate={startDate}
          accessibilityLabel={`${end} date`}
          placeholder={`Add ${end.toLowerCase()} date`}
          disabled={pending}
          onChange={(date) => onChange('arrival_date', date ?? '')}
        />
      </View>
      {field('end_time', `${end} local time`, '24-hour HH:MM')}
      {field('arrival_timezone', `${end} time zone`, 'e.g. Europe/Paris')}
      <Text style={styles.heading}>WHERE</Text>
      {field('location_text', `${start} location`, locationPlaceholder)}
      {field('end_location_text', `${end} location`, locationPlaceholder)}
      <Text style={styles.heading}>PROOF</Text>
      {rental && field('driver', 'Driver name', 'Optional')}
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
