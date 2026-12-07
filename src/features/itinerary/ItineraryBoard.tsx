import { StayDaySummary } from '@/features/bookings/StayDaySummary';
import { hasFixedSchedule } from '@/features/bookings/fixed-reservation';
import { FixedReservations } from '@/features/bookings/FixedReservations';
import { View } from 'react-native';

import { DayCard } from '@/features/itinerary/DayCard';
import type { ItineraryBoardProps } from '@/features/itinerary/drag-model';
import { spacing } from '@/theme/tokens';

/**
 * Native itinerary board: Ideas above Day 1, then the days. Reorder is the ↑/↓
 * arrows on each row (the web variant, ItineraryBoard.web.tsx, swaps in drag).
 */
export function ItineraryBoard({
  days,
  items,
  onAddItem,
  onEditItem,
  onDeleteItem,
  onReorder,
}: ItineraryBoardProps) {
  return (
    <View style={{ gap: spacing.sm }}>
      <DayCard
        day={null}
        items={items.filter((it) => !hasFixedSchedule(it) && it.day_id === null)}
        onAddItem={onAddItem}
        onEditItem={onEditItem}
        onDeleteItem={onDeleteItem}
        onReorder={onReorder}
      />
      <FixedReservations items={items} days={days} onOpen={onEditItem} />
      {days.map((d) => (
        <View key={d.id}>
          <DayCard
            day={d}
            items={items.filter((it) => !hasFixedSchedule(it) && it.day_id === d.id)}
            onAddItem={onAddItem}
            onEditItem={onEditItem}
            onDeleteItem={onDeleteItem}
            onReorder={onReorder}
          />
          <FixedReservations items={items} days={days} date={d.date} onOpen={onEditItem} />
          <StayDaySummary date={d.date} items={items} onOpen={onEditItem} />
        </View>
      ))}
    </View>
  );
}
