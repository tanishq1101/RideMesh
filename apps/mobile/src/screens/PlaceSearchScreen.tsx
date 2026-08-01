import { useEffect, useMemo, useState } from 'react';
import { ActivityIndicator, Pressable, ScrollView, StyleSheet, Text, TextInput, View } from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import type { NativeStackScreenProps } from '@react-navigation/native-stack';
import type { GeoPoint, PlaceAutocompleteResponse, PlaceSuggestion } from '@ridemitra/contracts';
import * as Crypto from 'expo-crypto';

import { ApiError, apiRequest } from '../api/api-client';
import { StatusMessage } from '../components/ui';
import type { RootStackParamList } from '../navigation/types';
import { colors } from '../theme';

type Props = NativeStackScreenProps<RootStackParamList, 'PlaceSearch'>;

export function PlaceSearchScreen({ navigation, route }: Props) {
  const [query, setQuery] = useState(''); const [suggestions, setSuggestions] = useState<PlaceSuggestion[]>([]); const [loading, setLoading] = useState(false); const [error, setError] = useState<string | null>(null); const [savedMessage, setSavedMessage] = useState<string | null>(null); const [searched, setSearched] = useState(false);
  const sessionToken = useMemo(() => Crypto.randomUUID(), []);
  useEffect(() => { if (query.trim().length < 2) { setSuggestions([]); setSearched(false); return; } const timer = setTimeout(() => void search(), 350); return () => clearTimeout(timer); }, [query]);
  async function search(): Promise<void> { setLoading(true); setError(null); try { const bias = route.params.pickup; const parameters = new URLSearchParams({ query: query.trim(), sessionToken, ...(bias === undefined ? {} : { latitude: String(bias.latitude), longitude: String(bias.longitude) }) }); const result = await apiRequest<PlaceAutocompleteResponse>(`/places/autocomplete?${parameters.toString()}`); setSuggestions(result.suggestions); setSearched(true); } catch (requestError) { setError(requestError instanceof ApiError ? requestError.message : 'Place search failed'); } finally { setLoading(false); } }
  function select(suggestion: PlaceSuggestion): void { const point = toGeoPoint(suggestion); if (route.params.kind === 'pickup') { navigation.navigate('Home', { pickup: point }); return; } if (route.params.pickup !== undefined) navigation.navigate('Compare', { pickup: route.params.pickup, destination: point, mode: route.params.mode }); }
  async function save(suggestion: PlaceSuggestion): Promise<void> { setSavedMessage(null); try { await apiRequest('/places/saved', { method: 'POST', body: { label: suggestion.primaryText, place: toGeoPoint(suggestion) } }); setSavedMessage(`${suggestion.primaryText} saved.`); } catch (requestError) { setError(requestError instanceof ApiError ? requestError.message : 'Unable to save this place'); } }
  const heading = route.params.kind === 'pickup' ? 'Search pickup' : 'Search destination';
  return <SafeAreaView style={styles.safe} edges={['top']}><ScrollView contentContainerStyle={styles.container} keyboardShouldPersistTaps="handled">
    <Pressable onPress={() => navigation.goBack()} style={styles.back}><Text style={styles.backText}>‹</Text><Text style={styles.backLabel}>BACK</Text></Pressable>
    <Text style={styles.eyebrow}>PLACE SEARCH</Text><Text accessibilityRole="header" style={styles.title}>{heading}</Text>
    <View style={styles.searchBox}><Text style={styles.searchGlyph}>⌕</Text><TextInput accessibilityLabel="Search Indian sandbox locations" autoFocus onChangeText={setQuery} placeholder="Try Bandra, Mumbai, Delhi…" placeholderTextColor={colors.muted} style={styles.input} value={query} /></View>
    {loading && <ActivityIndicator color={colors.primary} />} {error !== null && <StatusMessage>{error}</StatusMessage>} {savedMessage !== null && <StatusMessage tone="muted">{savedMessage}</StatusMessage>}
    {!loading && searched && suggestions.length === 0 && <StatusMessage tone="muted">No sandbox places match this search.</StatusMessage>}
    {suggestions.map((suggestion) => <View key={suggestion.placeId} style={styles.suggestion}><Pressable accessibilityRole="button" onPress={() => select(suggestion)} style={styles.suggestionMain}><View style={styles.placeIcon}><Text style={styles.placeIconText}>⌖</Text></View><View style={styles.copy}><Text style={styles.primary}>{suggestion.primaryText}</Text><Text style={styles.secondary}>{suggestion.secondaryText}</Text><Text style={styles.sandbox}>SANDBOX RESULT</Text></View><Text style={styles.chevron}>›</Text></Pressable><Pressable accessibilityRole="button" onPress={() => void save(suggestion)} style={styles.saveButton}><Text style={styles.save}>SAVE PLACE</Text></Pressable></View>)}
  </ScrollView></SafeAreaView>;
}
function toGeoPoint(suggestion: PlaceSuggestion): GeoPoint { return { placeId: suggestion.placeId, displayAddress: suggestion.displayAddress, latitude: suggestion.location.latitude, longitude: suggestion.location.longitude }; }
const styles = StyleSheet.create({
  safe: { backgroundColor: colors.background, flex: 1 }, container: { gap: 14, padding: 20, paddingBottom: 32 }, back: { alignItems: 'center', flexDirection: 'row', gap: 4 }, backText: { color: colors.primary, fontSize: 30, lineHeight: 28 }, backLabel: { color: colors.secondary, fontSize: 10, fontWeight: '800', letterSpacing: 1.1 }, eyebrow: { color: colors.primary, fontSize: 10, fontWeight: '800', letterSpacing: 1.4, marginTop: 6 }, title: { color: colors.text, fontSize: 28, fontWeight: '800', letterSpacing: -0.6 },
  searchBox: { alignItems: 'center', backgroundColor: colors.surfaceLow, borderColor: colors.border, borderRadius: 12, borderWidth: 1, flexDirection: 'row', minHeight: 56, paddingHorizontal: 15 }, searchGlyph: { color: colors.primary, fontSize: 24 }, input: { color: colors.text, flex: 1, fontSize: 16, paddingHorizontal: 11, paddingVertical: 14 },
  suggestion: { backgroundColor: colors.surface, borderColor: colors.border, borderRadius: 12, borderWidth: 1, overflow: 'hidden' }, suggestionMain: { alignItems: 'center', flexDirection: 'row', padding: 15 }, placeIcon: { alignItems: 'center', backgroundColor: colors.surfaceHigh, borderRadius: 9, height: 36, justifyContent: 'center', width: 36 }, placeIconText: { color: colors.primary, fontSize: 18 }, copy: { flex: 1, marginLeft: 12 }, primary: { color: colors.text, fontSize: 16, fontWeight: '700' }, secondary: { color: colors.secondary, fontSize: 12, marginTop: 3 }, sandbox: { color: colors.warning, fontSize: 9, fontWeight: '800', letterSpacing: 0.8, marginTop: 7 }, chevron: { color: colors.muted, fontSize: 24 }, saveButton: { borderTopColor: colors.border, borderTopWidth: 1, paddingHorizontal: 15, paddingVertical: 10 }, save: { color: colors.primary, fontSize: 11, fontWeight: '800', letterSpacing: 0.6 },
});
