import React, {useCallback, useEffect, useRef, useState} from 'react';
import {getCurrentJobLocation, getCurrentPosition} from '../../services/location/currentPosition';
import {configureForegroundLocation, isApproximateOnly, requestAndroidForegroundLocation} from '../../services/location/permissions';
import type {JobLocation} from '../../services/jobLocationApi';
import {isRecord} from '../../services/apiRequest';
import AsyncStorage from '@react-native-async-storage/async-storage';
import {
  ActivityIndicator,
  FlatList,
  Alert,
  Keyboard,
  PermissionsAndroid,
  Platform,
  StyleSheet,
  Text,
  TextInput,
  TouchableOpacity,
  View,
} from 'react-native';
import Ionicons from 'react-native-vector-icons/Ionicons';
import {useNavigation} from '@react-navigation/native';
import type {NativeStackNavigationProp} from '@react-navigation/native-stack';

import {useAuth, useTheme} from '../../context';
import {ScreenHeader} from '../../components/ScreenHeader';
import {ScreenWrapper} from '../../components/ScreenWrapper';
import {BorderRadius, FontSizes, Spacing, GOOGLE_MAPS_API_KEY} from '../../constants';
import type {AppStackParamList} from '../../navigation/types';

type PlacePrediction = {
  place_id: string;
  structured_formatting: {
    main_text: string;
    secondary_text?: string;
  };
};

type Place = {
  id: string;
  main: string;
  secondary?: string;
};
type Coordinates = {lat: number; lng: number};
type RecentSearch = Place & Coordinates;

const RECENT_STORAGE_KEY = '@nannyapp_recent_location_edits';
const MAX_RECENTS = 5;

async function fetchPlaces(path: string, controller: AbortController) {
  if (!GOOGLE_MAPS_API_KEY) throw new Error('Google Maps is not configured');
  const timer = setTimeout(() => controller.abort(), 8000);
  try {
    const res = await fetch(`https://maps.googleapis.com/maps/api/place/${path}&key=${GOOGLE_MAPS_API_KEY}`,
      {signal: controller.signal});
    if (!res.ok) throw new Error(`Place lookup failed: HTTP ${res.status}`);
    const data: unknown = await res.json();
    if (!isRecord(data)) throw new Error('Invalid Google Places response');
    return data;
  } finally {
    clearTimeout(timer);
  }
}

function isPrediction(item: unknown): item is PlacePrediction {
  if (!isRecord(item) || typeof item.place_id !== 'string' || !item.place_id.trim()) return false;
  const text = item.structured_formatting;
  return isRecord(text) && typeof text.main_text === 'string' && !!text.main_text.trim() &&
    (text.secondary_text === undefined || typeof text.secondary_text === 'string');
}

async function searchPlaces(query: string, anchor: Coordinates | null, controller: AbortController): Promise<Place[]> {
  const data = await fetchPlaces(`autocomplete/json?input=${encodeURIComponent(query)}` +
    (anchor ? `&location=${anchor.lat},${anchor.lng}&radius=50000` : '') + '&language=hi&components=country:in', controller);
  if (data.status === 'ZERO_RESULTS') return [];
  if (data.status !== 'OK' || !Array.isArray(data.predictions) || !data.predictions.every(isPrediction)) {
    throw new Error('Invalid place predictions');
  }
  return data.predictions.map(({place_id, structured_formatting}) => ({
    id: place_id, main: structured_formatting.main_text, secondary: structured_formatting.secondary_text,
  }));
}

async function getPlaceDetails(placeId: string, controller: AbortController): Promise<Coordinates> {
  const data = await fetchPlaces(`details/json?place_id=${encodeURIComponent(placeId)}&fields=geometry`, controller);
  const geometry = isRecord(data.result) && data.result.geometry;
  const loc = isRecord(geometry) && geometry.location;
  if (data.status !== 'OK' || !isRecord(loc) || typeof loc.lat !== 'number' || typeof loc.lng !== 'number') {
    throw new Error('Selected place has no coordinates');
  }
  return {lat: loc.lat, lng: loc.lng};
}

