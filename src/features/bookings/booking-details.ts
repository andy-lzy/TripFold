import type { Item } from '@/services/items';
import { isTicketedActivity } from './ticket-coverage';
import { isTransitType } from './transit-coverage';

export function bookingDetailsKind(item: Pick<Item, 'type' | 'booking_state'>) {
  if (isTransitType(item.type)) return item.type;
  if (item.type === 'car_rental') return 'rental';
  if (item.type === 'lodging') return 'stay';
  return isTicketedActivity(item) ? 'ticket' : null;
}

export function bookingDetailsActionLabel(item: Pick<Item, 'type' | 'booking_state' | 'title'>): string | undefined {
  const kind = bookingDetailsKind(item);
  if (kind === 'ticket') return `View ticket for ${item.title}`;
  if (kind === 'rental') return `View car rental ${item.title}`;
  return kind ? `View ${kind} ${item.title}` : undefined;
}
