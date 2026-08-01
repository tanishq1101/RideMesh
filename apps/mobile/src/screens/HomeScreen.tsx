import { useEffect, useState } from 'react';
import { Pressable, ScrollView, StyleSheet, Text, View } from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import type { NativeStackScreenProps } from '@react-navigation/native-stack';
import type { GeoPoint, NormalisedMode, SavedPlaceView } from '@ridemitra/contracts';

import { apiRequest } from '../api/api-client';
import { PrimaryButton, SandboxNotice, StatusMessage } from '../components/ui';
import type { RootStackParamList } from '../navigation/types';
import { colors } from '../theme';

type Props = NativeStackScreenProps<RootStackParamList, 'Home'> & { onLogout: () => void };
const MODES: { label: string; value: NormalisedMode; symbol: string }[] = [
  { label: 'Bike', value: 'BIKE', symbol: '⌁' },
  { label: 'Auto', value: 'AUTO_TAXI', symbol: '◈' },
  { label: 'Car', value: 'CAR', symbol: '▰' },
];

export function HomeScreen({ navigation, route, onLogout }: Props) {
  const [mode, setMode] = useState<NormalisedMode>('CAR');
  const [pickup, setPickup] = useState<GeoPoint | undefined>(route.params?.pickup);
  const [savedPlaces, setSavedPlaces] = useState<SavedPlaceView[]>([]);
  const [savedError, setSavedError] = useState(false);
  useEffect(() => { if (route.params?.pickup !== undefined) setPickup(route.params.pickup); }, [route.params?.pickup]);
  useEffect(() => { void apiRequest<SavedPlaceView[]>('/places/saved').then(setSavedPlaces).catch(() => setSavedError(true)); }, []);

  return <SafeAreaView style={styles.safe} edges={['top']}><ScrollView contentContainerStyle={styles.container}>
    <View style={styles.header}>
      <View><Text style={styles.brand}>RideMitra</Text><Text style={styles.hello}>Your ride, your choice.</Text></View>
      <Pressable accessibilityLabel="Log out" accessibilityRole="button" onPress={onLogout} style={styles.profile}><Text style={styles.profileText}>RM</Text></Pressable>
    </View>
    <SandboxNotice />
    <View style={styles.quickRow}>
      <Pressable onPress={() => navigation.navigate('ActiveRides')} style={styles.quick}>
        <Text style={styles.quickTitle}>ACTIVE RIDES</Text>
        <Text style={styles.quickText}>Track independent trips</Text>
      </Pressable>
      <Pressable onPress={() => navigation.navigate('Notifications')} style={styles.quick}>
        <Text style={styles.quickTitle}>UPDATES</Text>
        <Text style={styles.quickText}>Ride notifications</Text>
      </Pressable>
    </View>
    <View style={styles.locationBlock}>
      <View style={styles.locationTop}><Text style={styles.eyebrow}>PICKUP</Text><Pressable onPress={() => navigation.navigate('PlaceSearch', { kind: 'pickup', mode })}><Text style={styles.change}>CHANGE</Text></Pressable></View>
      <Pressable accessibilityRole="button" onPress={() => navigation.navigate('PlaceSearch', { kind: 'pickup', mode })} style={styles.locationRow}>
        <Text style={styles.pin}>⌖</Text><Text numberOfLines={2} style={styles.locationText}>{pickup?.displayAddress ?? 'Choose your pickup location'}</Text><Text style={styles.arrow}>›</Text>
      </Pressable>
    </View>
    {savedPlaces.length > 0 && <View style={styles.savedBlock}>
      <Text style={styles.sectionTitle}>SAVED PLACES</Text>
      <View style={styles.savedList}>{savedPlaces.map((saved) => <Pressable key={saved.id} onPress={() => setPickup(saved)} style={styles.saved}>
        <View style={styles.savedIcon}><Text style={styles.savedIconText}>⌂</Text></View><View style={styles.savedCopy}><Text style={styles.savedTitle}>{saved.label}</Text><Text numberOfLines={1} style={styles.savedAddress}>{saved.displayAddress}</Text></View>
      </Pressable>)}</View>
    </View>}
    {savedError && <StatusMessage tone="muted">Saved places are unavailable; comparison still works.</StatusMessage>}
    <View><Text style={styles.sectionTitle}>CHOOSE MODE</Text><View style={styles.modeRow}>{MODES.map((candidate) => <Pressable accessibilityRole="button" accessibilityState={{ selected: candidate.value === mode }} key={candidate.value} onPress={() => setMode(candidate.value)} style={[styles.modeButton, candidate.value === mode && styles.modeSelected]}>
      <View style={[styles.modeIcon, candidate.value === mode && styles.modeIconSelected]}><Text style={[styles.modeSymbol, candidate.value === mode && styles.modeSymbolSelected]}>{candidate.symbol}</Text></View><Text style={[styles.modeText, candidate.value === mode && styles.modeTextSelected]}>{candidate.label}</Text>
    </Pressable>)}</View></View>
    <View style={styles.destination}><Text style={styles.sectionTitle}>DESTINATION</Text><Pressable accessibilityRole="button" disabled={pickup === undefined} onPress={() => { if (pickup !== undefined) navigation.navigate('PlaceSearch', { kind: 'destination', pickup, mode }); }} style={[styles.destinationInput, pickup === undefined && styles.destinationDisabled]}>
      <Text style={styles.search}>⌕</Text><Text style={styles.destinationText}>Where to?</Text><Text style={styles.arrow}>›</Text>
    </Pressable></View>
    <PrimaryButton disabled={pickup === undefined} onPress={() => { if (pickup !== undefined) navigation.navigate('PlaceSearch', { kind: 'destination', pickup, mode }); }}>Search rides</PrimaryButton>
    <View style={styles.trustRow}><View style={styles.trust}><Text style={styles.trustSymbol}>✓</Text><Text style={styles.trustText}>PRIVACY-FIRST</Text></View><View style={styles.trust}><Text style={[styles.trustSymbol, styles.green]}>●</Text><Text style={styles.trustText}>LIVE COMPARISON</Text></View></View>
  </ScrollView></SafeAreaView>;
}

