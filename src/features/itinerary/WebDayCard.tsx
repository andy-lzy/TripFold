import { useDroppable } from '@dnd-kit/core';
import { SortableContext, useSortable, verticalListSortingStrategy } from '@dnd-kit/sortable';
import { CSS } from '@dnd-kit/utilities';
import { Pressable, Text, View } from 'react-native';

import { bookingDetailsActionLabel } from '@/features/bookings/booking-details';
import type { TripDay } from '@/services/days';
import { appendOrderKey, type Bucket, type Item, type ItemType } from '@/services/items';
import { formatDayDate } from '@/features/trips/trip-display';
import { bucketLabel, formatTime, typeHue } from '@/features/itinerary/item-display';
import { AddItemForm } from '@/features/itinerary/AddItemForm';
import { buildDayGroups } from '@/features/itinerary/drag-model';
import { dayCardStyles as styles } from '@/features/itinerary/day-card-styles';
import { palette } from '@/theme/tokens';

type Props = {
  day: TripDay | null;
  items: Item[];
  /** True while a drag is in progress — reveals empty bucket drop zones. */
  dragging: boolean;
  onAddItem: (
    dayId: string | null,
    title: string,
    type: ItemType,
    bucket: Bucket | null,
    orderKey: string,
  ) => void;
  onEditItem: (item: Item) => void;
  onDeleteItem: (item: Item) => void;
};

/** One draggable row: body taps to edit, the grip handle starts a drag. */
function SortableRow({
  item,
  onEdit,
  onDelete,
}: {
  item: Item;
  onEdit: (i: Item) => void;
  onDelete: (i: Item) => void;
}) {
  const { attributes, listeners, setNodeRef, setActivatorNodeRef, transform, transition, isDragging } =
    useSortable({ id: item.id });
  const time = formatTime(item.start_time);

  return (
    <div
      ref={setNodeRef}
      // Test hooks: RN-web renders roleless divs, so e2e drags need a stable
      // way to find a specific row and its drag activator.
      data-testid="item-row"
      data-item-id={item.id}
      style={{
        transform: CSS.Transform.toString(transform),
        transition,
        opacity: isDragging ? 0.4 : 1,
      }}
    >
      <View style={styles.item}>
        <div
          ref={setActivatorNodeRef}
          {...attributes}
          {...listeners}
          data-testid="item-grip"
          style={{ cursor: 'grab', touchAction: 'none', display: 'flex' }}
          aria-label="Drag to reorder"
        >
          <View style={styles.handle}>
            <Text style={styles.handleText}>⠿</Text>
          </View>
        </div>
        <Pressable style={styles.itemBody} onPress={() => onEdit(item)} accessibilityRole="button"
          accessibilityLabel={bookingDetailsActionLabel(item)}>
          <View style={[styles.dot, { backgroundColor: typeHue(item.type) }]} />
          {time ? <Text style={styles.time}>{time}</Text> : null}
          <Text style={styles.itemTitle} numberOfLines={2}>
            {item.title}
          </Text>
        </Pressable>
        <Pressable onPress={() => onDelete(item)} hitSlop={10} style={styles.remove}>
          <Text style={styles.removeText}>×</Text>
        </Pressable>
      </View>
    </div>
  );
}

/** A droppable part-of-day group (or the whole day / Ideas when unbucketed). */
function DroppableGroup({
  id,
  label,
  items,
  onEditItem,
  onDeleteItem,
}: {
  id: string;
  label: string | null;
  items: Item[];
  onEditItem: (i: Item) => void;
  onDeleteItem: (i: Item) => void;
}) {
  const { setNodeRef, isOver } = useDroppable({ id });
  return (
    <View style={styles.group}>
      {label ? <Text style={styles.groupLabel}>{label}</Text> : null}
      <div
        ref={setNodeRef}
        data-testid="drop-zone"
        data-container-id={id}
        style={{ minHeight: 8, borderRadius: 8, background: isOver ? palette.nowSoft : 'transparent' }}
      >
        <SortableContext items={items.map((i) => i.id)} strategy={verticalListSortingStrategy}>
          {items.length === 0 ? (
            <Text style={[styles.empty, { paddingVertical: 4 }]}>Drop here</Text>
          ) : (
            items.map((item) => (
              <SortableRow key={item.id} item={item} onEdit={onEditItem} onDelete={onDeleteItem} />
            ))
          )}
        </SortableContext>
      </div>
    </View>
  );
}

/**
 * Web itinerary day card: same visual system as the native card, but each row
 * drags (grip handle) instead of using ↑/↓ arrows. Renders one droppable group
 * per part-of-day; while dragging, empty buckets appear as drop targets.
 */
export function WebDayCard({ day, items, dragging, onAddItem, onEditItem, onDeleteItem }: Props) {
  const isIdeas = !day;
  const dayId = day ? day.id : null;
  const dateLabel = day ? formatDayDate(day.date) : null;
  const groups = buildDayGroups(dayId, items, !isIdeas && dragging);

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

      {items.length === 0 && !dragging ? (
        <Text style={styles.empty}>
          {isIdeas ? 'Things you might do — not on a day yet' : 'Nothing planned yet'}
        </Text>
      ) : (
        <View style={styles.groups}>
          {groups.map((g) => (
            <DroppableGroup
              key={g.id}
              id={g.id}
              label={groups.length > 1 ? bucketLabel(g.bucket).toUpperCase() : null}
              items={g.items}
              onEditItem={onEditItem}
              onDeleteItem={onDeleteItem}
            />
          ))}
        </View>
      )}

      <AddItemForm
        isIdeas={isIdeas}
        onAdd={(title, type, bucket) =>
          onAddItem(dayId, title, type, bucket, appendOrderKey(items))
        }
      />
    </View>
  );
}
