import { useEffect, useState } from 'react';
import {
  Dimensions,
  Modal,
  Pressable,
  ScrollView,
  StyleSheet,
  Text,
  TextInput,
  View,
} from 'react-native';

import type { TripDay } from '@/services/days';
import { bucketForTime, type Bucket, type Item, type ItemType } from '@/services/items';
import { TypePicker } from '@/features/itinerary/TypePicker';
import { BucketPicker } from '@/features/itinerary/BucketPicker';
import { formatTime } from '@/features/itinerary/item-display';
import { fonts, palette, radii, spacing } from '@/theme/tokens';

type Props = {
  item: Item | null;
  days: TripDay[];
  onClose: () => void;
  onSave: (patch: {
    title: string;
    type: ItemType;
    description: string | null;
    time_bucket: Bucket | null;
    start_time: string | null;
    day_id: string | null;
  }) => void;
  onDelete: (item: Item) => void;
};

const TIME_RE = /^([01]?\d|2[0-3]):[0-5]\d$/;

/** Bottom sheet to edit an item's title, type, and notes (or delete it). */
export function ItemEditSheet({ item, days, onClose, onSave, onDelete }: Props) {
  const [title, setTitle] = useState('');
  const [type, setType] = useState<ItemType>('place');
  const [notes, setNotes] = useState('');
  const [bucket, setBucket] = useState<Bucket | null>(null);
  const [time, setTime] = useState('');
  const [dayId, setDayId] = useState<string | null>(null);
  const [timeError, setTimeError] = useState(false);

  useEffect(() => {
    if (item) {
      setTitle(item.title);
      setType(item.type);
      setNotes(item.description ?? '');
      setBucket(item.time_bucket);
      setTime(formatTime(item.start_time) ?? '');
      setDayId(item.day_id);
      setTimeError(false);
    }
  }, [item]);

  // A valid exact time dictates the part-of-day bucket (and chronological slot,
  // computed on save). The manual picker just previews that while a time is set.
  const timedValid = TIME_RE.test(time.trim());
  const effectiveBucket = timedValid ? bucketForTime(time.trim()) : bucket;

  const save = () => {
    if (!title.trim()) return;
    const t = time.trim();
    if (t && !TIME_RE.test(t)) {
      setTimeError(true);
      return;
    }
    onSave({
      title: title.trim(),
      type,
      description: notes.trim() || null,
      time_bucket: effectiveBucket,
      start_time: t || null,
      day_id: dayId,
    });
  };

  return (
    <Modal visible={!!item} transparent animationType="fade" onRequestClose={onClose}>
      <Pressable style={styles.backdrop} onPress={onClose}>
        <Pressable style={styles.sheet} onPress={() => {}}>
          <View style={styles.grab} />
          <ScrollView
            style={{ maxHeight: Dimensions.get('window').height * 0.8 }}
            contentContainerStyle={styles.scrollContent}
            keyboardShouldPersistTaps="handled"
            showsVerticalScrollIndicator={false}
          >
              <Text style={styles.heading}>Edit item</Text>

            <Text style={styles.label}>TITLE</Text>
            <TextInput
              style={styles.input}
              value={title}
              onChangeText={setTitle}
              placeholder="What is it?"
              placeholderTextColor={palette.muted}
            />

            <Text style={styles.label}>TYPE</Text>
            <TypePicker value={type} onChange={setType} />

            <Text style={styles.label}>TIME OF DAY</Text>
            <BucketPicker
              value={effectiveBucket}
              onChange={timedValid ? () => {} : setBucket}
            />
            {timedValid ? (
              <Text style={styles.hintText}>Set by the exact time below</Text>
            ) : null}

            <Text style={styles.label}>EXACT TIME (OPTIONAL)</Text>
            <TextInput
              style={[styles.input, styles.timeInput, timeError && styles.inputError]}
              value={time}
              onChangeText={(v) => {
                setTime(v);
                setTimeError(false);
              }}
              placeholder="09:30"
              placeholderTextColor={palette.muted}
              inputMode="numeric"
            />
            {timeError ? <Text style={styles.errorText}>Use 24-hour HH:MM (e.g. 14:05)</Text> : null}

            <Text style={styles.label}>DAY</Text>
            <View style={styles.dayRow}>
              <Pressable
                onPress={() => setDayId(null)}
                style={[styles.dayChip, dayId === null && styles.dayChipActive]}
                hitSlop={4}
              >
                <Text style={[styles.dayChipText, dayId === null && styles.dayChipTextActive]}>
                  Ideas
                </Text>
              </Pressable>
              {days.map((d) => {
                const active = d.id === dayId;
                return (
                  <Pressable
                    key={d.id}
                    onPress={() => setDayId(d.id)}
                    style={[styles.dayChip, active && styles.dayChipActive]}
                    hitSlop={4}
                  >
                    <Text style={[styles.dayChipText, active && styles.dayChipTextActive]}>
                      Day {d.day_number}
                    </Text>
                  </Pressable>
                );
              })}
            </View>

            <Text style={styles.label}>NOTES</Text>
            <TextInput
              style={[styles.input, styles.notes]}
              value={notes}
              onChangeText={setNotes}
              placeholder="Anything to remember…"
              placeholderTextColor={palette.muted}
              multiline
            />

              <View style={styles.actions}>
                <Pressable onPress={() => item && onDelete(item)} hitSlop={8}>
                  <Text style={styles.delete}>Delete</Text>
                </Pressable>
                <View style={styles.rightActions}>
                  <Pressable onPress={onClose} hitSlop={8}>
                    <Text style={styles.cancel}>Cancel</Text>
                  </Pressable>
                  <Pressable onPress={save} style={styles.saveBtn} hitSlop={8}>
                    <Text style={styles.saveText}>Save</Text>
                  </Pressable>
                </View>
              </View>
          </ScrollView>
        </Pressable>
      </Pressable>
    </Modal>
  );
}

