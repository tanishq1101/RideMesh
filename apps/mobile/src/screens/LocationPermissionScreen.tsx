import { useState } from 'react';
import { StyleSheet, Text, View } from 'react-native';
import type { NativeStackScreenProps } from '@react-navigation/native-stack';
import * as Location from 'expo-location';

import { PrimaryButton, SecondaryButton, StatusMessage } from '../components/ui';
import type { RootStackParamList } from '../navigation/types';
import { colors } from '../theme';

type Props = NativeStackScreenProps<
  RootStackParamList,
  'LocationPermission'
>;

export function LocationPermissionScreen({ navigation }: Props) {
  const [loading, setLoading] = useState(false);
  const [message, setMessage] = useState<string | null>(null);

  async function useCurrentLocation(): Promise<void> {
    setLoading(true);
    setMessage(null);
    try {
      const permission = await Location.requestForegroundPermissionsAsync();
      if (permission.status !== 'granted') {
        setMessage(
          'Location permission was not granted. You can choose pickup manually.',
        );
        return;
      }
      const position = await Location.getCurrentPositionAsync({
        accuracy: Location.Accuracy.Balanced,
      });
      navigation.replace('Home', {
        pickup: {
          placeId: `device-current-${position.timestamp}`,
          latitude: position.coords.latitude,
          longitude: position.coords.longitude,
          displayAddress: 'Current GPS location',
        },
      });
    } catch {
      setMessage('Current location is unavailable. Choose pickup manually.');
    } finally {
      setLoading(false);
    }
  }

  return (
    <View style={styles.container}>
      <View style={styles.icon}><Text style={styles.iconText}>⌖</Text></View>
      <Text style={styles.eyebrow}>LOCATION ACCESS</Text>
      <Text accessibilityRole="header" style={styles.title}>Choose your pickup</Text>
      <Text style={styles.body}>
        RideMitra requests foreground location only. It does not derive
        location from radio signals and does not request background access.
      </Text>
      {message !== null && <StatusMessage tone="warning">{message}</StatusMessage>}
      <PrimaryButton
        loading={loading}
        onPress={() => void useCurrentLocation()}
      >
        Use current location
      </PrimaryButton>
      <SecondaryButton onPress={() => navigation.replace('Home')}>
        Choose pickup manually
      </SecondaryButton>
    </View>
  );
}

const styles = StyleSheet.create({
  container: {
    backgroundColor: colors.background,
    flex: 1,
    gap: 20,
    justifyContent: 'center',
    padding: 24,
  },
  icon: { alignItems: 'center', backgroundColor: '#211A34', borderColor: '#5B21B6', borderRadius: 24, borderWidth: 1, height: 48, justifyContent: 'center', width: 48 },
  iconText: { color: colors.primary, fontSize: 28 },
  eyebrow: { color: colors.primary, fontSize: 10, fontWeight: '800', letterSpacing: 1.5 },
  title: { color: colors.text, fontSize: 30, fontWeight: '800', letterSpacing: -0.7 },
  body: { color: colors.secondary, fontSize: 16, lineHeight: 24 },
});
