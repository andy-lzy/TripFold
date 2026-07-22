import { useState } from 'react';
import { Pressable, StyleSheet, Text, TextInput, View } from 'react-native';

import type { TripDay } from '@/services/days';
import { appendOrderKey, type Bucket, type Item, type ItemType } from '@/services/items';
import { formatDayDate } from '@/features/trips/trip-display';
import { BUCKETS, bucketLabel, formatTime, typeHue } from '@/features/itinerary/item-display';
import { TypePicker } from '@/features/itinerary/TypePicker';
import { BucketPicker } from '@/features/itinerary/BucketPicker';
import { fonts, palette, radii, spacing } from '@/theme/tokens';

type Props = {
  /** null = the Ideas bucket (unscheduled wishes). */
  day: TripDay | null;
  items: Item[];
  onAddItem: (
    dayId: string | null,
    title: string,
    type: ItemType,
    bucket: Bucket | null,
    orderKey: string,
  ) => void;
  onEditItem: (item: Item) => void;
  onDeleteItem: (item: Item) => void;
  onReorder: (a: Item, b: Item) => void;
};

function ItemRow({
  item,
  canUp,
  canDown,
  onUp,
  onDown,
  onEdit,
  onDelete,
}: {
  item: Item;
  canUp: boolean;
  canDown: boolean;
  onUp: () => void;
  onDown: () => void;
  onEdit: (i: Item) => void;
  onDelete: (i: Item) => void;
}) {
  const time = formatTime(item.start_time);
  return (
    <View style={styles.item}>
      <Pressable style={styles.itemBody} onPress={() => onEdit(item)}>
        <View style={[styles.dot, { backgroundColor: typeHue(item.type) }]} />
        {time ? <Text style={styles.time}>{time}</Text> : null}
        <Text style={styles.itemTitle} numberOfLines={2}>
          {item.title}
        </Text>
      </Pressable>
      <Pressable onPress={onUp} disabled={!canUp} hitSlop={8} style={styles.arrow}>
        <Text style={[styles.arrowText, !canUp && styles.arrowOff]}>↑</Text>
      </Pressable>
      <Pressable onPress={onDown} disabled={!canDown} hitSlop={8} style={styles.arrow}>
        <Text style={[styles.arrowText, !canDown && styles.arrowOff]}>↓</Text>
      </Pressable>
      <Pressable onPress={() => onDelete(item)} hitSlop={10} style={styles.remove}>
        <Text style={styles.removeText}>×</Text>
      </Pressable>
    </View>
  );
}

/** Renders an ordered group of items with reorder wired to its neighbors. */
function ItemGroup({
  group,
  onEditItem,
  onDeleteItem,
  onReorder,
}: {
  group: Item[];
  onEditItem: (i: Item) => void;
  onDeleteItem: (i: Item) => void;
  onReorder: (a: Item, b: Item) => void;
}) {
  return (
    <>
      {group.map((item, i) => (
        <ItemRow
          key={item.id}
          item={item}
          canUp={i > 0}
          canDown={i < group.length - 1}
          onUp={() => onReorder(item, group[i - 1])}
          onDown={() => onReorder(item, group[i + 1])}
          onEdit={onEditItem}
          onDelete={onDeleteItem}
        />
      ))}
    </>
  );
}

/** A single day: header, its items (grouped by bucket when any are set), add row. */
export function DayCard({ day, items, onAddItem, onEditItem, onDeleteItem, onReorder }: Props) {
  const isIdeas = !day;
  const dateLabel = day ? formatDayDate(day.date) : null;
  const [adding, setAdding] = useState(false);
  const [text, setText] = useState('');
  const [type, setType] = useState<ItemType>('place');
  const [bucket, setBucket] = useState<Bucket | null>(null);

  const submit = () => {
    const title = text.trim();
    if (!title) {
      setAdding(false);
      return;
    }
    onAddItem(day ? day.id : null, title, type, isIdeas ? null : bucket, appendOrderKey(items));
    setText(''); // stay open; keep type + bucket for quick multi-add
  };

  // Ideas items are unscheduled, so no bucket grouping.
  const anyBucketed = !isIdeas && items.some((i) => i.time_bucket);

  return (
    <View style={[styles.card, isIdeas && styles.ideasCard]}>
      {isIdeas ? (
        <Text style={styles.ideasLabel}>✦ IDEAS</Text>
      ) : (
        <View style={styles.header}>
          <Text style={styles.dayNo}>DAY {day.day_number}</Text>
          {dateLabel ? <Text style={styles.date}>{dateLabel}</Text> : null}
        </View>
      )}
      {day?.title ? <Text style={styles.title}>{day.title}</Text> : null}

      {items.length === 0 && !adding ? (
        <Text style={styles.empty}>
          {isIdeas ? 'Things you might do — not on a day yet' : 'Nothing planned yet'}
        </Text>
      ) : !anyBucketed ? (
        <View style={styles.items}>
          <ItemGroup
            group={items}
            onEditItem={onEditItem}
            onDeleteItem={onDeleteItem}
            onReorder={onReorder}
          />
        </View>
      ) : (
        <View style={styles.groups}>
          {[...BUCKETS, null].map((b) => {
            const group = items.filter((i) => i.time_bucket === b);
            if (group.length === 0) return null;
            return (
              <View key={b ?? 'anytime'} style={styles.group}>
                <Text style={styles.groupLabel}>{bucketLabel(b).toUpperCase()}</Text>
                <ItemGroup
                  group={group}
                  onEditItem={onEditItem}
                  onDeleteItem={onDeleteItem}
                  onReorder={onReorder}
                />
              </View>
            );
          })}
        </View>
      )}

      {adding ? (
        <View style={styles.addBox}>
          <TypePicker value={type} onChange={setType} />
          {!isIdeas ? <BucketPicker value={bucket} onChange={setBucket} /> : null}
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
  ideasCard: { backgroundColor: palette.cloud, borderStyle: 'dashed' },
  ideasLabel: {
    fontFamily: fonts.mono,
    fontSize: 11,
    letterSpacing: 1.4,
    fontWeight: '700',
    color: palette.now,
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
  groups: { gap: spacing.sm, marginTop: spacing.xs },
  group: { gap: 2 },
  groupLabel: {
    fontFamily: fonts.mono,
    fontSize: 9,
    letterSpacing: 1.2,
    color: palette.muted,
    marginBottom: 1,
  },
  item: { flexDirection: 'row', alignItems: 'center' },
  itemBody: {
    flex: 1,
    flexDirection: 'row',
    alignItems: 'center',
    gap: spacing.sm,
    paddingVertical: 5,
  },
  dot: { width: 8, height: 8, borderRadius: 4, flexShrink: 0 },
  time: { fontFamily: fonts.mono, fontSize: 11, color: palette.muted, flexShrink: 0 },
  itemTitle: { flex: 1, fontSize: 14, color: palette.ink },
  arrow: { paddingHorizontal: 3 },
  arrowText: { fontSize: 15, color: palette.muted, lineHeight: 20 },
  arrowOff: { color: palette.line },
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
