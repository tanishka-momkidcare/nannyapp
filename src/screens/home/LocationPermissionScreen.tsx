import React, {useCallback, useState} from 'react';
import {
  Alert,
  Linking,
  PermissionsAndroid,
  Platform,
  ScrollView,
  StatusBar,
  StyleSheet,
  Text,
  useWindowDimensions,
  View,
} from 'react-native';
import {SafeAreaView} from 'react-native-safe-area-context';
import Svg, {Circle, ClipPath, Defs, Ellipse, G, Path} from 'react-native-svg';
import Ionicons from 'react-native-vector-icons/Ionicons';
import {useAuth, useTheme} from '../../context';
import {BorderRadius, Layout, Spacing, Typography, scaleFont} from '../../constants';
import {useReducedMotion} from '../../hooks/useReducedMotion';
import {BottomRightDecoration} from '../../components/BottomRightDecoration';
import {Button} from '../../components/Button';
import {Enter} from '../../components/Motion';
import {LoginScreenBottomIcon} from '../../assets/images/LoginScreenBottomIcon';
import {LoginScreenMomWithBaby} from '../../assets/images/LoginScreenMomWithBaby';
import {MKCLogo} from '../../assets/images/MKCLogo';
import {MKCLogoIconBlue} from '../../assets/images/MKCLogoIconBlue';
import LogoWhite from '../../assets/mkcLogoWhite.svg';

function LocationIllustration({width}: {width: number}) {
  const {colors} = useTheme();
  const map = 'M48 119 121 104 199 119 271 104 304 181 208 203 113 185 16 203Z';
  return (
    <Svg width={width} height={width * 0.68} viewBox="0 0 320 218">
      <Defs>
        <ClipPath id="jobAreaMap"><Path d={map} /></ClipPath>
      </Defs>
      <Circle cx={160} cy={100} r={94} fill={colors.selectedRow} />
      <Circle cx={160} cy={100} r={76} stroke={colors.primaryLight} strokeDasharray="3 6" fill="none" />
      <G fill={colors.primaryLight}>
        <Path d="M42 128V82h23V60h29v33h19v34ZM210 127V78h22V54h25v35h18v36Z" />
        <Path d="M32 47h12a12 12 0 0 1 23-3 9 9 0 0 1 12 7H32ZM247 28h9a10 10 0 0 1 19-2 8 8 0 0 1 11 6h-39Z" />
      </G>
      <Path d="M72 69h5m5 0h5m-15 9h5m5 0h5m152-14h11m-11 9h11m-11 9h11" stroke={colors.background} strokeWidth={4} />
      <Path d={map} fill={colors.iconBlue} opacity={0.14} transform="translate(0 6)" />
      <G clipPath="url(#jobAreaMap)">
        <Path d={map} fill={colors.primaryLight} />
        <Path d="M121 104 199 119 208 203 113 185Z" fill={colors.iconBlue} opacity={0.16} />
        <Path d="M12 158 116 138 204 157 300 134M58 205l29-96m54 91 37-91m46-8 29 96M16 178l94-18 102 19 74-13"
          stroke={colors.background} strokeWidth={7} fill="none" />
        <Path d="M79 174c7-35 48 4 59-17s-1-19 22-19" stroke={colors.iconBlue}
          strokeWidth={3} strokeLinecap="round" strokeDasharray="4 6" fill="none" />
      </G>
      <Circle cx={79} cy={174} r={7} fill={colors.primary} stroke={colors.background} strokeWidth={3} />
      <G stroke={colors.iconBlue} strokeWidth={3} strokeLinejoin="round" strokeLinecap="round">
        <Path d="M218 106v30h42v-30l-21-17Z" fill={colors.background} />
        <Path d="M212 110l27-23 27 23" fill="none" strokeWidth={5} />
        <Path d="M233 136v-16h12v16" fill={colors.primaryLight} />
      </G>
      <Ellipse cx={160} cy={138} rx={22} ry={6} fill={colors.primaryDark} opacity={0.22} />
      <Path d="M160 138c-9-12-43-46-43-75a43 43 0 1 1 86 0c0 29-34 63-43 75Z" fill={colors.primary} />
      <Circle cx={160} cy={63} r={28} fill={colors.background} />
      <Path d="M160 79c-5-5-17-12-17-21a9 9 0 0 1 17-4 9 9 0 0 1 17 4c0 9-12 16-17 21Z" fill={colors.primary} />
    </Svg>
  );
}

