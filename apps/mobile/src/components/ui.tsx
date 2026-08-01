import type { PropsWithChildren } from 'react';
import {
  ActivityIndicator,
  Pressable,
  StyleSheet,
  Text,
  View,
} from 'react-native';

import { colors } from '../theme';

export function SandboxNotice() {
  return (
    <View style={styles.notice}>
      <Text style={styles.noticeTitle}>SANDBOX DATA</Text>
      <Text style={styles.noticeBody}>
        Locations, routes, prices, and availability are development data—not
        live provider information.
      </Text>
    </View>
  );
}

type ButtonProps = PropsWithChildren<{
  onPress: () => void;
  disabled?: boolean;
  loading?: boolean;
}>;

export function PrimaryButton({
  children,
  onPress,
  disabled = false,
  loading = false,
}: ButtonProps) {
  return (
    <Pressable
      accessibilityRole="button"
      disabled={disabled || loading}
      onPress={onPress}
      style={({ pressed }) => [
        styles.button,
        (disabled || loading) && styles.disabled,
        pressed && styles.pressed,
      ]}
    >
      {loading ? (
        <ActivityIndicator color="#0A0012" />
      ) : (
        <Text style={styles.buttonText}>{children}</Text>
      )}
    </Pressable>
  );
}

export function SecondaryButton({
  children,
  onPress,
  disabled = false,
}: Omit<ButtonProps, 'loading'>) {
  return (
    <Pressable
      accessibilityRole="button"
      disabled={disabled}
      onPress={onPress}
      style={({ pressed }) => [
        styles.secondaryButton,
        disabled && styles.disabled,
        pressed && styles.pressed,
      ]}
    >
      <Text style={styles.secondaryButtonText}>{children}</Text>
    </Pressable>
  );
}

export function StatusMessage({
  children,
  tone = 'error',
}: PropsWithChildren<{ tone?: 'error' | 'warning' | 'muted' }>) {
  return (
    <Text
      accessibilityRole={tone === 'error' ? 'alert' : undefined}
      style={[
        styles.status,
        tone === 'error'
          ? styles.error
          : tone === 'warning'
            ? styles.warning
            : styles.muted,
      ]}
    >
      {children}
    </Text>
  );
}

const styles = StyleSheet.create({
  notice: {
    backgroundColor: '#241E0C',
    borderColor: '#5B4A18',
    borderRadius: 10,
    borderWidth: 1,
    padding: 14,
  },
  noticeTitle: {
    color: colors.warning,
    fontSize: 10,
    fontWeight: '800',
    letterSpacing: 1.2,
  },
  noticeBody: { color: colors.text, lineHeight: 20, marginTop: 5 },
  button: {
    alignItems: 'center',
    backgroundColor: colors.primary,
    borderRadius: 12,
    justifyContent: 'center',
    minHeight: 54,
    paddingHorizontal: 18,
  },
  buttonText: {
    color: '#0A0012',
    fontSize: 13,
    fontWeight: '800',
    letterSpacing: 0.9,
    textTransform: 'uppercase',
  },
  secondaryButton: {
    alignItems: 'center',
    borderColor: colors.border,
    borderRadius: 12,
    borderWidth: 1,
    justifyContent: 'center',
    minHeight: 52,
    paddingHorizontal: 18,
  },
  secondaryButtonText: {
    color: colors.text,
    fontSize: 13,
    fontWeight: '800',
    letterSpacing: 0.7,
    textTransform: 'uppercase',
  },
  disabled: { opacity: 0.45 },
  pressed: { opacity: 0.82, transform: [{ scale: 0.99 }] },
  status: { lineHeight: 20 },
  error: { color: '#FCA5A5' },
  warning: { color: colors.warning },
  muted: { color: colors.secondary },
});
