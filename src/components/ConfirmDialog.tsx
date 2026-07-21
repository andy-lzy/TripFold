import { Modal, Pressable, StyleSheet, Text, View } from 'react-native';

import { fonts, palette, radii, spacing } from '@/theme/tokens';

type Props = {
  visible: boolean;
  title: string;
  message?: string;
  confirmLabel?: string;
  cancelLabel?: string;
  destructive?: boolean;
  onConfirm: () => void;
  onCancel: () => void;
};

/**
 * In-app confirmation — one consistent dialog across web and native,
 * replacing window.confirm / Alert.alert. Backdrop tap = cancel.
 */
export function ConfirmDialog({
  visible,
  title,
  message,
  confirmLabel = 'Confirm',
  cancelLabel = 'Cancel',
  destructive = false,
  onConfirm,
  onCancel,
}: Props) {
  return (
    <Modal visible={visible} transparent animationType="fade" onRequestClose={onCancel}>
      <Pressable style={styles.backdrop} onPress={onCancel}>
        {/* Stop propagation so taps inside the card don't dismiss it. */}
        <Pressable style={styles.card} onPress={() => {}}>
          <Text style={styles.title}>{title}</Text>
          {message ? <Text style={styles.message}>{message}</Text> : null}
          <View style={styles.actions}>
            <Pressable
              onPress={onCancel}
              style={({ pressed }) => [styles.btn, styles.cancelBtn, pressed && styles.pressed]}
            >
              <Text style={styles.cancelText}>{cancelLabel}</Text>
            </Pressable>
            <Pressable
              onPress={onConfirm}
              style={({ pressed }) => [
                styles.btn,
                destructive ? styles.destructiveBtn : styles.confirmBtn,
                pressed && styles.pressed,
              ]}
            >
              <Text style={styles.confirmText}>{confirmLabel}</Text>
            </Pressable>
          </View>
        </Pressable>
      </Pressable>
    </Modal>
  );
}

const styles = StyleSheet.create({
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
    padding: spacing.xl,
    gap: spacing.sm,
  },
  title: {
    fontFamily: fonts.display,
    fontSize: 19,
    fontWeight: '600',
    color: palette.ink,
  },
  message: {
    fontSize: 14,
    color: palette.muted,
    lineHeight: 20,
  },
  actions: {
    flexDirection: 'row',
    gap: spacing.sm,
    marginTop: spacing.md,
  },
  btn: {
    flex: 1,
    paddingVertical: 12,
    borderRadius: radii.row,
    alignItems: 'center',
  },
  pressed: { opacity: 0.85 },
  cancelBtn: {
    backgroundColor: palette.card,
    borderWidth: 1,
    borderColor: palette.line,
  },
  cancelText: { fontSize: 14, fontWeight: '600', color: palette.ink },
  confirmBtn: { backgroundColor: palette.ink },
  destructiveBtn: { backgroundColor: palette.now },
  confirmText: { fontSize: 14, fontWeight: '700', color: '#fff' },
});
