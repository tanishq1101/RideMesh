import { useEffect, useState } from 'react';
import { Pressable, ScrollView, StyleSheet, Text, View } from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import type { NativeStackScreenProps } from '@react-navigation/native-stack';
import type { NotificationView } from '@ridemitra/contracts';

import { ApiError, apiRequest } from '../api/api-client';
import { SandboxNotice, StatusMessage } from '../components/ui';
import type { RootStackParamList } from '../navigation/types';
import { colors } from '../theme';

type Props = NativeStackScreenProps<RootStackParamList, 'Notifications'>;

export function NotificationsScreen({ navigation }: Props) {
  const [items, setItems] = useState<NotificationView[]>([]);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    void apiRequest<NotificationView[]>('/notifications')
      .then(setItems)
      .catch((requestError) =>
        setError(
          requestError instanceof ApiError
            ? requestError.message
            : 'Unable to load updates',
        ),
      );
  }, []);

  async function open(item: NotificationView): Promise<void> {
    if (item.status !== 'READ') {
      const changed = await apiRequest<NotificationView>(
        `/notifications/${item.notificationId}/read`,
        { method: 'POST' },
      );
      setItems((current) =>
        current.map((candidate) =>
          candidate.notificationId === changed.notificationId
            ? changed
            : candidate,
        ),
      );
    }
    if (item.rideId !== null) {
      navigation.navigate('RideDetails', { rideId: item.rideId });
    }
  }

  return (
    <SafeAreaView style={styles.safe} edges={['bottom']}>
      <ScrollView contentContainerStyle={styles.container}>
        <SandboxNotice />
        {error !== null && <StatusMessage>{error}</StatusMessage>}
        {error === null && items.length === 0 && (
          <StatusMessage tone="muted">No ride updates yet.</StatusMessage>
        )}
        {items.map((item) => (
          <Pressable
            key={item.notificationId}
            onPress={() => void open(item)}
            style={[styles.card, item.status !== 'READ' && styles.unread]}
          >
            <View style={styles.row}>
              <Text style={styles.title}>{item.title}</Text>
              <Text style={styles.status}>{item.status}</Text>
            </View>
            <Text style={styles.message}>{item.message}</Text>
            <Text style={styles.time}>
              {new Date(item.createdAt).toLocaleString()}
            </Text>
          </Pressable>
        ))}
      </ScrollView>
    </SafeAreaView>
  );
}

const styles = StyleSheet.create({
  safe: { backgroundColor: colors.background, flex: 1 },
  container: { gap: 12, padding: 20, paddingBottom: 40 },
  card: { backgroundColor: colors.surface, borderColor: colors.border, borderRadius: 12, borderWidth: 1, gap: 6, padding: 15 },
  unread: { borderColor: colors.primary },
  row: { alignItems: 'center', flexDirection: 'row', justifyContent: 'space-between' },
  title: { color: colors.text, fontWeight: '800' },
  status: { color: colors.primary, fontSize: 9, fontWeight: '900' },
  message: { color: colors.secondary, lineHeight: 19 },
  time: { color: colors.muted, fontSize: 10 },
});
