import type { BookingCost, Item } from '@/services/items';
import { isTicketedActivity } from './ticket-coverage';

export const bookingCostCategories = ['Stays', 'Flights', 'Other transport', 'Tickets', 'Car rentals'] as const;
type Category = (typeof bookingCostCategories)[number];

type Decimal = { whole: string; fraction: string };
type CurrencyGroup = { digits: number; costs: (Decimal & { category: Category })[] };
type CurrencyTotal = { currency: string; digits: number; total: bigint; categories: Map<Category, bigint> };

export function bookingCostCategory(item: Pick<Item, 'type' | 'booking_state'>): Category | null {
  if (item.booking_state === 'skipped') return null;
  switch (item.type) {
    case 'lodging': return 'Stays';
    case 'flight': return 'Flights';
    case 'transport': return 'Other transport';
    case 'car_rental': return 'Car rentals';
    case 'activity': return isTicketedActivity(item) ? 'Tickets' : null;
    default: return null;
  }
}

function currencyCode(input: string): string | null {
  const code = input.trim().toUpperCase();
  return /^[A-Z]{3}$/.test(code) ? code : null;
}

function currencyDigits(currency: string): number {
  return new Intl.NumberFormat('en', { style: 'currency', currency }).resolvedOptions().maximumFractionDigits ?? 2;
}

function decimalParts(amount: string): Decimal | null {
  const match = /^(\d*)(?:\.(\d*))?$/.exec(amount.trim());
  if (!match || (!match[1] && !match[2])) return null;
  return { whole: match[1] || '0', fraction: (match[2] ?? '').replace(/0+$/, '') };
}

export function bookingCostChanges(amount: string, currency: string, previous?: BookingCost) {
  const value = amount.trim();
  if (!value) {
    return previous?.cost_amount != null ? { patch: { cost_amount: null, cost_currency: null } } : {};
  }

  if (value === previous?.cost_amount?.trim() && currency.trim().toUpperCase() === (previous?.cost_currency ?? '').trim().toUpperCase()) return {};
  const parts = decimalParts(value);
  if (!parts) return { error: 'Enter a non-negative amount, such as 120.50.' };
  const code = currencyCode(currency);
  if (!code) return { error: 'Enter a three-letter currency code, such as USD.' };
  const digits = currencyDigits(code);
  if (parts.fraction.length > digits) {
    return { error: digits === 0 ? `Enter a whole amount for ${code}.` : `Use up to ${digits} decimal places for ${code}.` };
  }

  const decimal = parts.fraction ? `${parts.whole}.${parts.fraction}` : parts.whole;
  return { patch: { cost_amount: decimal, cost_currency: code } };
}

function toUnits(amount: Decimal, digits: number): bigint {
  return BigInt(amount.whole + amount.fraction.padEnd(digits, '0'));
}

export function formatBookingCost(units: bigint, digits: number): string {
  const decimal = units.toString().padStart(digits + 1, '0');
  const decimalPoint = decimal.length - digits;
  const whole = decimal.slice(0, decimalPoint).replace(/\B(?=(\d{3})+(?!\d))/g, ',');
  return digits ? `${whole}.${decimal.slice(decimalPoint)}` : whole;
}

export function recordedBookingCost(item: BookingCost): string | null {
  const code = currencyCode(item.cost_currency ?? '');
  const amount = decimalParts(item.cost_amount ?? '');
  if (!code || !amount) return null;
  const digits = Math.max(currencyDigits(code), amount.fraction.length);
  return `${code} ${formatBookingCost(toUnits(amount, digits), digits)}`;
}

export function bookingCostTotals(items: (BookingCost & Pick<Item, 'type' | 'booking_state'>)[]): CurrencyTotal[] {
  const groups = new Map<string, CurrencyGroup>();
  for (const item of items) {
    const category = bookingCostCategory(item);
    const currency = currencyCode(item.cost_currency ?? '');
    const amount = decimalParts(item.cost_amount ?? '');
    if (!category || !currency || !amount) continue;

    const group = groups.get(currency) ?? { digits: currencyDigits(currency), costs: [] };
    group.digits = Math.max(group.digits, amount.fraction.length);
    group.costs.push({ ...amount, category });
    groups.set(currency, group);
  }

  return [...groups.entries()].sort(([left], [right]) => left.localeCompare(right)).map(([currency, { digits, costs }]) => {
    const categories = new Map<Category, bigint>();
    let total = 0n;
    for (const cost of costs) {
      const units = toUnits(cost, digits);
      total += units;
      categories.set(cost.category, (categories.get(cost.category) ?? 0n) + units);
    }
    return { currency, digits, total, categories };
  });
}
