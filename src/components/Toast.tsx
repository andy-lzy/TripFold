import { useEffect, useState } from 'react';
import { Animated, Pressable, StyleSheet, Text } from 'react-native';

import { fonts, palette, radii, spacing } from '@/theme/tokens';

type Props = {
  visible: boolean;
  message: string;
  actionLabel?: string;
  onAction?: () => void;
};

/**
 * Bottom snackbar with an optional action (e.g. "Undo"). Presentational only —
 * the parent owns visibility and any grace-window timer. Stays mounted so it can
 * fade out; only the pill itself catches touches.
 */
export function Toast({ visible, message, actionLabel, onAction }: Props) {
  const [anim] = useState(() => new Animated.Value(0));

  useEffect(() => {
    const animation = Animated.timing(anim, {
      toValue: visible ? 1 : 0,
      duration: 180,
      useNativeDriver: true,
    });
    animation.start();
    return () => animation.stop();
  }, [visible, anim]);

  return (
    <Animated.View
      aria-hidden={!visible}
      pointerEvents={visible ? 'box-none' : 'none'}
      style={[
        styles.wrap,
        {
          opacity: anim,
          transform: [
            { translateY: anim.interpolate({ inputRange: [0, 1], outputRange: [24, 0] }) },
          ],
        },
      ]}
    >
      <Animated.View style={styles.toast}>
        <Text style={styles.message} numberOfLines={1}>
          {message}
        </Text>
        {actionLabel ? (
          <Pressable accessibilityRole="button" disabled={!visible} onPress={onAction} hitSlop={10}>
            <Text style={styles.action}>{actionLabel}</Text>
          </Pressable>
        ) : null}
      </Animated.View>
    </Animated.View>
  );
}

const styles = StyleSheet.create({
  wrap: {
    position: 'absolute',
    left: 0,
    right: 0,
    bottom: 0,
    alignItems: 'center',
    padding: spacing.lg,
  },
  toast: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: spacing.lg,
    maxWidth: 480,
    width: '100%',
    backgroundColor: palette.ink,
    borderRadius: radii.pill,
    paddingVertical: 13,
    paddingHorizontal: spacing.xl,
    shadowColor: '#000',
    shadowOpacity: 0.2,
    shadowRadius: 12,
    shadowOffset: { width: 0, height: 4 },
    elevation: 6,
  },
  message: { flex: 1, color: '#fff', fontSize: 14 },
  action: {
    fontFamily: fonts.mono,
    fontSize: 13,
    fontWeight: '700',
    letterSpacing: 1,
    color: palette.nowGradientEnd,
  },
});
