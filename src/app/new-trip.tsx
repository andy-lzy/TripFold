import { useAuth } from '@/providers/auth-provider';
import { accountKeys } from '@/providers/account-cache';
import { useMutation, useQueryClient } from '@tanstack/react-query';
import { Redirect, useRouter } from 'expo-router';
import { useState } from 'react';
import {
  KeyboardAvoidingView,
  Platform,
  Pressable,
  ScrollView,
  StyleSheet,
  Text,
  TextInput,
  View,
} from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';

import { DateRangeField } from '@/components/DateRangePicker';
import { createTrip } from '@/services/trips';
import { fonts, palette, radii, spacing } from '@/theme/tokens';

export default function NewTripScreen() {
  const { session, loading, isCurrentAccount } = useAuth();
  const router = useRouter();
  const qc = useQueryClient();
  const [name, setName] = useState('');
  const [startDate, setStartDate] = useState<string | null>(null);
  const [endDate, setEndDate] = useState<string | null>(null);
  const [error, setError] = useState<string | null>(null);

  const create = useMutation({
    mutationFn: createTrip,
    onSuccess: () => {
      if (!isCurrentAccount()) return;
      qc.invalidateQueries({ queryKey: accountKeys.trips(session?.user.id) });
      router.back();
    },
    onError: (e: Error) => setError(e.message),
  });

  const submit = () => {
    if (!name.trim()) return setError('Give your trip a name');
    setError(null);
    create.mutate({
      name: name.trim(),
      start_date: startDate,
      end_date: endDate ?? startDate,
    });
  };

  if (loading) return null;
  if (!session) return <Redirect href="/sign-in" />;

  return (
    <SafeAreaView style={styles.screen}>
      <KeyboardAvoidingView
        style={{ flex: 1 }}
        behavior={Platform.OS === 'ios' ? 'padding' : undefined}
      >
        <View style={styles.bar}>
          <Pressable onPress={() => router.back()} hitSlop={8}>
            <Text style={styles.cancel}>Cancel</Text>
          </Pressable>
          <Text style={styles.barTitle}>New trip</Text>
          <Pressable onPress={submit} hitSlop={8} disabled={create.isPending}>
            <Text style={[styles.save, create.isPending && { opacity: 0.5 }]}>Save</Text>
          </Pressable>
        </View>

        <ScrollView contentContainerStyle={styles.form}>
          <Field label="TRIP NAME">
            <TextInput
              style={styles.input}
              placeholder="Tokyo & Kyoto"
              placeholderTextColor={palette.muted}
              value={name}
              onChangeText={setName}
              autoFocus
            />
          </Field>
          <Field label="DATES">
            <DateRangeField
              start={startDate}
              end={endDate}
              onChange={(s, e) => {
                setStartDate(s);
                setEndDate(e);
              }}
            />
          </Field>
          <Text style={styles.hint}>Dates are optional — you can add them later.</Text>
          {error ? <Text style={styles.error}>{error}</Text> : null}
        </ScrollView>
      </KeyboardAvoidingView>
    </SafeAreaView>
  );
}

function Field({
  label,
  children,
  style,
}: {
  label: string;
  children: React.ReactNode;
  style?: object;
}) {
  return (
    <View style={[{ gap: spacing.xs }, style]}>
      <Text style={styles.label}>{label}</Text>
      {children}
    </View>
  );
}

const styles = StyleSheet.create({
  screen: { flex: 1, backgroundColor: palette.cloud },
  bar: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    paddingHorizontal: spacing.lg,
    paddingVertical: spacing.md,
    borderBottomWidth: 1,
    borderBottomColor: palette.line,
  },
  barTitle: { fontSize: 16, fontWeight: '700', color: palette.ink },
  cancel: { fontSize: 15, color: palette.muted },
  save: { fontSize: 15, fontWeight: '700', color: palette.now },
  form: { padding: spacing.lg, gap: spacing.lg, maxWidth: 560, width: '100%', alignSelf: 'center' },
  label: { fontFamily: fonts.mono, fontSize: 10, letterSpacing: 1.4, color: palette.muted },
  input: {
    backgroundColor: palette.card,
    borderWidth: 1,
    borderColor: palette.line,
    borderRadius: radii.card,
    paddingHorizontal: spacing.lg,
    paddingVertical: 13,
    fontSize: 16,
    color: palette.ink,
  },
  hint: { fontSize: 12, color: palette.muted },
  error: { fontSize: 13, color: palette.now },
});
