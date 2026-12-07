import { Pressable, Text, View } from 'react-native';
import type { Item } from '@/services/items';
import { fonts, palette, spacing } from '@/theme/tokens';
import { isDatedStay, stayStatus } from './stay-coverage';

export function StayDaySummary({ date, items, onOpen }: { date: string | null; items: Item[]; onOpen: (item: Item) => void }) {
  if (!date) return null;
  const stays = items.filter((it) => isDatedStay(it) && it.stay_check_in! <= date && it.stay_check_out! >= date);
  return <View>{stays.map((item) => <Pressable key={item.id} accessibilityRole="button" accessibilityLabel={`View stay ${item.title} on ${date}`} onPress={() => onOpen(item)} style={{ padding: spacing.md, backgroundColor: palette.card, borderBottomWidth: 1, borderColor: palette.line }}>
    <Text style={{ fontFamily: fonts.mono, fontSize: 11, color: palette.muted }}>{date === item.stay_check_in ? 'CHECK-IN' : date === item.stay_check_out ? 'CHECK-OUT' : 'STAYING'}</Text>
    <Text style={{ fontFamily: fonts.display, fontSize: 18, color: palette.ink }}>{item.title}</Text>
    <Text style={{ fontSize: 12, color: palette.muted }}>{stayStatus(item)}</Text>
  </Pressable>)}</View>;
}
