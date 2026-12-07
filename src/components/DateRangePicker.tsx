import { useMemo, useState } from 'react';
import { Modal, Pressable, StyleSheet, Text, View } from 'react-native';

import { fonts, palette, radii, spacing } from '@/theme/tokens';

/**
 * Dependency-free date range picker. Values are 'YYYY-MM-DD' strings (matching
 * trips.start_date/end_date) so the field slots straight into the existing form
 * state. A tap opens a month-grid calendar; range endpoints get an ink circle,
 * days between get a soft tint. Dates stay optional — Clear wipes the range.
 */

const MONTHS_LONG = [
  'January', 'February', 'March', 'April', 'May', 'June',
  'July', 'August', 'September', 'October', 'November', 'December',
];
const MONTHS_SHORT = [
  'Jan', 'Feb', 'Mar', 'Apr', 'May', 'Jun', 'Jul', 'Aug', 'Sep', 'Oct', 'Nov', 'Dec',
];
const WEEKDAYS = ['S', 'M', 'T', 'W', 'T', 'F', 'S'];

const pad = (n: number) => (n < 10 ? `0${n}` : `${n}`);
const keyOf = (y: number, m: number, d: number) => `${y}-${pad(m + 1)}-${pad(d)}`;
const parseKey = (k: string) => {
  const [y, m, d] = k.split('-').map(Number);
  return { y, m: m - 1, d };
};
const daysInMonth = (y: number, m: number) => new Date(y, m + 1, 0).getDate();
const firstWeekday = (y: number, m: number) => new Date(y, m, 1).getDay();

function fmtShort(key: string): string {
  const { m, d } = parseKey(key);
  return `${MONTHS_SHORT[m]} ${d}`;
}

/** "Sep 12", "Sep 12 – 20", "Sep 28 – Oct 3". */
function fmtRange(start: string, end: string | null): string {
  if (!end || end === start) return fmtShort(start);
  const s = parseKey(start);
  const e = parseKey(end);
  // Same month AND year — a Sep 2026 → Sep 2027 range must not collapse to "Sep 12 – 3".
  const right = s.m === e.m && s.y === e.y ? `${e.d}` : fmtShort(end);
  return `${fmtShort(start)} – ${right}`;
}

function inclusiveDays(start: string, end: string): number {
  const s = parseKey(start);
  const e = parseKey(end);
  const ms = new Date(e.y, e.m, e.d).getTime() - new Date(s.y, s.m, s.d).getTime();
  return Math.round(ms / 86_400_000) + 1;
}

type Props = {
  start: string | null;
  end: string | null;
  onChange: (start: string | null, end: string | null) => void;
  placeholder?: string;
  nights?: boolean;
  singleDate?: boolean;
  accessibilityLabel?: string;
  referenceDate?: string | null;
  disabled?: boolean;
};

export function DateRangeField({ start, end, onChange, placeholder = 'Add dates', nights = false, singleDate = false, accessibilityLabel = 'Trip dates', referenceDate = null, disabled = false }: Props) {
  const [open, setOpen] = useState(false);

  const label = start ? fmtRange(start, end) : null;
  // Inclusive day count, matching the trip hero (dayCount in trip-display.ts):
  // a single-day range is "1 DAY", not blank.
  const days = start ? inclusiveDays(start, end ?? start) - (nights ? 1 : 0) : null;

  return (
    <>
      <Pressable accessibilityRole="button" accessibilityLabel={accessibilityLabel} disabled={disabled} style={styles.field} onPress={() => setOpen(true)}>
        <Text style={[styles.fieldText, !label && styles.fieldPlaceholder]}>
          {label ?? placeholder}
        </Text>
        {days && !singleDate ? (
          <Text style={styles.fieldMeta}>
            {days} {nights ? (days === 1 ? 'NIGHT' : 'NIGHTS') : (days === 1 ? 'DAY' : 'DAYS')}
          </Text>
        ) : null}
      </Pressable>

      <CalendarModal
        visible={open}
        singleDate={singleDate}
        start={start}
        end={end}
        referenceDate={referenceDate}
        onClose={() => setOpen(false)}
        onConfirm={(s, e) => {
          onChange(s, e);
          setOpen(false);
        }}
      />
    </>
  );
}

