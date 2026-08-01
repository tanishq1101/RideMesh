import { useEffect, useState } from 'react';
import { ScrollView, StyleSheet, Text, View } from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import type { NativeStackScreenProps } from '@react-navigation/native-stack';
import type { BookingView } from '@ridemitra/contracts';

import { ApiError, apiRequest } from '../api/api-client';
import { SandboxNotice, StatusMessage } from '../components/ui';
import type { RootStackParamList } from '../navigation/types';
import { colors } from '../theme';

type Props = NativeStackScreenProps<RootStackParamList, 'Bookings'>;

export function BookingsScreen(_props: Props) {
  const [bookings, setBookings] = useState<BookingView[]>([]);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    void apiRequest<BookingView[]>('/bookings')
      .then(setBookings)
      .catch((requestError) =>
        setError(
          requestError instanceof ApiError
            ? requestError.message
            : 'Unable to load bookings',
        ),
      );
  }, []);

  return (
    <SafeAreaView style={styles.safe} edges={['bottom']}>
      <ScrollView contentContainerStyle={styles.container}>
        <Text accessibilityRole="header" style={styles.title}>Bookings</Text>
        <SandboxNotice />
        {error !== null && <StatusMessage>{error}</StatusMessage>}
        {error === null && bookings.length === 0 && (
          <StatusMessage tone="muted">No bookings yet.</StatusMessage>
        )}
        {bookings.map((booking) => (
          <View key={booking.bookingId} style={styles.card}>
            <Text style={styles.provider}>{booking.providerName}</Text>
            <Text style={styles.status}>{booking.status}</Text>
            <Text style={styles.meta}>
              {booking.fareMinimum === null
                ? 'Fare unavailable'
                : `₹${booking.fareMinimum}–₹${booking.fareMaximum}`}
              {' · '}
              {booking.bookingMethod}
            </Text>
            {booking.status === 'HANDED_OFF' && (
              <Text style={styles.warning}>
                Provider-app handoff only; not confirmed by RideMitra.
              </Text>
            )}
          </View>
        ))}
      </ScrollView>
    </SafeAreaView>
  );
}

const styles = StyleSheet.create({
  safe: { backgroundColor: colors.background, flex: 1 },
  container: { gap: 16, padding: 22, paddingBottom: 40 },
  title: { color: colors.text, fontSize: 28, fontWeight: '800' },
  card: {
    backgroundColor: colors.surface,
    borderColor: colors.border,
    borderRadius: 12,
    borderWidth: 1,
    gap: 6,
    padding: 16,
  },
  provider: { color: colors.text, fontSize: 16, fontWeight: '800' },
  status: { color: colors.primary, fontSize: 11, fontWeight: '900' },
  meta: { color: colors.secondary },
  warning: { color: colors.warning, fontSize: 12, lineHeight: 18 },
});
