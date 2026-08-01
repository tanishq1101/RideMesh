import { useEffect, useState } from 'react';
import { Pressable, ScrollView, StyleSheet, Text, View } from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import type { NativeStackScreenProps } from '@react-navigation/native-stack';
import type { ActiveRidesResponse } from '@ridemitra/contracts';

import { ApiError, apiRequest } from '../api/api-client';
import { PrimaryButton, SandboxNotice, StatusMessage } from '../components/ui';
import type { RootStackParamList } from '../navigation/types';
import { colors } from '../theme';

type Props = NativeStackScreenProps<RootStackParamList, 'ActiveRides'>;

export function ActiveRidesScreen({ navigation }: Props) {
  const [data, setData] = useState<ActiveRidesResponse | null>(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    const unsubscribe = navigation.addListener('focus', () => void load());
    return unsubscribe;
  }, [navigation]);

  async function load(): Promise<void> {
    setLoading(true);
    setError(null);
    try {
      setData(await apiRequest<ActiveRidesResponse>('/rides/active'));
    } catch (requestError) {
      setError(
        requestError instanceof ApiError
          ? requestError.message
          : 'Unable to load active rides',
      );
    } finally {
      setLoading(false);
    }
  }

  return (
    <SafeAreaView style={styles.safe} edges={['bottom']}>
      <ScrollView contentContainerStyle={styles.container}>
        <SandboxNotice />
        {data?.concurrencyWarning !== null &&
          data?.concurrencyWarning !== undefined && (
            <StatusMessage tone="warning">
              {data.concurrencyWarning.message}
            </StatusMessage>
          )}
        {error !== null && <StatusMessage>{error}</StatusMessage>}
        {!loading && data?.rides.length === 0 && (
          <StatusMessage tone="muted">No active sandbox rides.</StatusMessage>
        )}
        {data?.rides.map((ride) => (
          <Pressable
            key={ride.rideId}
            onPress={() =>
              navigation.navigate('RideDetails', { rideId: ride.rideId })
            }
            style={styles.card}
          >
            <View style={styles.row}>
              <Text style={styles.provider}>{ride.providerName}</Text>
              <Text style={styles.status}>{ride.status}</Text>
            </View>
            <Text numberOfLines={1} style={styles.address}>
              {ride.pickupAddress}
            </Text>
            <Text style={styles.arrow}>→</Text>
            <Text numberOfLines={1} style={styles.address}>
              {ride.destinationAddress}
            </Text>
            <Text style={styles.events}>
              {ride.events.length} independent status events
            </Text>
          </Pressable>
        ))}
        <PrimaryButton loading={loading} onPress={() => void load()}>
          Refresh active rides
        </PrimaryButton>
      </ScrollView>
    </SafeAreaView>
  );
}

const styles = StyleSheet.create({
  safe: { backgroundColor: colors.background, flex: 1 },
  container: { gap: 15, padding: 20, paddingBottom: 40 },
  card: { backgroundColor: colors.surface, borderColor: colors.border, borderRadius: 13, borderWidth: 1, gap: 7, padding: 16 },
  row: { alignItems: 'center', flexDirection: 'row', justifyContent: 'space-between' },
  provider: { color: colors.text, fontSize: 17, fontWeight: '800' },
  status: { color: colors.primary, fontSize: 10, fontWeight: '900' },
  address: { color: colors.secondary, fontSize: 12 },
  arrow: { color: colors.primary },
  events: { color: colors.muted, fontSize: 10, marginTop: 4 },
});