function CalendarModal({
  visible,
  singleDate,
  start,
  end,
  referenceDate,
  onClose,
  onConfirm,
}: {
  visible: boolean;
  singleDate: boolean;
  start: string | null;
  end: string | null;
  referenceDate: string | null;
  onClose: () => void;
  onConfirm: (start: string | null, end: string | null) => void;
}) {
  // Draft selection, committed on Done; backdrop/Cancel discards.
  const [draftStart, setDraftStart] = useState<string | null>(start);
  const [draftEnd, setDraftEnd] = useState<string | null>(end);
  const focusDate = start ?? referenceDate;
  const initial = focusDate ? parseKey(focusDate) : null;
  const now = new Date();
  const [view, setView] = useState({
    y: initial?.y ?? now.getFullYear(),
    m: initial?.m ?? now.getMonth(),
  });

  // Reset the draft each time the sheet opens so it mirrors the field.
  const openKey = `${visible}`;
  const [seen, setSeen] = useState(openKey);
  if (openKey !== seen) {
    setSeen(openKey);
    if (visible) {
      setDraftStart(start);
      setDraftEnd(end);
      setView({ y: initial?.y ?? now.getFullYear(), m: initial?.m ?? now.getMonth() });
    }
  }

  const todayKey = keyOf(now.getFullYear(), now.getMonth(), now.getDate());

  const cells = useMemo(() => {
    const lead = firstWeekday(view.y, view.m);
    const total = daysInMonth(view.y, view.m);
    const out: (string | null)[] = [];
    for (let i = 0; i < lead; i++) out.push(null);
    for (let d = 1; d <= total; d++) out.push(keyOf(view.y, view.m, d));
    while (out.length % 7 !== 0) out.push(null);
    return out;
  }, [view]);

  const pick = (key: string) => {
    if (singleDate) { setDraftStart(key); setDraftEnd(key); return; }
    if (!draftStart || (draftStart && draftEnd)) {
      setDraftStart(key);
      setDraftEnd(null);
    } else if (key < draftStart) {
      setDraftStart(key);
    } else {
      setDraftEnd(key);
    }
  };

  const shiftMonth = (delta: number) => {
    setView((v) => {
      const m = v.m + delta;
      return { y: v.y + Math.floor(m / 12), m: ((m % 12) + 12) % 12 };
    });
  };

  return (
    <Modal visible={visible} transparent animationType="fade" onRequestClose={onClose}>
      <Pressable style={styles.backdrop} onPress={onClose} aria-hidden={!visible} disabled={!visible}>
        <Pressable style={styles.card} onPress={() => {}} disabled={!visible}>
          <View style={styles.navRow}>
            <Pressable onPress={() => shiftMonth(-1)} hitSlop={10} style={styles.navBtn} disabled={!visible}>
              <Text style={styles.navText}>‹</Text>
            </Pressable>
            <Text style={styles.monthLabel}>
              {MONTHS_LONG[view.m]} {view.y}
            </Text>
            <Pressable onPress={() => shiftMonth(1)} hitSlop={10} style={styles.navBtn} disabled={!visible}>
              <Text style={styles.navText}>›</Text>
            </Pressable>
          </View>

          <View style={styles.weekRow}>
            {WEEKDAYS.map((w, i) => (
              <Text key={i} style={styles.weekday}>
                {w}
              </Text>
            ))}
          </View>

          <View style={styles.grid}>
            {cells.map((key, i) => {
              if (!key) return <View key={i} style={styles.cell} />;
              const isStart = key === draftStart;
              const isEnd = key === draftEnd;
              const isEndpoint = isStart || isEnd;
              const inRange =
                draftStart && draftEnd && key > draftStart && key < draftEnd;
              const isToday = key === todayKey;
              const { d } = parseKey(key);
              return (
                <Pressable key={i} accessibilityRole="button" accessibilityLabel={`Select ${key}`} style={styles.cell} onPress={() => pick(key)} disabled={!visible}>
                  <View
                    style={[
                      styles.dayInner,
                      inRange && styles.dayInRange,
                      isEndpoint && styles.dayEndpoint,
                    ]}
                  >
                    <Text
                      style={[
                        styles.dayText,
                        isEndpoint && styles.dayTextEndpoint,
                        isToday && !isEndpoint && styles.dayToday,
                      ]}
                    >
                      {d}
                    </Text>
                  </View>
                </Pressable>
              );
            })}
          </View>

          <View style={styles.actions}>
            <Pressable
              onPress={() => {
                setDraftStart(null);
                setDraftEnd(null);
              }}
              hitSlop={8}
              disabled={!visible}
            >
              <Text style={styles.clear}>Clear</Text>
            </Pressable>
            <View style={styles.rightActions}>
              <Pressable onPress={onClose} hitSlop={8} disabled={!visible}>
                <Text style={styles.cancel}>Cancel</Text>
              </Pressable>
              <Pressable
                onPress={() => onConfirm(draftStart, draftStart ? draftEnd : null)}
                style={styles.doneBtn}
                hitSlop={8}
                disabled={!visible}
              >
                <Text style={styles.doneText}>Done</Text>
              </Pressable>
            </View>
          </View>
        </Pressable>
      </Pressable>
    </Modal>
  );
}

