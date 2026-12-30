/**
 * JobLocationSetupScreen
 *
 * Full screen shown after login when the vendor has 0 job locations.
 * Tapping the search bar navigates to EditLocationScreen (same as home).
 * GPS option also available. User cannot access home until a location is saved.
 */

import React, {useEffect, useRef, useState} from 'react';
import {
  ActivityIndicator,
  Alert,
  Dimensions,
  StatusBar,
  StyleSheet,
  Text,
  TouchableOpacity,
  View,
} from 'react-native';
import {SafeAreaView} from 'react-native-safe-area-context';
import {getCurrentJobLocation, getCurrentPosition} from '../../services/location/currentPosition';
import {isApproximateOnly} from '../../services/location/permissions';
import Ionicons from 'react-native-vector-icons/Ionicons';
import Svg, {Circle, Path} from 'react-native-svg';
import {useNavigation} from '@react-navigation/native';
import type {NativeStackNavigationProp} from '@react-navigation/native-stack';
import {useTheme} from '../../context/ThemeContext';
import {useAuth} from '../../context/AuthContext';
import {FontSizes, BorderRadius, Spacing} from '../../constants';
import {LoginScreenMomWithBaby} from '../../assets/images/LoginScreenMomWithBaby';
import {BottomRightDecoration} from '../../components/BottomRightDecoration';
import {LoginScreenBottomIcon} from '../../assets/images/LoginScreenBottomIcon';
import type {AppStackParamList} from '../../navigation/types';

const {width: SW} = Dimensions.get('window');

// ─── Pin icon ─────────────────────────────────────────────────────────────────

function PinIcon({size = 22, color = '#1B7FF6'}: {size?: number; color?: string}) {
  return (
    <Svg width={size} height={size} viewBox="0 0 24 24" fill="none">
      <Path d="M12 21.7C12 21.7 20 14.16 20 8.8A8 8 0 004 8.8C4 14.16 12 21.7 12 21.7Z" fill={color} />
      <Circle cx="12" cy="8.8" r="3" fill="#fff" />
    </Svg>
  );
}

// ─── Screen ───────────────────────────────────────────────────────────────────

