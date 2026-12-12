import type { TripDay } from '@/services/days';
import { pastedSourceLines, previewAssignedPlan, previewPastedPlan } from './pasted-plan';

const days: TripDay[] = [
  { id: 'first', date: '2026-11-01', day_number: 1, trip_id: 'trip', title: null, notes: null },
  { id: 'second', date: '2026-11-02', day_number: 2, trip_id: 'trip', title: null, notes: null },
];

test('only recognized date headings place activities, keeping other text in Ideas', () => {
  expect(previewPastedPlan([
    'Packing reminder', '## 2026-11-01', '- Museum', '2. Walk', '## 2026-11-06', '- Train notes',
    '2026-11-02:', 'Cafe', '### Extra ideas', '* Ferry',
  ].join('\r\n'), days)).toEqual([
    { title: 'Packing reminder', day: null },
    { title: 'Museum', day: { id: 'first', date: '2026-11-01' } },
    { title: 'Walk', day: { id: 'first', date: '2026-11-01' } },
    { title: '## 2026-11-06', day: null },
    { title: '- Train notes', day: null },
    { title: 'Cafe', day: { id: 'second', date: '2026-11-02' } },
    { title: '### Extra ideas', day: null },
    { title: '* Ferry', day: null },
  ]);
});

test('preserves unused headings and handles plans without dates', () => {
  expect(previewPastedPlan(' \n\t\n', days)).toEqual([]);
  expect(previewPastedPlan('## 2026-11-01\n2026-11-02', days)).toEqual([
    { title: '## 2026-11-01', day: null }, { title: '2026-11-02', day: null },
  ]);
  expect(previewPastedPlan('## 2026-11-01\n- Museum', [])).toEqual([
    { title: '## 2026-11-01', day: null }, { title: '- Museum', day: null },
  ]);
});

test('model assignments keep the original text and leave conflicting or invalid lines in Ideas', () => {
  const lines = pastedSourceLines('Sunday: visit the museum\n  \nMonday: bakery\r\nTable reservation reminder\nAsk about parking');
  expect(previewAssignedPlan(lines, days, [
    { line: 1, date: '2026-11-01', title: 'A fabricated title' },
    { line: 2, date: '2026-11-02' }, { line: 2, date: '2026-11-01' },
    { line: 3, date: '2026-11-09' }, { line: 7, date: '2026-11-02' },
  ])).toEqual([
    { title: 'Sunday: visit the museum', day: { id: 'first', date: '2026-11-01' } },
    { title: 'Monday: bakery', day: null },
    { title: 'Table reservation reminder', day: null },
    { title: 'Ask about parking', day: null },
  ]);
});

test('ticket suggestions require literal source data and an unambiguous assignment', () => {
  const date = days[0].date;
  const source = 'Museum entry ticket MUSEUM42, USD 25.50.';
  const ticket = { title: 'Museum entry', confirmation: 'MUSEUM42', amount: '25.50', currency: 'USD' };
  const projected = { title: source, day: { id: 'first', date } };
  expect(previewAssignedPlan([source], days, [{ line: 1, date, ticket }])).toEqual([
    { ...projected, ticket: { title: 'Museum entry', confirmation: 'MUSEUM42', cost_amount: '25.5', cost_currency: 'USD' } },
  ]);
  expect(previewAssignedPlan([source], days, [{ line: 1, date, ticket: { ...ticket, amount: '25' } }])).toEqual([
    { ...projected, ticket: { title: 'Museum entry', confirmation: 'MUSEUM42', cost_amount: null, cost_currency: null } },
  ]);
  expect(previewAssignedPlan([source], days, [{ line: 1, date, ticket: { ...ticket, confirmation: 'OTHER55' } }])).toEqual([projected]);
  expect(previewAssignedPlan([source], days, [{ line: 1, date, ticket: { ...ticket, confirmation: 'MUSEUM4' } }])).toEqual([projected]);
  expect(previewAssignedPlan([source], days, [{ line: 1, date, ticket: { ...ticket, title: 'Invented exhibit' } }])).toEqual([projected]);
  expect(previewAssignedPlan([source], days, [{ line: 1, date, ticket }, { line: 1, date }])).toEqual([projected]);
  expect(previewAssignedPlan([source], days, [{ line: 1, date: '2026-11-09', ticket }])).toEqual([{ ...projected, day: null }]);
});