const styles = StyleSheet.create({
  safe: { backgroundColor: colors.background, flex: 1 }, container: { gap: 22, padding: 20, paddingBottom: 38 },
  header: { alignItems: 'center', flexDirection: 'row', justifyContent: 'space-between' }, brand: { color: colors.primary, fontSize: 23, fontWeight: '800', letterSpacing: -0.6 }, hello: { color: colors.secondary, fontSize: 12, marginTop: 3 }, profile: { alignItems: 'center', backgroundColor: '#211A34', borderColor: '#5B21B6', borderRadius: 20, borderWidth: 1, height: 40, justifyContent: 'center', width: 40 }, profileText: { color: colors.primary, fontSize: 12, fontWeight: '900' },
  quickRow: { flexDirection: 'row', gap: 10 }, quick: { backgroundColor: colors.surface, borderColor: colors.border, borderRadius: 12, borderWidth: 1, flex: 1, gap: 4, padding: 14 }, quickTitle: { color: colors.primary, fontSize: 10, fontWeight: '900', letterSpacing: 0.8 }, quickText: { color: colors.secondary, fontSize: 11 },
  locationBlock: { backgroundColor: colors.surface, borderColor: colors.border, borderRadius: 14, borderWidth: 1, padding: 16 }, locationTop: { alignItems: 'center', flexDirection: 'row', justifyContent: 'space-between' }, eyebrow: { color: colors.secondary, fontSize: 10, fontWeight: '800', letterSpacing: 1.25 }, change: { color: colors.primary, fontSize: 10, fontWeight: '800', letterSpacing: 1 }, locationRow: { alignItems: 'center', flexDirection: 'row', gap: 12, marginTop: 14 }, pin: { color: colors.primary, fontSize: 23 }, locationText: { color: colors.text, flex: 1, fontSize: 15, fontWeight: '600', lineHeight: 21 }, arrow: { color: colors.muted, fontSize: 25 },
  sectionTitle: { color: colors.secondary, fontSize: 10, fontWeight: '800', letterSpacing: 1.35, marginBottom: 10 }, savedBlock: {}, savedList: { backgroundColor: colors.surface, borderColor: colors.border, borderRadius: 12, borderWidth: 1 }, saved: { alignItems: 'center', borderBottomColor: colors.border, borderBottomWidth: 1, flexDirection: 'row', gap: 12, padding: 14 }, savedIcon: { alignItems: 'center', backgroundColor: colors.surfaceHigh, borderRadius: 8, height: 30, justifyContent: 'center', width: 30 }, savedIconText: { color: colors.primary, fontSize: 16 }, savedCopy: { flex: 1 }, savedTitle: { color: colors.text, fontSize: 14, fontWeight: '700' }, savedAddress: { color: colors.muted, fontSize: 12, marginTop: 2 },
  modeRow: { flexDirection: 'row', gap: 10 }, modeButton: { alignItems: 'center', backgroundColor: colors.surface, borderColor: colors.border, borderRadius: 12, borderWidth: 1, flex: 1, gap: 8, paddingVertical: 13 }, modeSelected: { backgroundColor: '#171324', borderColor: colors.primary }, modeIcon: { alignItems: 'center', backgroundColor: colors.surfaceHigh, borderRadius: 22, height: 44, justifyContent: 'center', width: 44 }, modeIconSelected: { backgroundColor: '#2E1F50' }, modeSymbol: { color: colors.secondary, fontSize: 20 }, modeSymbolSelected: { color: colors.primary }, modeText: { color: colors.secondary, fontSize: 11, fontWeight: '800', textTransform: 'uppercase' }, modeTextSelected: { color: colors.text },
  destination: {}, destinationInput: { alignItems: 'center', backgroundColor: colors.surfaceLow, borderColor: colors.border, borderRadius: 12, borderWidth: 1, flexDirection: 'row', gap: 12, minHeight: 58, paddingHorizontal: 16 }, destinationDisabled: { opacity: 0.55 }, search: { color: colors.primary, fontSize: 25 }, destinationText: { color: colors.secondary, flex: 1, fontSize: 16 }, trustRow: { flexDirection: 'row', gap: 10 }, trust: { alignItems: 'center', backgroundColor: colors.surfaceLow, borderColor: colors.border, borderRadius: 10, borderWidth: 1, flex: 1, flexDirection: 'row', gap: 7, padding: 11 }, trustSymbol: { color: colors.primary, fontSize: 12 }, green: { color: colors.success }, trustText: { color: colors.secondary, fontSize: 8, fontWeight: '800', letterSpacing: 0.5 },
});
