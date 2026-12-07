import { useState } from 'react';
import { Pressable, StyleSheet, Text, View } from 'react-native';
import type { Item } from '@/services/items';
import type { Trip } from '@/services/trips';
import type { StayOverride } from '@/services/stay-overrides';
import { fonts, palette, radii, spacing } from '@/theme/tokens';
import { isDatedStay, stayCoverage, stayStatus } from './stay-coverage';
import type { StayRequest } from './StaySheet';

type Props = {
  trip: Trip; items: Item[]; overrides: StayOverride[];
  onOpen: (request: StayRequest) => void;
  onEditTransit: (item: Item) => void;
  onOverride: (night: string, reason: string | null) => Promise<void>;
};

export function StayBookings({ trip, items, overrides, onOpen, onEditTransit, onOverride }: Props) {
  const coverage = stayCoverage(trip.start_date, trip.end_date, items, overrides);
  const stays = items.filter((i) => i.type === 'lodging');
  const [expanded, setExpanded] = useState(false);
  const [pending, setPending] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const changeOverride = async (date: string, reason: string | null) => {
    setError(null); setPending(true);
    try { await onOverride(date, reason); }
    catch { setError('Could not update this night. Please try again.'); }
    finally { setPending(false); }
  };
  const needs = coverage ? coverage.nights.length - coverage.exempt : 0;
  return <View style={s.container}>
    <View style={s.header}>
      <View style={{ flex: 1, gap: 4 }}><Text style={s.eyebrow}>STAYS</Text><Text style={s.title}>A place for every night</Text></View>
      <Pressable accessibilityRole="button" onPress={() => onOpen({ date: trip.start_date ?? undefined })} style={s.button}><Text style={s.buttonText}>Add stay</Text></Pressable>
    </View>
    {!coverage ? <Text style={s.body}>Add trip dates to see your night coverage. You can record stays now.</Text> : coverage.nights.length === 0 ? <Text style={s.body}>No overnight stay needed for this day trip.</Text> : <>
      <Text accessibilityRole="header" style={s.total}>{coverage.covered} of {needs} nights covered</Text>
      {coverage.exempt > 0 && <Text style={s.muted}>{coverage.exempt} {coverage.exempt === 1 ? 'night needs' : 'nights need'} no stay</Text>}
      <Text style={s.muted}>A booked stay or qualifying overnight transit can cover a night.</Text>
      {coverage.nights.length <= 14 ? <View style={s.bar}>
        {coverage.nights.map((n) => <View key={n.date} accessibilityLabel={`${n.date}: ${n.status}`} style={[s.segment, { backgroundColor: n.status === 'covered' ? palette.confirmed : n.status === 'exempt' ? palette.line : palette.actionSoft, borderStyle: n.status === 'gap' ? 'dashed' : 'solid' }]}><Text style={s.segmentText}>{n.status === 'covered' ? '✓' : n.status === 'exempt' ? '–' : '!'}</Text></View>)}
      </View> : <Text style={s.body}>{coverage.gaps.length} nights still need attention</Text>}
      {coverage.gaps.length === 0 && <Text style={s.success}>Every trip night is accounted for.</Text>}
      {(expanded ? coverage.nights : coverage.nights.filter((n) => n.status !== 'covered' || n.stays.length > 1 || n.transit.length || n.override)).map((n) => <View key={n.date} style={[s.night, n.status === 'gap' && s.gap]}>
        <Text style={s.date}>Night of {n.date}</Text>
        {n.status === 'gap' && <Text style={s.body}>No booked stay recorded</Text>}
        {n.status === 'exempt' && <Text style={s.body}>{n.override?.reason}</Text>}
        {n.stays.length > 0 && <Text style={s.body}>{n.stays.map((stay) => stay.title).join(' · ')}</Text>}
        {n.transit.map((item) => (
          <Pressable key={item.id} accessibilityRole="button" accessibilityLabel={`Edit overnight transit ${item.title} for ${n.date}`} onPress={() => onEditTransit(item)} style={s.tap}>
            <Text style={s.link}>Covered by overnight transit · {item.title}</Text>
          </Pressable>
        ))}
        {n.stays.length > 1 && <Text style={s.attention}>Overlapping stays — check whether both are intended.</Text>}
        {n.status === 'gap' && <View style={s.actions}>
          <Pressable accessibilityRole="button" accessibilityLabel={`Add stay for ${n.date}`} onPress={() => onOpen({ date: n.date })} style={s.tap}><Text style={s.link}>Add stay</Text></Pressable>
          <Pressable accessibilityRole="button" disabled={pending} accessibilityLabel={`No stay needed for ${n.date}`} onPress={() => changeOverride(n.date, 'No stay needed')} style={s.tap}><Text style={s.link}>No stay needed</Text></Pressable>
        </View>}
        {n.override && <Pressable accessibilityRole="button" disabled={pending} accessibilityLabel={`Require stay for ${n.date}`} onPress={() => changeOverride(n.date, null)} style={s.tap}><Text style={s.link}>Remove no-stay override</Text></Pressable>}
      </View>)}
      <Pressable accessibilityRole="button" onPress={() => setExpanded(!expanded)} style={s.tap}><Text style={s.link}>{expanded ? 'Show only nights needing attention' : 'Show all nights'}</Text></Pressable>
    </>}
    {error && <Text accessibilityRole="alert" style={s.attention}>{error}</Text>}
    <Text style={s.eyebrow}>YOUR STAYS</Text>
    {!stays.length && <Text style={s.muted}>Add your first stay or fill a missing night above.</Text>}
    {stays.map((stay) => <Pressable key={stay.id} accessibilityRole="button" accessibilityLabel={`View stay ${stay.title}`} onPress={() => onOpen({ item: stay, date: trip.start_date ?? undefined })} style={s.night}>
      <Text style={s.stayTitle}>{stay.title}</Text>
      <Text style={s.date}>{isDatedStay(stay) ? `${stay.stay_check_in} → ${stay.stay_check_out}` : 'Dates not recorded'}</Text>
      <Text style={s.body}>{stayStatus(stay)}</Text>
      {isDatedStay(stay) && trip.start_date && trip.end_date && (stay.stay_check_in! < trip.start_date || stay.stay_check_out! > trip.end_date) && <Text style={s.attention}>Stay extends outside trip dates. Review dates; your booking has not moved.</Text>}
    </Pressable>)}
  </View>;
}

