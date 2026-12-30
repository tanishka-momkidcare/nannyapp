import React, {useCallback, useEffect, useRef, useState} from 'react';
import {getCurrentJobLocation, getCurrentPosition} from '../../services/location/currentPosition';
import {isApproximateOnly} from '../../services/location/permissions';
import AsyncStorage from '@react-native-async-storage/async-storage';
import {
  ActivityIndicator,
  FlatList,
  Alert,
  StatusBar,
  StyleSheet,
  Text,
  TextInput,
  TouchableOpacity,
  View,
} from 'react-native';
import {SafeAreaView} from 'react-native-safe-area-context';
import Ionicons from 'react-native-vector-icons/Ionicons';
import {useNavigation} from '@react-navigation/native';
import type {NativeStackNavigationProp} from '@react-navigation/native-stack';

import {useAuth, useTheme} from '../../context';
import {ScreenHeader} from '../../components/ScreenHeader';
import {BorderRadius, FontSizes, Spacing, GOOGLE_MAPS_API_KEY} from '../../constants';
import type {AppStackParamList} from '../../navigation/types';

type PlacePrediction = {
  place_id: string;
  description: string;
  structured_formatting: {
    main_text: string;
    secondary_text: string;
  };
};

type RecentSearch = {
  id: string;
  main: string;
  secondary: string;
  lat: number;
  lng: number;
  timestamp: number;
};

const RECENT_STORAGE_KEY = '@nannyapp_recent_location_edits';
const MAX_RECENTS = 5;

async function searchPlaces(query: string, anchor: {lat: number; lng: number} | null): Promise<PlacePrediction[]> {
  if (query.trim().length < 2) return [];

  try {
    const url =
      `https://maps.googleapis.com/maps/api/place/autocomplete/json` +
      `?input=${encodeURIComponent(query)}` +
      (anchor ? `&location=${anchor.lat},${anchor.lng}&radius=50000` : '') +
      `&language=hi` +
      `&components=country:in` +
      `&key=${GOOGLE_MAPS_API_KEY}`;

    const res = await fetch(url);
    const data = await res.json();
    return data.predictions || [];
  } catch {
    return [];
  }
}

async function getPlaceDetails(placeId: string): Promise<{lat: number; lng: number} | null> {
  try {
    const url =
      `https://maps.googleapis.com/maps/api/place/details/json` +
      `?place_id=${placeId}` +
      `&fields=geometry` +
      `&key=${GOOGLE_MAPS_API_KEY}`;
    const res = await fetch(url);
    const data = await res.json();

    const loc = data.result?.geometry?.location;
    if (!Number.isFinite(loc?.lat) || !Number.isFinite(loc?.lng)) return null;

    return {lat: loc.lat, lng: loc.lng};
  } catch {
    return null;
  }
}

async function loadRecents(): Promise<RecentSearch[]> {
  try {
    const raw = await AsyncStorage.getItem(RECENT_STORAGE_KEY);
    return raw ? JSON.parse(raw) : [];
  } catch {
    return [];
  }
}

async function saveRecent(item: RecentSearch) {
  try {
    const existing = await loadRecents();
    const deduped = existing.filter(r => r.id !== item.id);
    const updated = [item, ...deduped].slice(0, MAX_RECENTS);
    await AsyncStorage.setItem(RECENT_STORAGE_KEY, JSON.stringify(updated));
  } catch {}
}

async function clearRecents() {
  try {
    await AsyncStorage.removeItem(RECENT_STORAGE_KEY);
  } catch {}
}

