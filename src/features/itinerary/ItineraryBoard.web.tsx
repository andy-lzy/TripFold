import {
  DndContext,
  DragOverlay,
  KeyboardSensor,
  PointerSensor,
  closestCorners,
  useSensor,
  useSensors,
  type DragEndEvent,
  type DragStartEvent,
} from '@dnd-kit/core';
import { arrayMove, sortableKeyboardCoordinates } from '@dnd-kit/sortable';
import { generateKeyBetween } from 'fractional-indexing';
import { useMemo, useState } from 'react';
import { View, Text } from 'react-native';

import type { Item } from '@/services/items';
import { formatTime, typeHue } from '@/features/itinerary/item-display';
import { WebDayCard } from '@/features/itinerary/WebDayCard';
import {
  buildDayGroups,
  parseContainerId,
  type Group,
  type ItineraryBoardProps,
} from '@/features/itinerary/drag-model';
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

  // Every droppable group across Ideas + all days (empty buckets included so
  // they can receive a drop). Rebuilt from the cache on each render.
  const groups = useMemo<Group[]>(() => {
    const ideas = items.filter((it) => it.day_id === null);
    const all: Group[] = [...buildDayGroups(null, ideas, false)];
    days.forEach((d) => {
      all.push(...buildDayGroups(d.id, items.filter((it) => it.day_id === d.id), true));
    });
    return all;
  }, [days, items]);

  const containerOfItem = (id: string) => groups.find((g) => g.items.some((i) => i.id === id))?.id;
  const isContainer = (id: string) => groups.some((g) => g.id === id);
  const groupItems = (id: string) => groups.find((g) => g.id === id)?.items ?? [];

  const onDragStart = (e: DragStartEvent) => {
    setActiveItem(itemsById.get(e.active.id as string) ?? null);
  };

  const onDragEnd = (e: DragEndEvent) => {
    setActiveItem(null);
    const { active, over } = e;
    if (!over) return;
    const activeId = active.id as string;
    const item = itemsById.get(activeId);
    if (!item) return;

    const fromContainer = containerOfItem(activeId);
    if (!fromContainer) return;

    const overId = over.id as string;
    const toContainer = isContainer(overId) ? overId : containerOfItem(overId) ?? fromContainer;
    const overIndex = isContainer(overId)
      ? null
      : ((over.data.current?.sortable?.index as number | undefined) ?? null);

    const target = groupItems(toContainer);
    let reordered: Item[];
    if (fromContainer === toContainer) {
      const oldIndex = target.findIndex((i) => i.id === activeId);
      const newIndex = overIndex == null ? target.length - 1 : overIndex;
      if (oldIndex === -1 || oldIndex === newIndex) return; // no move
      reordered = arrayMove(target, oldIndex, newIndex);
    } else {
      const insertAt = overIndex == null ? target.length : overIndex;
      reordered = [...target.slice(0, insertAt), item, ...target.slice(insertAt)];
    }

    const idx = reordered.findIndex((i) => i.id === activeId);
    const prev = reordered[idx - 1] ?? null;
    const next = reordered[idx + 1] ?? null;
    const order_key = generateKeyBetween(prev?.order_key ?? null, next?.order_key ?? null);

    const { dayId, bucket } = parseContainerId(toContainer);
    const clearTime = item.time_bucket !== bucket; // cross-bucket → drop the exact time
    onMoveItem(item, {
      day_id: dayId,
      time_bucket: bucket,
      start_time: clearTime ? null : item.start_time,
      order_key,
    });
  };

  return (
    <DndContext
      sensors={sensors}
      collisionDetection={closestCorners}
      onDragStart={onDragStart}
      onDragEnd={onDragEnd}
      onDragCancel={() => setActiveItem(null)}
    >
      <View style={{ gap: spacing.sm }}>
        <WebDayCard
          day={null}
          items={items.filter((it) => it.day_id === null)}
          dragging={!!activeItem}
          onAddItem={onAddItem}
          onEditItem={onEditItem}
          onDeleteItem={onDeleteItem}
        />
        {days.map((d) => (
          <WebDayCard
            key={d.id}
            day={d}
            items={items.filter((it) => it.day_id === d.id)}
            dragging={!!activeItem}
            onAddItem={onAddItem}
            onEditItem={onEditItem}
            onDeleteItem={onDeleteItem}
          />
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
