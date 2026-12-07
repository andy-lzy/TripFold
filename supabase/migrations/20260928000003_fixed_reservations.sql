-- Reservation dates are independent of movable/regenerated trip-day rows.
alter table public.itinerary_items add column reservation_date date
  check (reservation_date is null or isfinite(reservation_date));

-- Preserve the known date of existing booked non-stay items; never invent dates.
update public.itinerary_items i set reservation_date = d.date
from public.trip_days d
where i.day_id = d.id and i.type <> 'lodging'
  and i.booking_state in ('booked', 'confirmed') and d.date is not null;
