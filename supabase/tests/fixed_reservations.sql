begin;
insert into auth.users(id) values ('30000000-0000-0000-0000-000000000001');
set local role authenticated;
select set_config('request.jwt.claim.sub','30000000-0000-0000-0000-000000000001',true);
select set_config('test.trip_id',(public.create_trip('Fixed reservation',null,'2026-10-01','2026-10-03')).id::text,true);
select count(*) from public.ensure_trip_days(current_setting('test.trip_id')::uuid);
insert into public.itinerary_items(trip_id,day_id,type,title,order_key,booking_state,reservation_date,start_time)
select trip_id,id,'flight','Fixed flight','a0','booked','2026-10-03','09:30' from public.trip_days
where trip_id=current_setting('test.trip_id')::uuid and day_number=3;
update public.trips set start_date='2026-11-01',end_date='2026-11-02' where id=current_setting('test.trip_id')::uuid;
select count(*) from public.ensure_trip_days(current_setting('test.trip_id')::uuid);
do $$ begin
  if not exists(select 1 from public.itinerary_items where trip_id=current_setting('test.trip_id')::uuid and reservation_date='2026-10-03' and start_time='09:30' and day_id is null) then
    raise exception 'Trimming the trip lost or moved the reservation';
  end if;
  begin
    update public.itinerary_items set reservation_date='infinity' where trip_id=current_setting('test.trip_id')::uuid;
    raise exception 'Invalid reservation date accepted';
  exception when check_violation then null; end;
end $$;
rollback;
