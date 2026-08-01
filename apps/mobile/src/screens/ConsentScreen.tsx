import { useEffect, useState } from 'react';
import { ScrollView, StyleSheet, Text, View } from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import type { NativeStackScreenProps } from '@react-navigation/native-stack';
import type { ConsentRecordView } from '@ridemitra/contracts';

import { ApiError, apiRequest } from '../api/api-client';
import { PrimaryButton, StatusMessage } from '../components/ui';
import type { RootStackParamList } from '../navigation/types';
import { colors } from '../theme';

type Props = NativeStackScreenProps<RootStackParamList, 'Consent'>;

const LOCATION_SCOPES = [
  'location:foreground',
  'places:search',
  'routes:preview',
];

export function ConsentScreen({ navigation }: Props) {
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    void checkExisting();
  }, []);

  async function checkExisting(): Promise<void> {
    try {
      const records = await apiRequest<ConsentRecordView[]>('/consents');
      if (hasRequiredConsent(records)) {
        navigation.replace('LocationPermission');
        return;
      }
    } catch (requestError) {
      setError(
        requestError instanceof ApiError
          ? requestError.message
          : 'Unable to load privacy settings',
      );
    } finally {
      setLoading(false);
    }
  }

  async function agree(): Promise<void> {
    setLoading(true);
    setError(null);
    try {
      await apiRequest('/consents', {
        method: 'POST',
        body: {
          purpose: 'CORE_SERVICE',
          noticeVersion: '2026-07-01',
          scopes: [
            'quotes:compare',
            'bookings:manage',
            'rides:view',
            'masked-calls:create',
          ],
        },
      });
      await apiRequest('/consents', {
        method: 'POST',
        body: {
          purpose: 'PRECISE_LOCATION',
          noticeVersion: '2026-07-01',
          scopes: LOCATION_SCOPES,
        },
      });
      navigation.replace('LocationPermission');
    } catch (requestError) {
      setError(
        requestError instanceof ApiError
          ? requestError.message
          : 'Unable to save consent',
      );
    } finally {
      setLoading(false);
    }
  }

  return (
    <SafeAreaView style={styles.safe} edges={['top']}>
    <ScrollView contentContainerStyle={styles.container}>
      <Text style={styles.eyebrow}>YOUR CONTROL, ALWAYS</Text>
      <Text accessibilityRole="header" style={styles.title}>Privacy and location</Text>
      <Text style={styles.body}>
        RideMitra uses your selected pickup and destination to preview a route
        and request authorised transport quotations.
      </Text>
      <View style={styles.card}>
        <Text style={styles.cardKicker}>ESSENTIAL</Text>
        <Text style={styles.cardTitle}>Core comparison</Text>
        <Text style={styles.body}>Compare sandbox or authorised quotations.</Text>
      </View>
      <View style={styles.card}>
        <Text style={styles.cardKicker}>ONLY WHILE USING THE APP</Text>
        <Text style={styles.cardTitle}>Precise foreground location</Text>
        <Text style={styles.body}>
          Used only while choosing pickup, searching places, or comparing a
          route. Background location is not requested.
        </Text>
      </View>
      <Text style={styles.body}>
        You can withdraw either purpose later. Withdrawing provider consent
        separately revokes connected provider accounts.
      </Text>
      {error !== null && <StatusMessage>{error}</StatusMessage>}
      <PrimaryButton loading={loading} onPress={() => void agree()}>
        Agree and continue
      </PrimaryButton>
    </ScrollView>
    </SafeAreaView>
  );
}

function hasRequiredConsent(records: ConsentRecordView[]): boolean {
  const active = records.filter((record) => record.status === 'GRANTED');
  const core = active.some(
    (record) =>
      record.purpose === 'CORE_SERVICE' &&
      [
        'quotes:compare',
        'bookings:manage',
        'rides:view',
        'masked-calls:create',
      ].every((scope) => record.scopes.includes(scope)),
  );
  const location = active.some(
    (record) =>
      record.purpose === 'PRECISE_LOCATION' &&
      LOCATION_SCOPES.every((scope) => record.scopes.includes(scope)),
  );
  return core && location;
}

const styles = StyleSheet.create({
  safe: { backgroundColor: colors.background, flex: 1 },
  container: {
    backgroundColor: colors.background,
    flexGrow: 1,
    gap: 16,
    padding: 24,
    paddingBottom: 36,
  },
  eyebrow: { color: colors.primary, fontSize: 10, fontWeight: '800', letterSpacing: 1.5 },
  title: { color: colors.text, fontSize: 30, fontWeight: '800', letterSpacing: -0.7 },
  body: { color: colors.secondary, fontSize: 15, lineHeight: 23 },
  card: {
    backgroundColor: colors.surface,
    borderColor: colors.border,
    borderRadius: 12,
    borderWidth: 1,
    gap: 7,
    padding: 18,
  },
  cardKicker: { color: colors.primary, fontSize: 9, fontWeight: '800', letterSpacing: 1.2 },
  cardTitle: { color: colors.text, fontSize: 17, fontWeight: '700' },
});
