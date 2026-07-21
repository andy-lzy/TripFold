import { useState } from 'react';
import { Pressable, StyleSheet, Text, TextInput, View } from 'react-native';

import type { TripDay } from '@/services/days';
import { appendOrderKey, type Item, type ItemType } from '@/services/items';
import { formatDayDate } from '@/features/trips/trip-display';
import { typeHue } from '@/features/itinerary/item-display';
import { TypePicker } from '@/features/itinerary/TypePicker';
import { fonts, palette, radii, spacing } from '@/theme/tokens';

type Props = {
  day: TripDay;
  items: Item[];
  onAddItem: (dayId: string, title: string, type: ItemType, orderKey: string) => void;
  onEditItem: (item: Item) => void;
  onDeleteItem: (item: Item) => void;
};

/** A single day in the itinerary overview: header, its items, and an add row. */
export function DayCard({ day, items, onAddItem, onEditItem, onDeleteItem }: Props) {
  const dateLabel = formatDayDate(day.date);
  const [adding, setAdding] = useState(false);
  const [text, setText] = useState('');
  const [type, setType] = useState<ItemType>('place');

  const submit = () => {
    const title = text.trim();
    if (!title) {
      setAdding(false);
      return;
    }
    onAddItem(day.id, title, type, appendOrderKey(items));
    setText(''); // stay open for quick multi-add; keep the chosen type
  };

  return (
    <View style={styles.card}>
      <View style={styles.header}>
        <Text style={styles.dayNo}>DAY {day.day_number}</Text>
        {dateLabel ? <Text style={styles.date}>{dateLabel}</Text> : null}
      </View>
      {day.title ? <Text style={styles.title}>{day.title}</Text> : null}

      {items.length === 0 && !adding ? (
        <Text style={styles.empty}>Nothing planned yet</Text>
      ) : (
        <View style={styles.items}>
          {items.map((item) => (
            <View key={item.id} style={styles.item}>
              <Pressable style={styles.itemBody} onPress={() => onEditItem(item)}>
                <View style={[styles.dot, { backgroundColor: typeHue(item.type) }]} />
                <Text style={styles.itemTitle} numberOfLines={2}>
                  {item.title}
                </Text>
              </Pressable>
              <Pressable onPress={() => onDeleteItem(item)} hitSlop={10} style={styles.remove}>
                <Text style={styles.removeText}>×</Text>
              </Pressable>
            </View>
          ))}
        </View>
      )}

      {adding ? (
        <View style={styles.addBox}>
          <TypePicker value={type} onChange={setType} />
          <View style={styles.addRow}>
            <TextInput
              style={styles.addInput}
              value={text}
              onChangeText={setText}
              placeholder="Add a place, meal, note…"
              placeholderTextColor={palette.muted}
              autoFocus
              onSubmitEditing={submit}
              blurOnSubmit={false}
              returnKeyType="done"
            />
            <Pressable onPress={submit} hitSlop={8} style={styles.addConfirm}>
              <Text style={styles.addConfirmText}>Add</Text>
            </Pressable>
            <Pressable
              onPress={() => {
                setText('');
                setAdding(false);
              }}
              hitSlop={8}
            >
              <Text style={styles.addCancel}>Done</Text>
            </Pressable>
          </View>
        </View>
      ) : (
        <Pressable onPress={() => setAdding(true)} hitSlop={6} style={styles.addToggle}>
          <Text style={styles.addToggleText}>+ Add</Text>
        </Pressable>
      )}
    </View>
  );
}

const styles = StyleSheet.create({
  card: {
    backgroundColor: palette.card,
    borderWidth: 1,
    borderColor: palette.line,
    borderRadius: radii.card,
    padding: spacing.md,
    gap: spacing.xs,
  },
  header: { flexDirection: 'row', alignItems: 'baseline', gap: spacing.sm },
  dayNo: {
    fontFamily: fonts.mono,
    fontSize: 11,
    letterSpacing: 1,
    fontWeight: '700',
    color: palette.ink,
  },
  date: { fontFamily: fonts.mono, fontSize: 10, letterSpacing: 0.8, color: palette.muted },
  title: { fontSize: 14, fontWeight: '600', color: palette.ink },
  empty: { fontSize: 12.5, color: palette.muted, marginTop: 2 },
  items: { gap: 2, marginTop: spacing.xs },
  item: { flexDirection: 'row', alignItems: 'center' },
  itemBody: {
    flex: 1,
    flexDirection: 'row',
    alignItems: 'center',
    gap: spacing.sm,
    paddingVertical: 5,
  },
  dot: { width: 8, height: 8, borderRadius: 4, flexShrink: 0 },
  itemTitle: { flex: 1, fontSize: 14, color: palette.ink },
  remove: { paddingHorizontal: spacing.xs },
  removeText: { fontSize: 18, color: palette.muted, lineHeight: 20 },
  addToggle: { marginTop: spacing.xs, alignSelf: 'flex-start' },
  addToggleText: { fontSize: 13, fontWeight: '600', color: palette.now },
  addBox: { gap: spacing.sm, marginTop: spacing.xs },
  addRow: { flexDirection: 'row', alignItems: 'center', gap: spacing.sm },
  addInput: {
    flex: 1,
    backgroundColor: palette.cloud,
    borderWidth: 1,
    borderColor: palette.line,
    borderRadius: radii.row,
    paddingHorizontal: spacing.md,
    paddingVertical: 9,
    fontSize: 14,
    color: palette.ink,
  },
  addConfirm: {
    backgroundColor: palette.ink,
    borderRadius: radii.row,
    paddingHorizontal: spacing.md,
    paddingVertical: 9,
  },
  addConfirmText: { color: '#fff', fontSize: 13, fontWeight: '700' },
  addCancel: { fontSize: 13, color: palette.muted, fontWeight: '600' },
});