async function loadRecents(): Promise<RecentSearch[]> {
  try {
    const raw = await AsyncStorage.getItem(RECENT_STORAGE_KEY);
    if (!raw) return [];
    const items: unknown = JSON.parse(raw);
    if (!Array.isArray(items) || !items.every(item => typeof item?.id === 'string' &&
      typeof item.main === 'string' && Number.isFinite(item.lat) && Number.isFinite(item.lng) &&
      (item.secondary === undefined || typeof item.secondary === 'string'))) {
      throw new Error('Invalid recent locations');
    }
    return items;
  } catch {
    console.warn('[JobLocation] Could not load recent locations');
    return [];
  }
}

type Props = {
  onBack?: () => void;
  onPick?: (location: Pick<JobLocation, 'address' | 'latitude' | 'longitude'>) => void;
};

export function EditLocationScreen({onBack, onPick}: Props) {
  const navigation = useNavigation<NativeStackNavigationProp<AppStackParamList, 'EditLocation'>>();
  const {colors, isDark} = useTheme();
  const {saveJobLocation, locationAccess} = useAuth();
  const picking = !!onPick;
  const searchOnly = !picking && isApproximateOnly(locationAccess);

  const [query, setQuery] = useState('');
  const [results, setResults] = useState<Place[]>([]);
  const [recents, setRecents] = useState<RecentSearch[]>([]);
  const [loading, setLoading] = useState(false);
  const [selection, setSelection] = useState<'idle' | 'locating' | 'saving'>('idle');
  const busy = selection !== 'idle';
  const [error, setError] = useState('');
  const anchor = useRef<Coordinates | null>(null);
  const pending = useRef(false);
  const request = useRef<AbortController | null>(null);
  const debounceRef = useRef<ReturnType<typeof setTimeout> | null>(null);
  const inputRef = useRef<TextInput>(null);
  const mounted = useRef(false);

  const cancelLookup = useCallback(() => {
    if (debounceRef.current) clearTimeout(debounceRef.current);
    request.current?.abort();
    request.current = null;
  }, []);

  useEffect(() => {
    mounted.current = true;
    const focusTimer = picking ? undefined : setTimeout(() => inputRef.current?.focus(), 250);
    if (!picking) void loadRecents().then(items => {
      if (mounted.current) setRecents(items);
    });
    return () => {
      mounted.current = false;
      if (focusTimer !== undefined) clearTimeout(focusTimer);
      cancelLookup();
    };
  }, [picking, cancelLookup]);

  useEffect(() => {
    if (picking || searchOnly) return;
    let active = true;
    getCurrentPosition().then(({coords}) => {
      if (active) anchor.current = {lat: coords.latitude, lng: coords.longitude};
    }).catch(() => console.warn('[JobLocation] Search proximity unavailable'));
    return () => {
      active = false;
      anchor.current = null;
    };
  }, [picking, searchOnly]);

  async function selectLocation(resolve: () => Promise<(Coordinates & {label: string; recent?: RecentSearch}) | null>) {
    if (pending.current) return;
    pending.current = true;
    cancelLookup();
    setLoading(false);
    Keyboard.dismiss();
    setError('');
    setSelection('locating');
    try {
      const selected = await resolve();
      if (!selected || !mounted.current || !navigation.isFocused()) return;
      const {label, lat, lng, recent} = selected;
      if (!label.trim() || !Number.isFinite(lat) || Math.abs(lat) > 90 || !Number.isFinite(lng) || Math.abs(lng) > 180) {
        throw new Error('Invalid location');
      }
      if (onPick) {
        onPick({address: label.trim(), latitude: lat, longitude: lng});
        return;
      }
      setSelection('saving');
      await saveJobLocation(label, lat, lng);
      if (recent) {
        const updated = [recent, ...recents.filter(item => item.id !== recent.id)].slice(0, MAX_RECENTS);
        void AsyncStorage.setItem(RECENT_STORAGE_KEY, JSON.stringify(updated))
          .catch(() => console.warn('[JobLocation] Could not save recent location'));
      }
      if (mounted.current && !onBack && navigation.isFocused() && navigation.canGoBack()) {
        navigation.goBack();
      }
    } catch {
      if (!mounted.current) return;
      if (picking) {
        setError('लोकेशन नहीं मिली। फिर कोशिश करें या अपना एरिया खोजें।');
      } else {
        console.warn('[JobLocation] Selection failed');
        Alert.alert('लोकेशन सेव नहीं हुई', 'कृपया फिर से कोशिश करें या दूसरा एरिया चुनें।');
      }
    } finally {
      pending.current = false;
      if (mounted.current) setSelection('idle');
    }
  }

  function handleSearch(text: string) {
    if (pending.current) return;
    setQuery(text);
    const term = text.trim();
    if (term === query.trim() && !error) return;
    cancelLookup();
    setError('');
    setResults([]);
    setLoading(term.length >= 2);
    if (term.length < 2) return;
    debounceRef.current = setTimeout(async () => {
      const controller = new AbortController();
      request.current = controller;
      try {
        const predictions = await searchPlaces(term, anchor.current, controller);
        if (request.current === controller) setResults(predictions);
      } catch {
        if (request.current !== controller) return;
        setError('लोकेशन खोज नहीं पाए। फिर कोशिश करें।');
      } finally {
        if (request.current === controller) {
          request.current = null;
          setLoading(false);
        }
      }
    }, 350);
  }

  function handleSelectPlace(item: Place | RecentSearch) {
    return selectLocation(async () => {
      const label = item.main + (item.secondary ? `, ${item.secondary}` : '');
      if ('lat' in item) return {label, lat: item.lat, lng: item.lng, recent: item};
      request.current = new AbortController();
      const details = await getPlaceDetails(item.id, request.current);
      return {label, ...details, recent: {...item, ...details}};
    });
  }

  function handleUseCurrentLocation() {
    return selectLocation(async () => {
      if (picking) {
        if (Platform.OS === 'android') {
          const grant = await requestAndroidForegroundLocation(true);
          if (grant !== PermissionsAndroid.RESULTS.GRANTED) {
            setError('GPS के लिए सेटिंग्स में सटीक लोकेशन की अनुमति दें या अपना एरिया खोजें।');
            return null;
          }
        } else {
          configureForegroundLocation();
        }
        if (!mounted.current) return null;
      }
      return getCurrentJobLocation();
    });
  }

  async function handleClearRecents() {
    try {
      await AsyncStorage.removeItem(RECENT_STORAGE_KEY);
      setRecents([]);
    } catch {
      setError('हाल की खोज नहीं हटी। फिर कोशिश करें।');
    }
  }

  const showRecents = query.trim().length < 2 && recents.length > 0;

  return (
    <ScreenWrapper>
      <ScreenHeader title={picking ? 'अपनी लोकेशन चुनें' : 'जॉब लोकेशन'} onBack={onBack} />

      <View style={s.header}>
        <View style={[s.searchBox, {backgroundColor: colors.inputBackground, borderColor: colors.inputBorder}]}> 
          <Ionicons name="search-outline" size={18} color={colors.inputPlaceholder} style={{marginRight: 8}} />
          <TextInput
            ref={inputRef}
            accessibilityLabel="लोकेशन खोजें"
            style={[s.searchInput, {color: colors.inputText}]}
            placeholder="नई लोकेशन खोजें"
            placeholderTextColor={colors.inputPlaceholder}
            value={query}
            onChangeText={handleSearch}
            onSubmitEditing={() => handleSearch(query)}
            editable={!busy}
            returnKeyType="search"
            autoCorrect={false}
          />
          {query.length > 0 && !busy ? (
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
        accessibilityRole="button"
        accessibilityLabel="वर्तमान लोकेशन उपयोग करें"
        onPress={handleUseCurrentLocation}
        disabled={busy}
        activeOpacity={0.75}>
        <View style={[s.gpsIconWrap, {backgroundColor: colors.primaryLight}]}> 
          {busy
            ? <ActivityIndicator size="small" color={colors.primary} />
            : <Ionicons name="locate" size={17} color={colors.primary} />}
        </View>
        <View style={{flex: 1}}>
          <Text style={[s.gpsTitle, {color: colors.text}]}>वर्तमान लोकेशन उपयोग करें</Text>
          <Text style={[s.gpsSub, {color: colors.textMuted}]}>
            {selection === 'saving' ? 'सेव हो रहा है...' : busy ? 'लोकेशन ढूंढ रहे हैं...' : 'GPS से ऑटो लोकेशन चुनें'}
          </Text>
        </View>
        <Ionicons name="chevron-forward" size={16} color={colors.textMuted} />
      </TouchableOpacity>}

      {!!error && <Text accessibilityRole="alert" style={[s.error, {color: colors.danger}]}>{error}</Text>}
      <View style={s.listWrap}>
        {showRecents && (
          <View style={s.recentHeader}>
            <Text style={[s.sectionTitle, {color: colors.text}]}>हाल की खोज</Text>
            <TouchableOpacity disabled={busy} onPress={handleClearRecents}>
              <Text style={[s.clearText, {color: colors.primary}]}>हटाएँ</Text>
            </TouchableOpacity>
          </View>
        )}
        {loading ? (
          <View style={s.loadingWrap}>
            <ActivityIndicator size="small" color={colors.primary} />
            <Text style={[s.loadingText, {color: colors.textMuted}]}>खोज रहे हैं...</Text>
          </View>
        ) : (
          <FlatList<Place | RecentSearch>
            data={showRecents ? recents : results}
            keyboardShouldPersistTaps="handled"
            keyExtractor={item => item.id}
            renderItem={({item}) => (
              <TouchableOpacity
                style={[s.resultItem, {backgroundColor: colors.background}]}
                activeOpacity={0.65}
                disabled={busy}
                onPress={() => handleSelectPlace(item)}>
                <View style={[s.resultIconWrap, {backgroundColor: showRecents
                  ? (isDark ? colors.accentSurface : colors.cardWarm) : colors.iconCircleBackground}]}>
                  <Ionicons name={showRecents ? 'time-outline' : 'location-outline'} size={18}
                    color={showRecents ? colors.accent : colors.iconBlue} />
                </View>
                <View style={s.resultTextWrap}>
                  <Text style={[s.resultMain, {color: colors.text}]} numberOfLines={1}>{item.main}</Text>
                  {!!item.secondary && <Text style={[s.resultSub, {color: colors.textMuted}]} numberOfLines={1}>{item.secondary}</Text>}
                </View>
                <Ionicons name="arrow-forward-outline" size={16} color={colors.textMuted} />
              </TouchableOpacity>
            )}
            ListEmptyComponent={error || busy ? null : (
              <View style={s.emptyWrap}>
                <Text style={[s.emptyText, {color: colors.textMuted}]}>
                  {query.trim().length >= 2 ? 'कोई लोकेशन नहीं मिली। दूसरा एरिया खोजें।' : 'लोकेशन खोजें और चुनें'}
                </Text>
              </View>
            )}
            ItemSeparatorComponent={() => <View style={[s.sep, {backgroundColor: colors.divider}]} />}
            showsVerticalScrollIndicator={false}
          />
        )}
      </View>
    </ScreenWrapper>
  );
}

const s = StyleSheet.create({
  error: {marginHorizontal: Spacing.lg, marginBottom: Spacing.sm, fontSize: FontSizes.body},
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
