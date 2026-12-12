import { Pressable, Text, View } from 'react-native';

import { bookingDetailsActionLabel } from '@/features/bookings/booking-details';
import type { TripDay } from '@/services/days';
import { appendOrderKey, type Bucket, type Item, type ItemType } from '@/services/items';
import { formatDayDate } from '@/features/trips/trip-display';
import { BUCKETS, bucketLabel, formatTime, typeHue } from '@/features/itinerary/item-display';
import { AddItemForm } from '@/features/itinerary/AddItemForm';
import { dayCardStyles as styles } from '@/features/itinerary/day-card-styles';

export type DayCardProps = {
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
      <Pressable style={styles.itemBody} onPress={() => onEdit(item)} accessibilityRole="button"
        accessibilityLabel={bookingDetailsActionLabel(item)}>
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

/**
 * A single day: header, its items (grouped by bucket when any are set), add row.
 * Native variant — reorder is the ↑/↓ arrows. The web variant (WebDayCard.tsx)
 * swaps the arrows for drag; both render against day-card-styles.
 */
export function DayCard({ day, items, onAddItem, onEditItem, onDeleteItem, onReorder }: DayCardProps) {
  const isIdeas = !day;
  const dateLabel = day ? formatDayDate(day.date) : null;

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

      {items.length === 0 ? (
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

      <AddItemForm
        isIdeas={isIdeas}
        onAdd={(title, type, bucket) =>
          onAddItem(day ? day.id : null, title, type, bucket, appendOrderKey(items))
        }
      />
    </View>
  );
}