const styles = StyleSheet.create({
  field: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    backgroundColor: palette.card,
    borderWidth: 1,
    borderColor: palette.line,
    borderRadius: radii.card,
    paddingHorizontal: spacing.lg,
    paddingVertical: 15,
  },
  fieldText: { fontSize: 16, color: palette.ink },
  fieldPlaceholder: { color: palette.muted },
  fieldMeta: { fontFamily: fonts.mono, fontSize: 11, letterSpacing: 1, color: palette.muted },
  backdrop: {
    flex: 1,
    backgroundColor: 'rgba(12,17,32,0.45)',
    alignItems: 'center',
    justifyContent: 'center',
    padding: spacing.xl,
  },
  card: {
    width: '100%',
    maxWidth: 360,
    backgroundColor: palette.card,
    borderRadius: radii.card,
    padding: spacing.lg,
  },
  navRow: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    marginBottom: spacing.md,
  },
  navBtn: { paddingHorizontal: spacing.md, paddingVertical: 2 },
  navText: { fontSize: 26, color: palette.ink, lineHeight: 28 },
  monthLabel: { fontFamily: fonts.display, fontSize: 18, fontWeight: '600', color: palette.ink },
  weekRow: { flexDirection: 'row', marginBottom: 4 },
  weekday: {
    flex: 1,
    textAlign: 'center',
    fontFamily: fonts.mono,
    fontSize: 10,
    letterSpacing: 0.5,
    color: palette.muted,
  },
  grid: { flexDirection: 'row', flexWrap: 'wrap' },
  cell: { width: `${100 / 7}%`, aspectRatio: 1, alignItems: 'center', justifyContent: 'center' },
  dayInner: {
    width: 38,
    height: 38,
    alignItems: 'center',
    justifyContent: 'center',
    borderRadius: 19,
  },
  dayInRange: { backgroundColor: palette.nowSoft, borderRadius: 8, width: '100%' },
  dayEndpoint: { backgroundColor: palette.ink },
  dayText: { fontSize: 15, color: palette.ink },
  dayTextEndpoint: { color: '#fff', fontWeight: '700' },
  dayToday: { fontWeight: '700', color: palette.now },
  actions: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    marginTop: spacing.md,
  },
  clear: { fontSize: 14, color: palette.muted, fontWeight: '600' },
  rightActions: { flexDirection: 'row', alignItems: 'center', gap: spacing.lg },
  cancel: { fontSize: 14, color: palette.muted },
  doneBtn: {
    backgroundColor: palette.ink,
    borderRadius: radii.pill,
    paddingHorizontal: spacing.lg,
    paddingVertical: 9,
  },
  doneText: { fontSize: 14, fontWeight: '700', color: '#fff' },
});
