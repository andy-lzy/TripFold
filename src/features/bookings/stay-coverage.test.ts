import type { Item } from '@/services/items';
import { nextDate, stayCoverage } from './stay-coverage';
const stay = (patch: Partial<Item> = {}): Item => ({
  id: 's', trip_id: 't', type: 'lodging', title: 'Hotel', day_id: null, description: null, time_bucket: null,
  start_time: null, order_key: 'a0', created_at: '', reservation_date: null, transit_leg: null, booking_state: 'booked',
  stay_check_in: '2026-10-01', stay_check_out: '2026-10-09', location_text: null, end_location_text: null,
  end_time: null, arrival_date: null, departure_timezone: null, arrival_timezone: null, booking: null,
  cost_amount: null, cost_currency: null, ...patch,
});

const overnight = (patch: Partial<Item> = {}): Item => stay({
  id: 'red-eye', type: 'flight', title: 'Red-eye', stay_check_in: null, stay_check_out: null,
  reservation_date: '2026-10-01', start_time: '23:00:00', departure_timezone: 'America/Los_Angeles',
  arrival_date: '2026-10-02', end_time: '07:15:00', arrival_timezone: 'America/New_York', ...patch,
});

test('ten days need nine nights; checkout is exclusive', () => {
  const result = stayCoverage('2026-10-01', '2026-10-10', [stay()], [])!;
  expect(result.covered).toBe(8);
  expect(result.gaps.map(n => n.date)).toEqual(['2026-10-09']);
});
test('overlaps count once and unbooked codes do not cover nights', () => {
  const result = stayCoverage('2026-10-01', '2026-10-10', [stay(), stay(), stay({ booking_state: 'needed', stay_check_out: '2026-10-10', booking: { confirmation: 'ABC' } })], [])!;
  expect(result.covered).toBe(8);
  expect(result.nights[0].stays).toHaveLength(2);
});
test('explicit exemptions remove gaps, booked stays take precedence', () => {
  const overrides = ['2026-10-01', '2026-10-09'].map(night => ({ trip_id: 't', night, reason: 'Friends' }));
  const result = stayCoverage('2026-10-01', '2026-10-10', [stay()], overrides)!;
  expect(result.exempt).toBe(1);
  expect(result.covered).toBe(8);
  expect(result.gaps).toEqual([]);
});
test('trip moves do not move stays, regardless of attached day', () => {
  expect(stayCoverage('2026-11-01', '2026-11-03', [stay({ day_id: 'day1' })], [])!.covered).toBe(0);
});
test('TBD, invalid dates and day trips', () => {
  expect(stayCoverage(null, null, [], [])).toBeNull();
  expect(stayCoverage('2026-02-30', '2026-03-05', [], [])).toBeNull();
  expect(stayCoverage('2026-10-10', '2026-10-01', [], [])).toBeNull();
  expect(stayCoverage('2026-10-01', '2026-10-01', [], [])!.nights).toEqual([]);
});
test('calendar arithmetic survives DST, leap years and year rollover', () => {
  expect(nextDate('2028-02-28')).toBe('2028-02-29');
  expect(nextDate('2026-12-31')).toBe('2027-01-01');
  expect(stayCoverage('2026-10-31', '2026-11-03', [], [])!.nights).toHaveLength(3);
});

test('booked cross-zone travel covers only the matching trip night, with attribution', () => {
  const flight = overnight();
  const result = stayCoverage('2026-10-01', '2026-10-03', [flight], [])!;
  expect(result.covered).toBe(1);
  expect(result.gaps.map(n => n.date)).toEqual(['2026-10-02']);
  expect(result.nights[0]).toMatchObject({ transit: [flight], status: 'covered' });
  expect(stayCoverage('2026-10-02', '2026-10-03', [flight], [])!.covered).toBe(0);
});

test('a booked stay and booked transit count once and retain the no-stay override', () => {
  const override = { trip_id: 't', night: '2026-10-01', reason: 'Friends' };
  const result = stayCoverage('2026-10-01', '2026-10-02', [stay(), overnight()], [override])!;
  expect(result).toMatchObject({ covered: 1, exempt: 0, gaps: [] });
  expect(result.nights[0]).toMatchObject({ stays: [stay()], transit: [overnight()], override });
});

test.each<Partial<Item>>([
  { booking_state: 'needed', booking: { confirmation: 'CODE' } },
  { departure_timezone: null },
  { arrival_timezone: 'Invalid/Zone' },
  { arrival_date: '2026-10-01' },
  { type: 'transport', departure_timezone: 'America/New_York', end_time: '00:10:00' },
  { start_time: '23:30:00' }, // 02:30 at the destination, after the window started
])('leaves the gap when the transport record is insufficient: %j', (patch) => {
  expect(stayCoverage('2026-10-01', '2026-10-02', [overnight(patch)], [])!.covered).toBe(0);
});

test('a repeated departure hour at the fall clock change is not assumed to denote one instant', () => {
  const flight = overnight({
    reservation_date: '2026-11-01', start_time: '01:30:00', departure_timezone: 'America/New_York',
    arrival_date: '2026-11-02', end_time: '07:00:00', arrival_timezone: 'America/New_York',
  });
  expect(stayCoverage('2026-11-01', '2026-11-02', [flight], [])!.covered).toBe(0);
});
