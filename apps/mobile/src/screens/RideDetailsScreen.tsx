import { useEffect, useState } from 'react';
import { Pressable, ScrollView, StyleSheet, Text, View } from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import type { NativeStackScreenProps } from '@react-navigation/native-stack';
import type {
  MaskedCallSessionView,
  RideView,
} from '@ridemitra/contracts';

import { ApiError, apiRequest } from '../api/api-client';
import {
  PrimaryButton,
  SandboxNotice,
  SecondaryButton,
  StatusMessage,
} from '../components/ui';
import type { RootStackParamList } from '../navigation/types';
import { colors } from '../theme';

type Props = NativeStackScreenProps<RootStackParamList, 'RideDetails'>;

export function RideDetailsScreen({ navigation, route }: Props) {
  const [ride, setRide] = useState<RideView | null>(null);
  const [call, setCall] = useState<MaskedCallSessionView | null>(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    void load();
  }, [route.params.rideId]);

  async function load(): Promise<void> {
    setLoading(true);
    setError(null);
    try {
      const current = await apiRequest<RideView>(
        `/rides/${route.params.rideId}`,
      );
      setRide(current);
      setCall(
        await apiRequest<MaskedCallSessionView | null>(
          `/rides/${route.params.rideId}/masked-calls/current`,
        ),
      );
    } catch (requestError) {
      setError(messageOf(requestError));
    } finally {
      setLoading(false);
    }
  }

  async function action(path: string): Promise<void> {
    setLoading(true);
    setError(null);
    try {
      setRide(
        await apiRequest<RideView>(`/rides/${route.params.rideId}${path}`, {
          method: 'POST',
        }),
      );
    } catch (requestError) {
      setError(messageOf(requestError));
    } finally {
      setLoading(false);
    }
  }

  async function createCall(): Promise<void> {
    setLoading(true);
    setError(null);
    try {
      setCall(
        await apiRequest<MaskedCallSessionView>(
          `/rides/${route.params.rideId}/masked-calls`,
          { method: 'POST' },
        ),
      );
    } catch (requestError) {
      setError(messageOf(requestError));
    } finally {
      setLoading(false);
    }
  }

  return (
    <SafeAreaView style={styles.safe} edges={['top']}>
      <ScrollView contentContainerStyle={styles.container}>
        <Pressable onPress={() => navigation.goBack()}>
          <Text style={styles.back}>Back</Text>
        </Pressable>
        <Text accessibilityRole="header" style={styles.title}>Ride status</Text>
        <SandboxNotice />
        {ride !== null && (
          <>
            <View style={styles.card}>
              <Text style={styles.provider}>{ride.providerName}</Text>
              <Text style={styles.status}>{ride.status}</Text>
              <Text style={styles.address}>{ride.pickupAddress}</Text>
              <Text style={styles.arrow}>↓</Text>
              <Text style={styles.address}>{ride.destinationAddress}</Text>
              {ride.driverName !== null && (
                <Text style={styles.driver}>
                  {ride.driverName} · {ride.vehicleColour} {ride.vehicleModel}
                </Text>
              )}
            </View>
            <StatusMessage tone="warning">
              Sandbox controls simulate authorised provider events. They do not
              represent a real vehicle or driver.
            </StatusMessage>
            <PrimaryButton
              disabled={['COMPLETED', 'CANCELLED', 'FAILED'].includes(
                ride.status,
              )}
              loading={loading}
              onPress={() => void action('/sandbox/advance')}
            >
              Advance sandbox status
            </PrimaryButton>
            <SecondaryButton
              disabled={loading}
              onPress={() => void action('/reconcile')}
            >
              Reconcile provider status
            </SecondaryButton>
            <SecondaryButton
              disabled={
                loading ||
                ![
                  'DRIVER_ASSIGNED',
                  'DRIVER_ARRIVING',
                  'DRIVER_ARRIVED',
                  'IN_PROGRESS',
                ].includes(ride.status)
              }
              onPress={() => void createCall()}
            >
              Start sandbox masked call
            </SecondaryButton>
            {call !== null && (
              <View style={styles.callCard}>
                <Text style={styles.callTitle}>{call.displayLabel}</Text>
                <Text style={styles.callText}>
                  {call.status} · recording disabled · expires{' '}
                  {new Date(call.expiresAt).toLocaleTimeString()}
                </Text>
                <Text style={styles.callWarning}>
                  No phone call is placed in sandbox mode.
                </Text>
              </View>
            )}
            <Text style={styles.section}>EVENT STREAM</Text>
            {ride.events.map((event) => (
              <View key={event.eventId} style={styles.event}>
                <Text style={styles.eventStatus}>{event.status}</Text>
                <Text style={styles.eventTime}>
                  {new Date(event.occurredAt).toLocaleString()}
                </Text>
              </View>
            ))}
          </>
        )}
        {error !== null && <StatusMessage>{error}</StatusMessage>}
        {ride === null && (
          <PrimaryButton loading={loading} onPress={() => void load()}>
            Retry
          </PrimaryButton>
        )}
      </ScrollView>
    </SafeAreaView>
  );
}

function messageOf(error: unknown): string {
  return error instanceof ApiError ? error.message : 'Ride request failed';
}

const styles = StyleSheet.create({
  safe: { backgroundColor: colors.background, flex: 1 },
  container: { gap: 15, padding: 21, paddingBottom: 42 },
  back: { color: colors.primary, fontWeight: '800' },
  title: { color: colors.text, fontSize: 28, fontWeight: '900' },
  card: { backgroundColor: colors.surface, borderColor: colors.border, borderRadius: 13, borderWidth: 1, gap: 7, padding: 18 },
  provider: { color: colors.text, fontSize: 18, fontWeight: '800' },
  status: { color: colors.primary, fontSize: 12, fontWeight: '900' },
  address: { color: colors.secondary },
  arrow: { color: colors.primary },
  driver: { color: colors.text, marginTop: 8 },
  callCard: { backgroundColor: '#241E0C', borderColor: '#5B4A18', borderRadius: 10, borderWidth: 1, gap: 5, padding: 14 },
  callTitle: { color: colors.warning, fontWeight: '800' },
  callText: { color: colors.text, fontSize: 12 },
  callWarning: { color: colors.secondary, fontSize: 11 },
  section: { color: colors.secondary, fontSize: 10, fontWeight: '900', letterSpacing: 1.2, marginTop: 6 },
  event: { borderLeftColor: colors.primary, borderLeftWidth: 2, gap: 3, paddingLeft: 12, paddingVertical: 5 },
  eventStatus: { color: colors.text, fontWeight: '800' },
  eventTime: { color: colors.muted, fontSize: 11 },
});
