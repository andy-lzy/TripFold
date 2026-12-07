import { StayDaySummary } from '@/features/bookings/StayDaySummary';
import { hasFixedSchedule } from '@/features/bookings/fixed-reservation';
import { FixedReservations } from '@/features/bookings/FixedReservations';
import {
  DndContext,
  DragOverlay,
  KeyboardSensor,
  PointerSensor,
  closestCorners,
  pointerWithin,
  useSensor,
  useSensors,
  type CollisionDetection,
  type DragEndEvent,
  type DragStartEvent,
} from '@dnd-kit/core';
import { sortableKeyboardCoordinates } from '@dnd-kit/sortable';
import { useMemo, useState } from 'react';
import { View, Text } from 'react-native';

import type { Item } from '@/services/items';
import { formatTime, typeHue } from '@/features/itinerary/item-display';
import { WebDayCard } from '@/features/itinerary/WebDayCard';
import { resolveDrop, type ItineraryBoardProps } from '@/features/itinerary/drag-model';
import { dayCardStyles as styles } from '@/features/itinerary/day-card-styles';
import { spacing } from '@/theme/tokens';

/**
 * Web itinerary board: drag-to-reorder within a day, across days, and to/from
 * Ideas. Dropping into a different part-of-day sets that bucket and clears any
 * exact time (direct manipulation wins over the time-driven auto-placement).
 */
export function ItineraryBoard({
  days,
  items,
  onAddItem,
  onEditItem,
  onDeleteItem,
  onMoveItem,
}: ItineraryBoardProps) {
  const [activeItem, setActiveItem] = useState<Item | null>(null);

  const sensors = useSensors(
    useSensor(PointerSensor, { activationConstraint: { distance: 5 } }),
    useSensor(KeyboardSensor, { coordinateGetter: sortableKeyboardCoordinates }),
  );

  const itemsById = useMemo(() => {
    const m = new Map<string, Item>();
    items.forEach((it) => m.set(it.id, it));
    return m;
  }, [items]);

  /**
   * Every day group is a droppable that *encloses* its rows, so plain
   * closestCorners kept resolving to the group instead of the row under the
   * cursor. `over` was then always a container, which made resolveDrop treat a
   * within-day drag as "append to the end" — and a no-op when the row was
   * already last, i.e. dragging a row upward did nothing at all.
   *
   * Prefer the row under the pointer, and fall back to the enclosing container
   * so empty buckets and empty days are still valid drop targets. Container ids
   * carry '::' (see containerId); item ids are plain uuids.
   */
  const collisionDetection: CollisionDetection = (args) => {
    // pointerWithin is the most precise for a mouse, but it needs pointer
    // coordinates — a keyboard drag has none, and leading with it left `over`
    // null for the whole gesture, so arrow keys moved nothing.
    const pointer = args.pointerCoordinates ? pointerWithin(args) : [];
    const collisions = pointer.length > 0 ? pointer : closestCorners(args);
    const row = collisions.find((c) => !String(c.id).includes('::'));
    return row ? [row] : collisions;
  };

  const onDragStart = (e: DragStartEvent) => {
    setActiveItem(itemsById.get(e.active.id as string) ?? null);
  };

  const onDragEnd = (e: DragEndEvent) => {
    setActiveItem(null);
    const { active, over } = e;
    // All drop resolution lives in resolveDrop (drag-model.ts) so it can be
    // unit-tested without a browser; this handler only adapts dnd-kit's event.
    const resolved = resolveDrop({
      days,
      items: items.filter((it) => !hasFixedSchedule(it)),
      activeId: active.id as string,
      overId: (over?.id as string | undefined) ?? null,
      overIndex: (over?.data.current?.sortable?.index as number | undefined) ?? null,
    });
    if (!resolved) return;
    onMoveItem(resolved.item, resolved.patch);
  };

  return (
    <DndContext
      sensors={sensors}
      collisionDetection={collisionDetection}
      onDragStart={onDragStart}
      onDragEnd={onDragEnd}
      onDragCancel={() => setActiveItem(null)}
    >
      <View style={{ gap: spacing.sm }}>
        <WebDayCard
          day={null}
          items={items.filter((it) => !hasFixedSchedule(it) && it.day_id === null)}
          dragging={!!activeItem}
          onAddItem={onAddItem}
          onEditItem={onEditItem}
          onDeleteItem={onDeleteItem}
        />
        <FixedReservations items={items} days={days} onOpen={onEditItem} />
        {days.map((d) => (
          <View key={d.id}>
            <WebDayCard
              day={d}
              items={items.filter((it) => !hasFixedSchedule(it) && it.day_id === d.id)}
              dragging={!!activeItem}
              onAddItem={onAddItem}
              onEditItem={onEditItem}
              onDeleteItem={onDeleteItem}
            />
            <FixedReservations items={items} days={days} date={d.date} onOpen={onEditItem} />
            <StayDaySummary date={d.date} items={items} onOpen={onEditItem} />
          </View>
        ))}
      </View>

      <DragOverlay>
        {activeItem ? (
          <View style={[styles.item, styles.dragOverlay]}>
            <View style={styles.handle}>
              <Text style={styles.handleText}>⠿</Text>
            </View>
            <View style={styles.itemBody}>
              <View style={[styles.dot, { backgroundColor: typeHue(activeItem.type) }]} />
              {formatTime(activeItem.start_time) ? (
                <Text style={styles.time}>{formatTime(activeItem.start_time)}</Text>
              ) : null}
              <Text style={styles.itemTitle} numberOfLines={2}>
                {activeItem.title}
              </Text>
            </View>
          </View>
        ) : null}
      </DragOverlay>
    </DndContext>
  );
}