const s = StyleSheet.create({
  container: { gap: spacing.md }, header: { flexDirection: 'row', gap: spacing.sm, alignItems: 'center' },
  eyebrow: { fontFamily: fonts.mono, fontSize: 11, letterSpacing: 1.4, color: palette.muted },
  title: { fontFamily: fonts.display, fontSize: 23, color: palette.ink },
  total: { fontFamily: fonts.mono, fontSize: 18, color: palette.ink },
  button: { backgroundColor: palette.ink, padding: 12, minHeight: 44, borderRadius: radii.pill }, buttonText: { color: '#fff', fontWeight: '600' },
  body: { color: palette.ink, fontSize: 14, lineHeight: 21 }, muted: { color: palette.muted, fontSize: 13, lineHeight: 20 },
  bar: { flexDirection: 'row', gap: 3 }, segment: { flex: 1, borderWidth: 1, borderColor: palette.line, borderRadius: 4, minHeight: 28, alignItems: 'center', justifyContent: 'center' }, segmentText: { color: palette.ink, fontSize: 11 },
  night: { backgroundColor: palette.card, borderWidth: 1, borderColor: palette.line, borderRadius: radii.card, padding: spacing.md, gap: spacing.sm },
  gap: { borderColor: palette.action, borderStyle: 'dashed' }, date: { fontFamily: fonts.mono, color: palette.muted, fontSize: 12 },
  stayTitle: { fontFamily: fonts.display, fontSize: 20, color: palette.ink },
  actions: { flexDirection: 'row', gap: spacing.md, flexWrap: 'wrap' }, tap: { minHeight: 44, justifyContent: 'center' }, link: { color: palette.ink, fontWeight: '600', fontSize: 14 },
  success: { color: '#087364', fontSize: 14 }, attention: { color: '#925914', fontSize: 13, lineHeight: 20 },
});
