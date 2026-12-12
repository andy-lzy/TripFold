/** Calendar arithmetic in UTC avoids DST and device-timezone shifts. */
export function validDate(value: string | null): value is string {
  if (!value || !/^\d{4}-\d{2}-\d{2}$/.test(value)) return false;
  const time = Date.parse(`${value}T00:00:00Z`);
  return Number.isFinite(time) && new Date(time).toISOString().slice(0, 10) === value;
}

export function nextDate(date: string): string {
  return new Date(Date.parse(`${date}T00:00:00Z`) + 86_400_000).toISOString().slice(0, 10);
}

export function zoneFormat(timeZone: string): Intl.DateTimeFormat {
  return new Intl.DateTimeFormat('en', {
    timeZone, calendar: 'iso8601', numberingSystem: 'latn', hourCycle: 'h23',
    year: 'numeric', month: '2-digit', day: '2-digit', hour: '2-digit', minute: '2-digit', second: '2-digit',
  });
}

function wallTimeAsUtc(instant: number, format: Intl.DateTimeFormat): number {
  const fields = Object.fromEntries(format.formatToParts(instant).map(({ type, value }) => [type, value]));
  return Date.parse(`${fields.year.padStart(4, '0')}-${fields.month}-${fields.day}T${fields.hour}:${fields.minute}:${fields.second}Z`);
}

export function resolveLocalTime(date: string, time: string, format: Intl.DateTimeFormat): number | null {
  if (!/^(?:[01]\d|2[0-3]):[0-5]\d(?::[0-5]\d(?:\.\d{1,6})?)?$/.test(time)) return null;
  const wall = Date.parse(`${date}T${time}Z`);
  if (!Number.isFinite(wall)) return null;
  const seconds = Math.floor(wall / 1000) * 1000;
  const matches = new Set<number>();
  // Probe offsets on both sides of a local clock change, then round-trip them.
  // A skipped clock time or a repeated hour is insufficient evidence.
  for (const probe of [seconds - 86_400_000, seconds, seconds + 86_400_000]) {
    const candidate = seconds - (wallTimeAsUtc(probe, format) - probe);
    if (Number.isFinite(candidate) && wallTimeAsUtc(candidate, format) === seconds) matches.add(candidate);
  }
  return matches.size === 1 ? matches.values().next().value! + (wall - seconds) : null;
}