export function JobLocationSetupScreen() {
  const {colors, isDark} = useTheme();
  const {saveJobLocation, locationAccess} = useAuth();
  const searchOnly = isApproximateOnly(locationAccess);
  const navigation = useNavigation<NativeStackNavigationProp<AppStackParamList>>();

  const [gpsLoading, setGpsLoading] = useState(false);
  const [saving, setSaving] = useState(false);
  const pending = useRef(false);

  useEffect(() => {
    if (searchOnly) return;
    getCurrentPosition().catch(() => console.warn('[JobLocation] Initial fix unavailable'));
  }, [searchOnly]);

  async function handleCurrentLocation() {
    if (pending.current) return;
    pending.current = true;
    setGpsLoading(true);
    try {
      const {label, lat, lng} = await getCurrentJobLocation();
      if (!navigation.isFocused()) return;
      setSaving(true);
      setGpsLoading(false);
      await saveJobLocation(label, lat, lng);
    } catch (error) {
      console.warn('[JobLocation] Setup failed', error instanceof Error ? error.message : 'GPS unavailable');
      Alert.alert('लोकेशन सेव नहीं हुई', 'कृपया फिर से कोशिश करें या अपना एरिया खोजें।');
    } finally {
      pending.current = false;
      setGpsLoading(false);
      setSaving(false);
    }
  }

  return (
    <SafeAreaView style={[st.safe, {backgroundColor: colors.background}]}>
      <StatusBar barStyle={isDark ? 'light-content' : 'dark-content'} backgroundColor={colors.background} />

      {/* ── Hero ── */}
      <View style={st.heroSection}>
        <LoginScreenMomWithBaby width={SW * 0.7} height={SW * 0.5} />
      </View>

      {/* ── Heading ── */}
      <View style={st.headerRow}>
        <PinIcon size={22} color={colors.iconBlue} />
        <Text style={[st.heading, {color: colors.text}]}>जॉब लोकेशन सेट करें</Text>
      </View>
      <Text style={[st.sub, {color: colors.textMuted}]}>
        {searchOnly ? 'जहाँ काम करना है, उस एरिया का नाम नीचे लिखें और सूची से चुनें।' : 'आप किस एरिया में काम करना चाहते हैं?'}
      </Text>

      {/* ── Search bar (touchable → opens EditLocation) ── */}
      <View style={st.searchWrap}>
        <TouchableOpacity
          style={[
            st.searchBox,
            {backgroundColor: colors.inputBackground, borderColor: colors.inputBorder},
          ]}
          activeOpacity={0.7}
          disabled={gpsLoading || saving}
          onPress={() => navigation.navigate('EditLocation')}>
          <Ionicons
            name="search-outline"
            size={18}
            color={colors.inputPlaceholder}
            style={{marginRight: 8}}
          />
          <Text style={[st.searchPlaceholder, {color: colors.inputPlaceholder}]}>
            एरिया, शहर या पिनकोड खोजें
          </Text>
        </TouchableOpacity>
      </View>

      {/* ── GPS option ── */}
      {!searchOnly && <View style={st.gpsWrap}>
        <TouchableOpacity
          style={[
            st.gpsCard,
            {
              backgroundColor: isDark ? colors.surface : colors.iconCircleBackground,
              borderColor: isDark ? colors.inputBorder : colors.primaryLight,
            },
          ]}
          activeOpacity={0.75}
          onPress={handleCurrentLocation}
          disabled={gpsLoading || saving}>
          <View
            style={[
              st.gpsIconCircle,
              {backgroundColor: isDark ? colors.iconCircleBackground : colors.primaryLight},
            ]}>
            {gpsLoading ? (
              <ActivityIndicator size="small" color={colors.primary} />
            ) : (
              <Ionicons name="navigate" size={18} color={colors.primary} />
            )}
          </View>
          <View style={{flex: 1}}>
            <Text style={[st.gpsLabel, {color: colors.iconBlue}]}>
              {gpsLoading ? 'ढूंढ रहे हैं...' : saving ? 'सेव हो रहा है...' : 'वर्तमान लोकेशन उपयोग करें'}
            </Text>
            <Text style={[st.gpsSub, {color: colors.textMuted}]}>GPS से अपना एरिया पहचानें</Text>
          </View>
        </TouchableOpacity>
      </View>}

      <BottomRightDecoration icon={<LoginScreenBottomIcon width={250} height={250} />} />
    </SafeAreaView>
  );
}

// ─── Styles ───────────────────────────────────────────────────────────────────

const st = StyleSheet.create({
  safe: {flex: 1},

  heroSection: {
    alignItems: 'center',
    justifyContent: 'center',
    marginTop: 8,
    marginBottom: 12,
  },

  headerRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 8,
    marginBottom: 6,
    paddingHorizontal: Spacing.lg,
  },
  heading: {fontSize: FontSizes.h1, fontWeight: '800'},
  sub: {
    fontSize: FontSizes.caption,
    textAlign: 'left',
    marginBottom: 20,
    lineHeight: 20,
    paddingHorizontal: Spacing.lg,
  },

  searchWrap: {paddingHorizontal: Spacing.lg},
  searchBox: {
    flexDirection: 'row',
    alignItems: 'center',
    height: 48,
    borderRadius: BorderRadius.lg,
    borderWidth: 1,
    paddingHorizontal: 14,
    marginBottom: 12,
  },
  searchPlaceholder: {flex: 1, fontSize: FontSizes.caption},

  gpsWrap: {paddingHorizontal: Spacing.lg},
  gpsCard: {
    flexDirection: 'row',
    alignItems: 'center',
    padding: 14,
    borderRadius: BorderRadius.xl,
    borderWidth: 1,
    marginBottom: 8,
    gap: 12,
  },
  gpsIconCircle: {
    width: 36,
    height: 36,
    borderRadius: 18,
    alignItems: 'center',
    justifyContent: 'center',
  },
  gpsLabel: {fontSize: FontSizes.caption, fontWeight: '600'},
  gpsSub: {fontSize: FontSizes.xs, marginTop: 2},
});
