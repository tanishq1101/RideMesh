import { useState } from 'react';
import {
  KeyboardAvoidingView,
  Platform,
  StyleSheet,
  Text,
  TextInput,
  View,
} from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import type { NativeStackScreenProps } from '@react-navigation/native-stack';
import type { RequestOtpResponse } from '@ridemitra/contracts';

import { ApiError, apiRequest } from '../api/api-client';
import { PrimaryButton, SandboxNotice, StatusMessage } from '../components/ui';
import type { RootStackParamList } from '../navigation/types';
import { colors } from '../theme';

type Props = NativeStackScreenProps<RootStackParamList, 'Login'>;

export function LoginScreen({ navigation }: Props) {
  const [phone, setPhone] = useState('');
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);

  async function requestOtp(): Promise<void> {
    setLoading(true);
    setError(null);
    try {
      const response = await apiRequest<RequestOtpResponse>('/auth/otp/request', {
        method: 'POST', authenticated: false, body: { phoneNumber: phone },
      });
      navigation.navigate('VerifyOtp', {
        phoneNumber: phone, challengeId: response.challengeId,
        developmentCode: response.developmentCode,
      });
    } catch (requestError) {
      setError(requestError instanceof ApiError ? requestError.message : 'Unable to request an OTP');
    } finally { setLoading(false); }
  }

  return (
    <SafeAreaView style={styles.safe}>
      <KeyboardAvoidingView behavior={Platform.OS === 'ios' ? 'padding' : undefined} style={styles.container}>
        <View style={styles.hero}>
          <View style={styles.mark}><Text style={styles.markText}>RM</Text></View>
          <Text accessibilityRole="header" style={styles.title}>Welcome to RideMitra</Text>
          <Text style={styles.subtitle}>Compare the ride. Choose with confidence.</Text>
        </View>
        <View style={styles.card}>
          <Text style={styles.eyebrow}>PHONE NUMBER</Text>
          <View style={styles.inputRow}>
            <Text style={styles.country}>+91</Text>
            <TextInput
              accessibilityLabel="Indian mobile number"
              keyboardType="phone-pad"
              maxLength={10}
              onChangeText={(value) => setPhone(value.replace(/\D/g, ''))}
              placeholder="00000 00000"
              placeholderTextColor={colors.muted}
              style={styles.input}
              value={phone}
            />
          </View>
          <Text style={styles.helper}>We’ll send a one-time verification code.</Text>
          {error !== null && <StatusMessage>{error}</StatusMessage>}
          <PrimaryButton disabled={phone.length < 10} loading={loading} onPress={() => void requestOtp()}>
            Continue
          </PrimaryButton>
          <Text style={styles.terms}>By continuing, you agree to the Terms of Service and Privacy Policy.</Text>
        </View>
        <SandboxNotice />
        <Text style={styles.footer}>RIDEMITRA • SECURED SIGN IN</Text>
      </KeyboardAvoidingView>
    </SafeAreaView>
  );
}

const styles = StyleSheet.create({
  safe: { backgroundColor: colors.background, flex: 1 },
  container: { flex: 1, justifyContent: 'center', padding: 24 },
  hero: { alignItems: 'center', marginBottom: 34 },
  mark: { alignItems: 'center', backgroundColor: '#211A34', borderColor: '#5B21B6', borderRadius: 30, borderWidth: 1, height: 60, justifyContent: 'center', marginBottom: 20, width: 60 },
  markText: { color: colors.primary, fontSize: 19, fontWeight: '900', letterSpacing: -1 },
  title: { color: colors.text, fontSize: 28, fontWeight: '800', letterSpacing: -0.7, textAlign: 'center' },
  subtitle: { color: colors.secondary, fontSize: 14, marginTop: 8, textAlign: 'center' },
  card: { backgroundColor: colors.surface, borderColor: colors.border, borderRadius: 16, borderWidth: 1, gap: 14, padding: 22 },
  eyebrow: { color: colors.secondary, fontSize: 10, fontWeight: '800', letterSpacing: 1.4 },
  inputRow: { alignItems: 'center', backgroundColor: colors.surfaceLow, borderColor: colors.border, borderRadius: 12, borderWidth: 1, flexDirection: 'row', minHeight: 56 },
  country: { borderRightColor: colors.border, borderRightWidth: 1, color: colors.text, fontSize: 16, fontWeight: '700', paddingHorizontal: 16, paddingVertical: 17 },
  input: { color: colors.text, flex: 1, fontSize: 17, letterSpacing: 2, paddingHorizontal: 16, paddingVertical: 14 },
  helper: { color: colors.muted, fontSize: 12, lineHeight: 18 },
  terms: { color: colors.muted, fontSize: 11, lineHeight: 16, textAlign: 'center' },
  footer: { color: colors.muted, fontSize: 9, fontWeight: '800', letterSpacing: 2, marginTop: 22, textAlign: 'center' },
});
