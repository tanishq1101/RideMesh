import { useEffect, useRef, useState } from 'react';
import {
  Linking,
  Pressable,
  ScrollView,
  StyleSheet,
  Text,
  View,
} from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import type { NativeStackScreenProps } from '@react-navigation/native-stack';
import type {
  BookingView,
  Quote,
  RefreshQuoteResponse,
} from '@ridemitra/contracts';
import { randomUUID } from 'expo-crypto';

import { ApiError, apiRequest } from '../api/api-client';
import {
  PrimaryButton,
  SandboxNotice,
  SecondaryButton,
  StatusMessage,
} from '../components/ui';
import type { RootStackParamList } from '../navigation/types';
import { colors } from '../theme';

type Props = NativeStackScreenProps<RootStackParamList, 'QuoteDetails'>;

export function QuoteDetailsScreen({ navigation, route }: Props) {
  const [quote, setQuote] = useState<Quote>(route.params.quote);
  const [confirmed, setConfirmed] = useState(false);
  const [loading, setLoading] = useState(true);
  const [booking, setBooking] = useState<BookingView | null>(null);
  const [error, setError] = useState<string | null>(null);
  const idempotencyKey = useRef(randomUUID());

  useEffect(() => {
    void refresh();
  }, []);

  async function refresh(): Promise<void> {
    setLoading(true);
    setError(null);
    try {
      const refreshed = await apiRequest<RefreshQuoteResponse>(
        `/quotes/${quote.quoteId}/refresh`,
        { method: 'POST' },
      );
      setQuote(refreshed.quote);
      setConfirmed(false);
      if (refreshed.priceChanged) {
        setError('The provider fare changed. Review the new final fare.');
      }
    } catch (requestError) {
      setError(
        requestError instanceof ApiError
          ? requestError.message
          : 'Unable to revalidate this fare',
      );
    } finally {
      setLoading(false);
    }
  }

  async function book(): Promise<void> {
    setLoading(true);
    setError(null);
    try {
      const created = await apiRequest<BookingView>('/bookings', {
        method: 'POST',
        headers: { 'Idempotency-Key': idempotencyKey.current },
        body: {
          quoteId: quote.quoteId,
          explicitConfirmation: true,
          confirmedFareMinimum: quote.fareMinimum,
          confirmedFareMaximum: quote.fareMaximum,
        },
      });
      setBooking(created);
      if (created.handoffDeepLink !== null) {
        try {
          await Linking.openURL(created.handoffDeepLink);
        } catch {
          setError(
            'Handoff recorded, but the sandbox provider app could not be opened.',
          );
        }
      }
    } catch (requestError) {
      setError(
        requestError instanceof ApiError
          ? requestError.message
          : 'Booking request failed',
      );
      if (requestError instanceof ApiError && requestError.code === 'QUOTE_CHANGED') {
        setConfirmed(false);
      }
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
        <Text accessibilityRole="header" style={styles.title}>
          Confirm your fare
        </Text>
        <SandboxNotice />
        <View style={styles.card}>
          <Text style={styles.provider}>{quote.providerName}</Text>
          <Text style={styles.product}>{quote.providerProductName}</Text>
          <Text style={styles.fare}>
            ₹{quote.fareMinimum}–₹{quote.fareMaximum}
          </Text>
          <Text style={styles.meta}>
            {quote.pickupEtaMinutes ?? '—'} min away · {quote.bookingMethod}
          </Text>
        </View>
        <StatusMessage tone="warning">
          {quote.bookingMethod === 'DEEP_LINK'
            ? 'This opens the provider app. Price and availability can still change there; handoff is not confirmation.'
            : 'RideMitra will submit this sandbox booking only after your explicit confirmation.'}
        </StatusMessage>
        {booking === null && (
          <Pressable
            accessibilityRole="checkbox"
            accessibilityState={{ checked: confirmed }}
            onPress={() => setConfirmed((value) => !value)}
            style={styles.confirmRow}
          >
            <View style={[styles.checkbox, confirmed && styles.checked]}>
              <Text style={styles.check}>{confirmed ? '✓' : ''}</Text>
            </View>
            <Text style={styles.confirmText}>
              I reviewed this final fare and want to continue.
            </Text>
          </Pressable>
        )}
        {error !== null && <StatusMessage>{error}</StatusMessage>}
        {booking === null ? (
          <>
            <PrimaryButton
              disabled={!confirmed}
              loading={loading}
              onPress={() => void book()}
            >
              Confirm and continue
            </PrimaryButton>
            <SecondaryButton
              disabled={loading}
              onPress={() => void refresh()}
            >
              Refresh fare
            </SecondaryButton>
          </>
        ) : (
          <>
            <StatusMessage tone="warning">
              Status: {booking.status}.{' '}
              {booking.status === 'HANDED_OFF'
                ? 'This is not a confirmed booking.'
                : 'The provider accepted the sandbox request.'}
            </StatusMessage>
            <PrimaryButton
              onPress={() =>
                navigation.navigate(
                  booking.status === 'CONFIRMED'
                    ? 'ActiveRides'
                    : 'Bookings',
                )
              }
            >
              {booking.status === 'CONFIRMED'
                ? 'Track active ride'
                : 'View bookings'}
            </PrimaryButton>
          </>
        )}
      </ScrollView>
    </SafeAreaView>
  );
}

const styles = StyleSheet.create({
  safe: { backgroundColor: colors.background, flex: 1 },
  container: { gap: 18, padding: 22, paddingBottom: 40 },
  back: { color: colors.primary, fontWeight: '800' },
  title: { color: colors.text, fontSize: 28, fontWeight: '800' },
  card: {
    backgroundColor: colors.surface,
    borderColor: colors.border,
    borderRadius: 14,
    borderWidth: 1,
    gap: 7,
    padding: 20,
  },
  provider: { color: colors.text, fontSize: 18, fontWeight: '800' },
  product: { color: colors.secondary, fontSize: 13 },
  fare: { color: colors.primary, fontSize: 30, fontWeight: '900', marginTop: 8 },
  meta: { color: colors.secondary, fontSize: 12 },
  confirmRow: { alignItems: 'center', flexDirection: 'row', gap: 12 },
  checkbox: {
    alignItems: 'center',
    borderColor: colors.border,
    borderRadius: 6,
    borderWidth: 1,
    height: 26,
    justifyContent: 'center',
    width: 26,
  },
  checked: { backgroundColor: colors.primary, borderColor: colors.primary },
  check: { color: colors.background, fontWeight: '900' },
  confirmText: { color: colors.text, flex: 1, lineHeight: 21 },
});
