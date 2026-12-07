import type { Item } from '@/services/items';
import { nextDate, stayCoverage } from './stay-coverage';
const stay = (patch: Partial<Item> = {}): Item => ({ id: 's', trip_id: 't', type: 'lodging', title: 'Hotel', day_id: null, description: null, time_bucket: null, start_time: null, order_key: 'a0', created_at: '', reservation_date: null, booking_state: 'booked', stay_check_in: '2026-10-01', stay_check_out: '2026-10-09', location_text: null, booking: null, ...patch });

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