export function EditLocationScreen() {
  const navigation = useNavigation<NativeStackNavigationProp<AppStackParamList, 'EditLocation'>>();
  const {colors, isDark} = useTheme();
  const {saveJobLocation, hasJobLocation, locationAccess} = useAuth();
  const searchOnly = isApproximateOnly(locationAccess);

  const [query, setQuery] = useState('');
  const [results, setResults] = useState<PlacePrediction[]>([]);
  const [recents, setRecents] = useState<RecentSearch[]>([]);
  const [loading, setLoading] = useState(false);
  const [gpsLoading, setGpsLoading] = useState(false);
  const [saving, setSaving] = useState(false);
  const anchor = useRef<{lat: number; lng: number} | null>(null);
  const pending = useRef(false);
  const searchVersion = useRef(0);

  const debounceRef = useRef<ReturnType<typeof setTimeout> | null>(null);
  const inputRef = useRef<TextInput>(null);

  useEffect(() => {
    const focusTimer = setTimeout(() => inputRef.current?.focus(), 250);
    void loadRecents().then(setRecents);
    return () => {
      clearTimeout(focusTimer);
      if (debounceRef.current) clearTimeout(debounceRef.current);
      searchVersion.current += 1;
    };
  }, []);

  useEffect(() => {
    if (searchOnly) return;
    let active = true;
    getCurrentPosition().then(({coords}) => {
      if (active) anchor.current = {lat: coords.latitude, lng: coords.longitude};
    }).catch(() => console.warn('[JobLocation] Search proximity unavailable'));
    return () => {
      active = false;
      anchor.current = null;
    };
  }, [searchOnly]);

  async function selectLocation(resolve: () => Promise<{label: string; lat: number; lng: number; recent?: RecentSearch}>) {
    if (pending.current) return;
    pending.current = true;
    setGpsLoading(true);
    try {
      const {label, lat, lng, recent} = await resolve();
      if (!navigation.isFocused()) return;
      setSaving(true);
      await saveJobLocation(label, lat, lng);
      if (recent) void saveRecent(recent);
      // The first save replaces the setup stack; only an existing profile edit should pop.
      if (hasJobLocation && navigation.isFocused() && navigation.canGoBack()) {
        navigation.goBack();
      }
    } catch (error) {
      console.warn('[JobLocation] Selection failed', error instanceof Error ? error.message : 'GPS unavailable');
      Alert.alert('लोकेशन सेव नहीं हुई', 'कृपया फिर से कोशिश करें या दूसरा एरिया चुनें।');
    } finally {
      pending.current = false;
      setSaving(false);
      setGpsLoading(false);
    }
  }

  const handleSearch = useCallback((text: string) => {
    const version = ++searchVersion.current;
    setQuery(text);
    if (debounceRef.current) clearTimeout(debounceRef.current);

    if (text.trim().length < 2) {
      setLoading(false);
      setResults([]);
      return;
    }

    setLoading(true);
    debounceRef.current = setTimeout(async () => {
      const predictions = await searchPlaces(text, anchor.current);
      if (version !== searchVersion.current) return;
      setResults(predictions);
      setLoading(false);
    }, 350);
  }, []);

  function fromRecent(recent: RecentSearch) {
    const label = recent.main + (recent.secondary ? `, ${recent.secondary}` : '');
    return {label, lat: recent.lat, lng: recent.lng, recent};
  }

  function handleSelectPlace(prediction: PlacePrediction) {
    return selectLocation(async () => {
      const details = await getPlaceDetails(prediction.place_id);
      if (!details) throw new Error('Selected place has no coordinates');
      return fromRecent({
        id: prediction.place_id,
        main: prediction.structured_formatting.main_text,
        secondary: prediction.structured_formatting.secondary_text,
        ...details,
        timestamp: Date.now(),
      });
    });
  }

  function handleUseCurrentLocation() {
    return selectLocation(getCurrentJobLocation);
  }

  const handleClearRecents = useCallback(async () => {
    await clearRecents();
    setRecents([]);
  }, []);

  const showRecents = query.trim().length < 2 && recents.length > 0;

  return (
    <SafeAreaView style={[s.safe, {backgroundColor: colors.background}]}> 
      <StatusBar barStyle={isDark ? 'light-content' : 'dark-content'} backgroundColor={colors.background} />

      <ScreenHeader title="Job Location" />

      <View style={s.header}>
        <View style={[s.searchBox, {backgroundColor: colors.inputBackground, borderColor: colors.inputBorder}]}> 
          <Ionicons name="search-outline" size={18} color={colors.inputPlaceholder} style={{marginRight: 8}} />
          <TextInput
            ref={inputRef}
            style={[s.searchInput, {color: colors.inputText}]}
            placeholder="नई लोकेशन खोजें"
            placeholderTextColor={colors.inputPlaceholder}
            value={query}
            onChangeText={handleSearch}
            returnKeyType="search"
            autoCorrect={false}
          />
          {query.length > 0 ? (
            <TouchableOpacity onPress={() => handleSearch('')}>
              <Ionicons name="close-circle" size={18} color={colors.textMuted} />
            </TouchableOpacity>
          ) : null}
        </View>
      </View>

      {!searchOnly && <TouchableOpacity
        style={[
          s.gpsCard,
          {
            backgroundColor: isDark ? colors.surface : colors.iconCircleBackground,
            borderColor: isDark ? colors.inputBorder : colors.primaryLight,
          },
        ]}
        onPress={handleUseCurrentLocation}
        disabled={gpsLoading}
        activeOpacity={0.75}>
        <View style={[s.gpsIconWrap, {backgroundColor: colors.primaryLight}]}> 
          {gpsLoading
            ? <ActivityIndicator size="small" color={colors.primary} />
            : <Ionicons name="locate" size={17} color={colors.primary} />}
        </View>
        <View style={{flex: 1}}>
          <Text style={[s.gpsTitle, {color: colors.text}]}>वर्तमान लोकेशन उपयोग करें</Text>
          <Text style={[s.gpsSub, {color: colors.textMuted}]}>
            {saving ? 'सेव हो रहा है...' : gpsLoading ? 'लोकेशन ढूंढ रहे हैं...' : 'GPS से ऑटो लोकेशन चुनें'}
          </Text>
        </View>
        <Ionicons name="chevron-forward" size={16} color={colors.textMuted} />
      </TouchableOpacity>}

      {showRecents ? (
        <View style={s.listWrap}>
          <View style={s.recentHeader}>
            <Text style={[s.sectionTitle, {color: colors.text}]}>हाल की खोज</Text>
            <TouchableOpacity onPress={handleClearRecents}>
              <Text style={[s.clearText, {color: colors.primary}]}>Clear</Text>
            </TouchableOpacity>
          </View>
          <FlatList
            data={recents}
            keyExtractor={item => item.id}
            renderItem={({item}) => (
              <TouchableOpacity
                style={[s.resultItem, {backgroundColor: colors.background}]}
                activeOpacity={0.65}
                disabled={gpsLoading}
                onPress={() => selectLocation(async () => fromRecent(item))}>
                <View style={[s.resultIconWrap, {backgroundColor: isDark ? colors.accentSurface : colors.cardWarm}]}>
                  <Ionicons name="time-outline" size={18} color={colors.accent} />
                </View>
                <View style={s.resultTextWrap}>
                  <Text style={[s.resultMain, {color: colors.text}]} numberOfLines={1}>{item.main}</Text>
                  <Text style={[s.resultSub, {color: colors.textMuted}]} numberOfLines={1}>{item.secondary}</Text>
                </View>
                <Ionicons name="arrow-forward-outline" size={16} color={colors.textMuted} />
              </TouchableOpacity>
            )}
            ItemSeparatorComponent={() => <View style={[s.sep, {backgroundColor: colors.divider}]} />}
            showsVerticalScrollIndicator={false}
          />
        </View>
      ) : (
        <View style={s.listWrap}>
          {loading ? (
            <View style={s.loadingWrap}>
              <ActivityIndicator size="small" color={colors.primary} />
              <Text style={[s.loadingText, {color: colors.textMuted}]}>Searching...</Text>
            </View>
          ) : (
            <FlatList
              data={results}
              keyExtractor={item => item.place_id}
              renderItem={({item}) => (
                <TouchableOpacity
                  style={[s.resultItem, {backgroundColor: colors.background}]}
                  activeOpacity={0.65}
                  disabled={gpsLoading}
                  onPress={() => handleSelectPlace(item)}>
                  <View style={[s.resultIconWrap, {backgroundColor: colors.iconCircleBackground}]}>
                    <Ionicons name="location-outline" size={18} color={colors.iconBlue} />
                  </View>
                  <View style={s.resultTextWrap}>
                    <Text style={[s.resultMain, {color: colors.text}]} numberOfLines={1}>
                      {item.structured_formatting.main_text}
                    </Text>
                    <Text style={[s.resultSub, {color: colors.textMuted}]} numberOfLines={1}>
                      {item.structured_formatting.secondary_text}
                    </Text>
                  </View>
                  <Ionicons name="arrow-forward-outline" size={16} color={colors.textMuted} />
                </TouchableOpacity>
              )}
              ListEmptyComponent={
                <View style={s.emptyWrap}>
                  <Text style={[s.emptyText, {color: colors.textMuted}]}>लोकेशन खोजें और चुनें</Text>
                </View>
              }
              ItemSeparatorComponent={() => <View style={[s.sep, {backgroundColor: colors.divider}]} />}
              showsVerticalScrollIndicator={false}
            />
          )}
        </View>
      )}
    </SafeAreaView>
  );
}

