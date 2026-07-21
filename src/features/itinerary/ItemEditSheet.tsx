import { useEffect, useState } from 'react';
import {
  KeyboardAvoidingView,
  Modal,
  Platform,
  Pressable,
  StyleSheet,
  Text,
  TextInput,
  View,
} from 'react-native';

import type { Item, ItemType } from '@/services/items';
import { TypePicker } from '@/features/itinerary/TypePicker';
import { fonts, palette, radii, spacing } from '@/theme/tokens';

type Props = {
  item: Item | null;
  onClose: () => void;
  onSave: (patch: { title: string; type: ItemType; description: string | null }) => void;
  onDelete: (item: Item) => void;
};

/** Bottom sheet to edit an item's title, type, and notes (or delete it). */
export function ItemEditSheet({ item, onClose, onSave, onDelete }: Props) {
  const [title, setTitle] = useState('');
  const [type, setType] = useState<ItemType>('place');
  const [notes, setNotes] = useState('');

  useEffect(() => {
    if (item) {
      setTitle(item.title);
      setType(item.type);
      setNotes(item.description ?? '');
    }
  }, [item]);

  const save = () => {
    if (!title.trim()) return;
    onSave({ title: title.trim(), type, description: notes.trim() || null });
  };

  return (
    <Modal visible={!!item} transparent animationType="slide" onRequestClose={onClose}>
      <Pressable style={styles.backdrop} onPress={onClose}>
        <KeyboardAvoidingView behavior={Platform.OS === 'ios' ? 'padding' : undefined}>
          <Pressable style={styles.sheet} onPress={() => {}}>
            <View style={styles.grab} />
            <Text style={styles.heading}>Edit item</Text>

            <Text style={styles.label}>TITLE</Text>
            <TextInput
              style={styles.input}
              value={title}
              onChangeText={setTitle}
              placeholder="What is it?"
              placeholderTextColor={palette.muted}
            />

            <Text style={styles.label}>TYPE</Text>
            <TypePicker value={type} onChange={setType} />

            <Text style={styles.label}>NOTES</Text>
            <TextInput
              style={[styles.input, styles.notes]}
              value={notes}
              onChangeText={setNotes}
              placeholder="Anything to remember…"
              placeholderTextColor={palette.muted}
              multiline
            />

            <View style={styles.actions}>
              <Pressable onPress={() => item && onDelete(item)} hitSlop={8}>
                <Text style={styles.delete}>Delete</Text>
              </Pressable>
              <View style={styles.rightActions}>
                <Pressable onPress={onClose} hitSlop={8}>
                  <Text style={styles.cancel}>Cancel</Text>
                </Pressable>
                <Pressable onPress={save} style={styles.saveBtn} hitSlop={8}>
                  <Text style={styles.saveText}>Save</Text>
                </Pressable>
              </View>
            </View>
          </Pressable>
        </KeyboardAvoidingView>
      </Pressable>
    </Modal>
  );
}

const styles = StyleSheet.create({
  backdrop: { flex: 1, backgroundColor: 'rgba(12,17,32,0.45)', justifyContent: 'flex-end' },
  sheet: {
    backgroundColor: palette.cloud,
    borderTopLeftRadius: 24,
    borderTopRightRadius: 24,
    padding: spacing.xl,
    paddingBottom: spacing.xl + spacing.lg,
    gap: spacing.sm,
  },
  grab: {
    width: 40,
    height: 4,
    borderRadius: 4,
    backgroundColor: palette.line,
    alignSelf: 'center',
    marginBottom: spacing.sm,
  },
  heading: { fontFamily: fonts.display, fontSize: 19, fontWeight: '600', color: palette.ink },
  label: {
    fontFamily: fonts.mono,
    fontSize: 10,
    letterSpacing: 1.2,
    color: palette.muted,
    marginTop: spacing.sm,
  },
  input: {
    backgroundColor: palette.card,
    borderWidth: 1,
    borderColor: palette.line,
    borderRadius: radii.card,
    paddingHorizontal: spacing.lg,
    paddingVertical: 12,
    fontSize: 15,
    color: palette.ink,
  },
  notes: { minHeight: 64, textAlignVertical: 'top' },
  actions: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    marginTop: spacing.lg,
  },
  delete: { fontSize: 14, fontWeight: '600', color: palette.now },
  rightActions: { flexDirection: 'row', alignItems: 'center', gap: spacing.lg },
  cancel: { fontSize: 14, color: palette.muted },
  saveBtn: {
    backgroundColor: palette.ink,
    borderRadius: radii.pill,
    paddingHorizontal: spacing.lg,
    paddingVertical: 9,
  },
  saveText: { fontSize: 14, fontWeight: '700', color: '#fff' },
});
