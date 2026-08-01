import { useEffect, useState } from 'react';
import { ActivityIndicator, StyleSheet, View } from 'react-native';
import { NavigationContainer, DarkTheme } from '@react-navigation/native';
import { createNativeStackNavigator } from '@react-navigation/native-stack';
import { SafeAreaProvider } from 'react-native-safe-area-context';
import type { VerifyOtpResponse } from '@ridemitra/contracts';

import { apiRequest } from './src/api/api-client';
import {
  sessionStore,
  type StoredSession,
} from './src/api/session-store';
import type { RootStackParamList } from './src/navigation/types';
import { CompareScreen } from './src/screens/CompareScreen';
import { ConsentScreen } from './src/screens/ConsentScreen';
import { HomeScreen } from './src/screens/HomeScreen';
import { LocationPermissionScreen } from './src/screens/LocationPermissionScreen';
import { LoginScreen } from './src/screens/LoginScreen';
import { PlaceSearchScreen } from './src/screens/PlaceSearchScreen';
import { VerifyOtpScreen } from './src/screens/VerifyOtpScreen';
import { QuoteDetailsScreen } from './src/screens/QuoteDetailsScreen';
import { BookingsScreen } from './src/screens/BookingsScreen';
import { ActiveRidesScreen } from './src/screens/ActiveRidesScreen';
import { RideDetailsScreen } from './src/screens/RideDetailsScreen';
import { NotificationsScreen } from './src/screens/NotificationsScreen';
import { colors } from './src/theme';

const Stack = createNativeStackNavigator<RootStackParamList>();

const navigationTheme = {
  ...DarkTheme,
  colors: {
    ...DarkTheme.colors,
    background: colors.background,
    card: colors.background,
    border: colors.border,
    primary: colors.primary,
    text: colors.text,
  },
};

export default function App() {
  const [session, setSession] = useState<StoredSession | null | undefined>(
    undefined,
  );

  useEffect(() => {
    void sessionStore.get().then(setSession);
  }, []);

  async function logout(): Promise<void> {
    try {
      await apiRequest('/auth/logout', {
        method: 'POST',
        body: { revokeDevice: false },
      });
    } finally {
      await sessionStore.clear();
      setSession(null);
    }
  }

  if (session === undefined) {
    return (
      <View style={styles.loading}>
        <ActivityIndicator color={colors.primary} />
      </View>
    );
  }

  return (
    <SafeAreaProvider>
      <NavigationContainer theme={navigationTheme}>
        {session === null ? (
          <Stack.Navigator screenOptions={{ headerShown: false }}>
            <Stack.Screen component={LoginScreen} name="Login" />
            <Stack.Screen name="VerifyOtp">
              {(props) => (
                <VerifyOtpScreen
                  {...props}
                  onAuthenticated={(authenticated: VerifyOtpResponse) =>
                    setSession(authenticated)
                  }
                />
              )}
            </Stack.Screen>
          </Stack.Navigator>
        ) : (
          <Stack.Navigator
            initialRouteName="Consent"
            screenOptions={{
              contentStyle: { backgroundColor: colors.background },
              headerStyle: { backgroundColor: colors.background },
              headerTintColor: colors.text,
            }}
          >
            <Stack.Screen
              component={ConsentScreen}
              name="Consent"
              options={{ headerShown: false }}
            />
            <Stack.Screen
              component={LocationPermissionScreen}
              name="LocationPermission"
              options={{ headerShown: false }}
            />
            <Stack.Screen name="Home" options={{ headerShown: false }}>
              {(props) => (
                <HomeScreen {...props} onLogout={() => void logout()} />
              )}
            </Stack.Screen>
            <Stack.Screen
              component={PlaceSearchScreen}
              name="PlaceSearch"
              options={{ headerShown: false }}
            />
            <Stack.Screen
              component={CompareScreen}
              name="Compare"
              options={{ headerShown: false }}
            />
            <Stack.Screen
              component={QuoteDetailsScreen}
              name="QuoteDetails"
              options={{ headerShown: false }}
            />
            <Stack.Screen
              component={BookingsScreen}
              name="Bookings"
              options={{ title: 'Bookings' }}
            />
            <Stack.Screen
              component={ActiveRidesScreen}
              name="ActiveRides"
              options={{ title: 'Active rides' }}
            />
            <Stack.Screen
              component={RideDetailsScreen}
              name="RideDetails"
              options={{ headerShown: false }}
            />
            <Stack.Screen
              component={NotificationsScreen}
              name="Notifications"
              options={{ title: 'Updates' }}
            />
          </Stack.Navigator>
        )}
      </NavigationContainer>
    </SafeAreaProvider>
  );
}

const styles = StyleSheet.create({
  loading: {
    alignItems: 'center',
    backgroundColor: colors.background,
    flex: 1,
    justifyContent: 'center',
  },
});