const s = StyleSheet.create({
  safe: {flex: 1},
  header: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 10,
    paddingHorizontal: Spacing.lg,
    paddingTop: 8,
    paddingBottom: 12,
  },
  searchBox: {
    flex: 1,
    height: 48,
    borderRadius: BorderRadius.container,
    borderWidth: 1,
    paddingHorizontal: 12,
    flexDirection: 'row',
    alignItems: 'center',
  },
  searchInput: {
    flex: 1,
    fontSize: FontSizes.body,
    fontFamily: 'GolosText-Regular',
  },
  gpsCard: {
    marginHorizontal: Spacing.lg,
    marginBottom: 12,
    borderWidth: 1,
    borderRadius: BorderRadius.lg,
    paddingVertical: 12,
    paddingHorizontal: 12,
    flexDirection: 'row',
    alignItems: 'center',
    gap: 10,
  },
  gpsIconWrap: {
    width: 34,
    height: 34,
    borderRadius: 17,
    alignItems: 'center',
    justifyContent: 'center',
  },
  gpsTitle: {
    fontSize: FontSizes.body,
    fontFamily: 'NotoSansDevanagari-SemiBold',
    fontWeight: '600',
  },
  gpsSub: {
    fontSize: FontSizes.caption,
    marginTop: 2,
    fontFamily: 'GolosText-Regular',
  },
  listWrap: {
    flex: 1,
    paddingHorizontal: Spacing.lg,
  },
  recentHeader: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    marginBottom: 8,
  },
  sectionTitle: {
    fontSize: FontSizes.body,
    fontFamily: 'NotoSansDevanagari-SemiBold',
    fontWeight: '600',
  },
  clearText: {
    fontSize: FontSizes.caption,
    fontFamily: 'GolosText-Medium',
  },
  resultItem: {
    flexDirection: 'row',
    alignItems: 'center',
    paddingVertical: 12,
    gap: 10,
  },
  resultIconWrap: {
    width: 34,
    height: 34,
    borderRadius: 17,
    alignItems: 'center',
    justifyContent: 'center',
  },
  resultTextWrap: {
    flex: 1,
  },
  resultMain: {
    fontSize: FontSizes.body,
    fontFamily: 'NotoSansDevanagari-Medium',
  },
  resultSub: {
    fontSize: FontSizes.caption,
    marginTop: 2,
    fontFamily: 'GolosText-Regular',
  },
  sep: {
    height: StyleSheet.hairlineWidth,
    marginLeft: 44,
  },
  emptyWrap: {
    paddingTop: 40,
    alignItems: 'center',
  },
  emptyText: {
    fontSize: FontSizes.body,
    fontFamily: 'GolosText-Regular',
  },
  loadingWrap: {
    paddingTop: 20,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: 10,
  },
  loadingText: {
    fontSize: FontSizes.caption,
    fontFamily: 'GolosText-Regular',
  },
});