const styles = StyleSheet.create({
  backdrop: {
    flex: 1,
    backgroundColor: 'rgba(12,17,32,0.45)',
    justifyContent: 'flex-end',
    zIndex: 100, // keep the sheet above the page's scroll content on web
  },
  sheet: {
    backgroundColor: palette.cloud,
    borderTopLeftRadius: 24,
    borderTopRightRadius: 24,
    paddingTop: spacing.md,
  },
  scrollContent: {
    paddingHorizontal: spacing.xl,
    paddingBottom: spacing.xl + spacing.lg,
    gap: spacing.sm,
  },
  grab: {
    width: 40,
    height: 4,
    borderRadius: 4,
    backgroundColor: palette.line,
    alignSelf: 'center',
    marginBottom: spacing.sm,
  },
  heading: { fontFamily: fonts.display, fontSize: 19, fontWeight: '600', color: palette.ink },
  label: {
    fontFamily: fonts.mono,
    fontSize: 10,
    letterSpacing: 1.2,
    color: palette.muted,
    marginTop: spacing.sm,
  },
  input: {
    backgroundColor: palette.card,
    borderWidth: 1,
    borderColor: palette.line,
    borderRadius: radii.card,
    paddingHorizontal: spacing.lg,
    paddingVertical: 12,
    fontSize: 15,
    color: palette.ink,
  },
  notes: { minHeight: 64, textAlignVertical: 'top' },
  timeInput: { alignSelf: 'flex-start', minWidth: 110 },
  inputError: { borderColor: palette.now },
  errorText: { fontSize: 12, color: palette.now },
  hintText: { fontSize: 12, color: palette.muted },
  dayRow: { flexDirection: 'row', flexWrap: 'wrap', gap: 6 },
  dayChip: {
    borderWidth: 1,
    borderColor: palette.line,
    borderRadius: radii.pill,
    paddingHorizontal: 12,
    paddingVertical: 6,
    backgroundColor: palette.card,
  },
  dayChipActive: { borderColor: palette.ink, backgroundColor: palette.ink },
  dayChipText: { fontFamily: fonts.mono, fontSize: 12, color: palette.muted },
  dayChipTextActive: { color: '#fff', fontWeight: '700' },
  actions: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    marginTop: spacing.lg,
  },
  delete: { fontSize: 14, fontWeight: '600', color: palette.now },
  rightActions: { flexDirection: 'row', alignItems: 'center', gap: spacing.lg },
  cancel: { fontSize: 14, color: palette.muted },
  saveBtn: {
    backgroundColor: palette.ink,
    borderRadius: radii.pill,
    paddingHorizontal: spacing.lg,
    paddingVertical: 9,
  },
  saveText: { fontSize: 14, fontWeight: '700', color: '#fff' },
});
