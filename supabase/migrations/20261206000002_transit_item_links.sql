alter table public.itinerary_items
  add column transit_leg text,
  add constraint itinerary_items_transit_leg_valid check (
    transit_leg is null or (type in ('flight', 'transport') and transit_leg in ('outbound', 'return'))
  );