export function LocationPermissionScreen() {
  const {colors, isDark} = useTheme();
  const {refreshLocationAccess} = useAuth();
  const {width, height} = useWindowDimensions();
  const reduceMotion = useReducedMotion();
  const [loading, setLoading] = useState(false);
  const [requestState, setRequestState] = useState<'initial' | 'retry' | 'blocked'>('initial');
  const needsSettings = requestState === 'blocked';
  const legacyAndroid = Number(Platform.Version) < 29;

  const handlePress = useCallback(async () => {
    setLoading(true);
    try {
      if (needsSettings) {
        await Linking.openSettings();
        return;
      }
      // Android 12+ ignores a fine-only request without coarse location.
      const fine = PermissionsAndroid.PERMISSIONS.ACCESS_FINE_LOCATION;
      const coarse = PermissionsAndroid.PERMISSIONS.ACCESS_COARSE_LOCATION;
      let result;
      if (Number(Platform.Version) >= 31) {
        const grants = await PermissionsAndroid.requestMultiple([fine, coarse]);
        result = grants[fine] === PermissionsAndroid.RESULTS.GRANTED ? grants[fine] : grants[coarse];
      } else {
        result = await PermissionsAndroid.request(fine, {
          title: 'लोकेशन की अनुमति (Location access)',
          message: 'आस-पास काम ढूँढने के लिए लोकेशन की अनुमति दें।\nAllow location access to find work nearby.',
          buttonPositive: 'अनुमति दें (Allow)',
          buttonNegative: 'रद्द करें (Cancel)',
        });
      }

      if (result === PermissionsAndroid.RESULTS.GRANTED) {
        await refreshLocationAccess();
      } else {
        setRequestState(result === PermissionsAndroid.RESULTS.NEVER_ASK_AGAIN ? 'blocked' : 'retry');
      }
    } catch {
      console.warn('[Location] Permission request failed');
      if (needsSettings) {
        Alert.alert(
          'सेटिंग्स नहीं खुलीं / Could not open Settings',
          'Momkidcare के आइकन को दबाकर रखें और ऐप की जानकारी (ⓘ) खोलें।\nPress and hold the Momkidcare icon, then tap App info (ⓘ).',
        );
      } else {
        setRequestState('retry');
      }
    } finally {
      setLoading(false);
    }
  }, [needsSettings, refreshLocationAccess]);

  const buttonLabel = needsSettings ? 'सेटिंग्स खोलें (Open Settings)' : requestState === 'retry' ? 'फिर कोशिश करें (Retry)' : 'अनुमति दें (Allow)';
  const choiceHi = legacyAndroid ? '“अनुमति दें”' : '“ऐप इस्तेमाल करते समय”';
  const choiceEn = legacyAndroid ? '“Allow”' : '“While using the app”';
  const settingsSteps = [
    'अनुमतियाँ दबाएँ।\nTap Permissions.',
    'लोकेशन दबाएँ।\nTap Location.',
    legacyAndroid ? 'लोकेशन चालू करें।\nTurn on Location.' : `${choiceHi} चुनें।\nChoose ${choiceEn}.`,
    'ऐप में वापस आएँ।\nReturn to the app.',
  ];
  const heroWidth = Math.min(width * 0.84, height * 0.4, 350);
  const logoWidth = scaleFont(98);
  const logoHeight = scaleFont(43);

  return (
    <SafeAreaView style={[st.safe, {backgroundColor: colors.background}]}>
      <StatusBar barStyle={isDark ? 'light-content' : 'dark-content'} backgroundColor={colors.background} />

      <View pointerEvents="none" style={st.brandMark}>
        <MKCLogoIconBlue width={scaleFont(120)} height={scaleFont(120)} />
      </View>
      <ScrollView showsVerticalScrollIndicator={false} contentContainerStyle={[st.body, needsSettings && st.settingsBody]}>
        <View style={st.brand} accessible accessibilityLabel="Momkidcare">
          {isDark
            ? <LogoWhite width={logoWidth} height={logoHeight} />
            : <MKCLogo width={logoWidth} height={logoHeight} />}
        </View>
        {!needsSettings && (
          <View pointerEvents="none" style={[st.hero, {width: heroWidth, height: heroWidth * 0.91}]}>
            <LoginScreenMomWithBaby width={heroWidth} height={heroWidth} />
            <View style={st.map}>
              <LocationIllustration width={heroWidth * 0.46} />
            </View>
          </View>
        )}
        <View style={[st.intro, !needsSettings && st.heroCopy]}>
          <View style={st.title} accessibilityRole="header" accessible>
            <Text style={[Typography.notoHeading1, st.center, {color: colors.textDark}]}>लोकेशन की अनुमति दें</Text>
            <Text style={[Typography.golosSubheading4, st.center, {color: colors.textBlue}]}>Allow location access</Text>
          </View>
          <View accessibilityLiveRegion="polite" style={st.description}>
            <Text style={[Typography.notoSubheading4, st.center, {color: colors.text}]}>
              {needsSettings
                ? 'सेटिंग्स खोलें और ये कदम अपनाएँ।'
                : requestState === 'retry'
                  ? `फिर कोशिश करें और ${choiceHi} चुनें।`
                  : `आस-पास काम ढूँढने के लिए ${choiceHi} चुनें।`}
            </Text>
            <Text style={[Typography.body, st.center, {color: colors.textSecondary}]}>
              {needsSettings
                ? 'Open Settings and follow these steps.'
                : requestState === 'retry'
                  ? `Try again and choose ${choiceEn}.`
                  : `Choose ${choiceEn} to find work nearby.`}
            </Text>
          </View>
        </View>

        {needsSettings && (
          <Enter reduceMotion={reduceMotion}>
            <View style={[st.instructionCard, {backgroundColor: colors.selectedRow}]}>
              {settingsSteps.map((step, index) => (
                <View key={step} accessible style={st.instructionRow}>
                  <View style={[st.stepCircle, {backgroundColor: colors.primary}]}>
                    <Text style={[Typography.bodyBold, {color: colors.textInverse}]}>{index + 1}</Text>
                  </View>
                  <Text style={[Typography.notoSubheading4, st.flex, {color: colors.text}]}>{step}</Text>
                </View>
              ))}
            </View>
          </Enter>
        )}
        {legacyAndroid && (
          <Text style={[Typography.body, st.center, {color: colors.textSecondary}]}>
            लॉग इन रहने पर Momkidcare को आपकी लोकेशन मिलती रहती है, ऐप इस्तेमाल न करने पर भी।{'\n'}
            While signed in, you share your location with Momkidcare even when you're not using the app.
          </Text>
        )}
      </ScrollView>
      <View style={st.footer}>
        <Button
          label={buttonLabel}
          loading={loading}
          icon={<Ionicons name={needsSettings ? 'settings-outline' : 'location-outline'} size={18} color={colors.textInverse} />}
          onPress={handlePress}
        />
      </View>

      <BottomRightDecoration icon={<LoginScreenBottomIcon width={280} height={280} />} />
    </SafeAreaView>
  );
}

const st = StyleSheet.create({
  safe: {flex: 1, overflow: 'hidden'},
  flex: {flex: 1},
  brandMark: {position: 'absolute', left: -scaleFont(44), top: Spacing.lg},
  body: {flexGrow: 1, padding: Spacing.lg, gap: Spacing.lg},
  settingsBody: {justifyContent: 'center'},
  brand: {alignSelf: 'center'},
  hero: {alignSelf: 'center', marginTop: 'auto'},
  map: {position: 'absolute', right: 0, bottom: 0},
  intro: {gap: Spacing.md},
  heroCopy: {marginBottom: 'auto'},
  title: {gap: Spacing.xs},
  description: {gap: Spacing.sm},
  center: {textAlign: 'center'},
  instructionCard: {padding: Spacing.hp, borderRadius: BorderRadius.container, gap: Spacing.md},
  instructionRow: {flexDirection: 'row', alignItems: 'center', gap: Layout.itemGap},
  stepCircle: {
    minWidth: scaleFont(26), minHeight: scaleFont(26), borderRadius: BorderRadius.pill,
    alignItems: 'center', justifyContent: 'center',
  },
  footer: {paddingHorizontal: Spacing.lg, paddingTop: Spacing.sm, paddingBottom: Spacing.xl},
});
