import { useState } from 'react';
import { Pressable, Text, TextInput, View } from 'react-native';

import type { Bucket, ItemType } from '@/services/items';
import { TypePicker } from '@/features/itinerary/TypePicker';
import { BucketPicker } from '@/features/itinerary/BucketPicker';
import { dayCardStyles as s } from '@/features/itinerary/day-card-styles';
import { palette } from '@/theme/tokens';

type Props = {
  /** Ideas has no part-of-day buckets, so the bucket picker is hidden there. */
  isIdeas: boolean;
  onAdd: (title: string, type: ItemType, bucket: Bucket | null) => void;
};

/**
 * The "+ Add" affordance and its inline form, shared by the native and web
 * DayCard variants. Stays open after each add so several items go in quickly.
 */
export function AddItemForm({ isIdeas, onAdd }: Props) {
  const [adding, setAdding] = useState(false);
  const [text, setText] = useState('');
  const [type, setType] = useState<ItemType>('place');
  const [bucket, setBucket] = useState<Bucket | null>(null);

  const submit = () => {
    const title = text.trim();
    if (!title) {
      setAdding(false);
      return;
    }
    onAdd(title, type, isIdeas ? null : bucket);
    setText(''); // stay open; keep type + bucket for quick multi-add
  };

  if (!adding) {
    return (
      <Pressable onPress={() => setAdding(true)} hitSlop={6} style={s.addToggle}>
        <Text style={s.addToggleText}>+ Add</Text>
      </Pressable>
    );
  }

  return (
    <View style={s.addBox}>
      <TypePicker value={type} onChange={setType} />
      {!isIdeas ? <BucketPicker value={bucket} onChange={setBucket} /> : null}
      <View style={s.addRow}>
        <TextInput
          style={s.addInput}
          value={text}
          onChangeText={setText}
          placeholder="Add a place, meal, note…"
          placeholderTextColor={palette.muted}
          autoFocus
          onSubmitEditing={submit}
          blurOnSubmit={false}
          returnKeyType="done"
        />
        <Pressable onPress={submit} hitSlop={8} style={s.addConfirm}>
          <Text style={s.addConfirmText}>Add</Text>
        </Pressable>
        <Pressable
          onPress={() => {
            setText('');
            setAdding(false);
          }}
          hitSlop={8}
        >
          <Text style={s.addCancel}>Done</Text>
        </Pressable>
      </View>
    </View>
  );
}
