import { useState } from 'react';
import { KeyboardAvoidingView, Platform, StyleSheet, Text, TextInput, View } from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import type { NativeStackScreenProps } from '@react-navigation/native-stack';
import type { VerifyOtpResponse } from '@ridemitra/contracts';

import { ApiError, apiRequest } from '../api/api-client';
import { PrimaryButton, StatusMessage } from '../components/ui';
import { sessionStore } from '../api/session-store';
import type { RootStackParamList } from '../navigation/types';
import { colors } from '../theme';

type Props = NativeStackScreenProps<RootStackParamList, 'VerifyOtp'> & { onAuthenticated: (session: VerifyOtpResponse) => void };

export function VerifyOtpScreen({ route, onAuthenticated }: Props) {
  const [otp, setOtp] = useState(''); const [loading, setLoading] = useState(false); const [error, setError] = useState<string | null>(null);
  async function verify(): Promise<void> {
    setLoading(true); setError(null);
    try {
      const installationId = await sessionStore.installationId();
      const response = await apiRequest<VerifyOtpResponse>('/auth/otp/verify', { method: 'POST', authenticated: false, body: { challengeId: route.params.challengeId, otp, device: { installationId, platform: Platform.OS === 'ios' ? 'IOS' : 'ANDROID', appVersion: '0.1.0' } } });
      await sessionStore.set(response); onAuthenticated(response);
    } catch (requestError) { setError(requestError instanceof ApiError ? requestError.message : 'Unable to verify the OTP'); } finally { setLoading(false); }
  }
  return <SafeAreaView style={styles.safe}><KeyboardAvoidingView behavior={Platform.OS === 'ios' ? 'padding' : undefined} style={styles.container}>
    <View style={styles.mark}><Text style={styles.markText}>RM</Text></View>
    <Text accessibilityRole="header" style={styles.title}>Verify your number</Text>
    <Text style={styles.body}>Enter the six-digit code sent to {route.params.phoneNumber}.</Text>
    <View style={styles.card}>
      <Text style={styles.eyebrow}>VERIFICATION CODE</Text>
      <TextInput accessibilityLabel="Six digit OTP" keyboardType="number-pad" maxLength={6} onChangeText={setOtp} placeholder="••••••" placeholderTextColor={colors.muted} style={styles.input} value={otp} />
      {route.params.developmentCode !== undefined && <StatusMessage tone="warning">Development code: {route.params.developmentCode}</StatusMessage>}
      {error !== null && <StatusMessage>{error}</StatusMessage>}
      <PrimaryButton disabled={otp.length !== 6} loading={loading} onPress={() => void verify()}>Verify and continue</PrimaryButton>
    </View>
  </KeyboardAvoidingView></SafeAreaView>;
}
const styles = StyleSheet.create({
  safe: { backgroundColor: colors.background, flex: 1 }, container: { flex: 1, justifyContent: 'center', padding: 24 },
  mark: { alignItems: 'center', backgroundColor: '#211A34', borderColor: '#5B21B6', borderRadius: 24, borderWidth: 1, height: 48, justifyContent: 'center', marginBottom: 28, width: 48 }, markText: { color: colors.primary, fontWeight: '900' },
  title: { color: colors.text, fontSize: 29, fontWeight: '800', letterSpacing: -0.6 }, body: { color: colors.secondary, fontSize: 15, lineHeight: 22, marginTop: 8 },
  card: { backgroundColor: colors.surface, borderColor: colors.border, borderRadius: 16, borderWidth: 1, gap: 16, marginTop: 30, padding: 22 }, eyebrow: { color: colors.secondary, fontSize: 10, fontWeight: '800', letterSpacing: 1.4 },
  input: { backgroundColor: colors.surfaceLow, borderColor: colors.border, borderRadius: 12, borderWidth: 1, color: colors.text, fontSize: 25, letterSpacing: 10, minHeight: 58, paddingHorizontal: 16, textAlign: 'center' },
});
