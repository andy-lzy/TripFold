import { StyleSheet, Text, TextInput, View } from 'react-native';

import { BookingStatusPicker } from '@/features/bookings/BookingStatusPicker';
import { isBookedState } from '@/features/bookings/booking-status';
import { isTicketedActivity } from '@/features/bookings/ticket-coverage';
import type { BookingState } from '@/services/items';
import { fonts, palette, radii, spacing } from '@/theme/tokens';

const choices = [
  { state: 'n/a', label: 'No ticket needed' },
  { state: 'needed', label: 'Needs ticket' },
  { state: 'booked', label: 'Marked booked' },
] as const;

type Props = {
  state: BookingState;
  venue: string;
  confirmation: string;
  pending: boolean;
  onStateChange: (state: BookingState) => void;
  onVenueChange: (value: string) => void;
  onConfirmationChange: (value: string) => void;
};

export function TicketFields({ state, venue, confirmation, pending, onStateChange, onVenueChange, onConfirmationChange }: Props) {
  const selected = isBookedState(state) ? 'booked' : state === 'needed' ? 'needed' : 'n/a';

  return (
    <View style={styles.section}>
      <Text style={styles.heading}>TICKET STATUS</Text>
      <BookingStatusPicker label="Ticket status" selected={selected} choices={choices} pending={pending} onChange={onStateChange} />
      {isTicketedActivity({ type: 'activity', booking_state: state }) && (
        <>
          <Text style={styles.label}>Ticket venue</Text>
          <TextInput accessibilityLabel="Ticket venue" value={venue} onChangeText={onVenueChange} editable={!pending}
            placeholder="Venue or meeting point (optional)" placeholderTextColor={palette.muted} style={styles.input} />
          <Text style={styles.label}>Confirmation code</Text>
          <TextInput accessibilityLabel="Confirmation code" value={confirmation} onChangeText={onConfirmationChange} editable={!pending}
            placeholder="Optional" placeholderTextColor={palette.muted} autoCapitalize="none" autoCorrect={false} style={[styles.input, styles.code]} />
        </>
      )}
    </View>
  );
}

const styles = StyleSheet.create({
  section: { gap: spacing.sm, marginTop: spacing.sm },
  heading: { color: palette.muted, fontFamily: fonts.mono, fontSize: 10, letterSpacing: 1.2 },
  label: { color: palette.ink, fontSize: 13 },
  input: {
    minHeight: 44, backgroundColor: palette.card, borderColor: palette.line, borderWidth: 1,
    borderRadius: radii.card, color: palette.ink, fontSize: 15, paddingHorizontal: spacing.lg,
  },
  code: { fontFamily: fonts.mono },
});
