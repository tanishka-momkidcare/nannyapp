import React, {useCallback, useEffect, useState} from 'react';
import {ActivityIndicator, Image, ScrollView, StyleSheet, Text, TouchableOpacity, View} from 'react-native';
import {useFocusEffect} from '@react-navigation/native';
import {SafeAreaView} from 'react-native-safe-area-context';
import LinearGradient from 'react-native-linear-gradient';
import {BlurEllipse} from '../../components/BlurEllipse';
import {MKCLogoIconBlue} from '../../assets/images/MKCLogoIconBlue';
import {LoginScreenBottomIcon} from '../../assets/images/LoginScreenBottomIcon';
import {ScreenHeader} from '../../components/ScreenHeader';
import {Glyph} from '../../components/Glyph';
import {EmptyState} from '../../components/EmptyState';
import {useTheme} from '../../context';
import {BorderRadius, FontSizes, Layout, Spacing, Typography, scaleFont, scaleLineHeight} from '../../constants';
import {fetchVendorHome, type CurrentClient, type VendorHomeData} from '../../services/authApi';
import banner from '../../assets/idCardBanner.jpg';
import LogoWhite from '../../assets/mkcLogoWhite.svg';
import IDCardIcon from '../../assets/icons/idCardTab.svg';
import PhoneIcon from '../../assets/icons/phone.svg';

const MONTHS = ['Jan', 'Feb', 'Mar', 'Apr', 'May', 'Jun', 'Jul', 'Aug', 'Sep', 'Oct', 'Nov', 'Dec'];
const DISCLAIMER =
  'Momkidcare केवल एक एग्रीगेटर प्लेटफ़ॉर्म है जो क्लाइंट्स और सर्विस प्रोवाइडर्स को जोड़ता है। सर्विस प्रोवाइडर (नैनी/जापा आदि) द्वारा किए गए किसी भी कृत्य, दुर्व्यवहार या नुकसान के लिए वे स्वयं पूरी तरह ज़िम्मेदार होंगे। Momkidcare इसके लिए किसी भी रूप में उत्तरदायी (liable) नहीं है।';
const NONE = '—';

/** "2026-03-28" → ["28", "03", "2026"]; anything else is shown as sent. */
const dateParts = (value: string) => /^(\d{4})-(\d{2})-(\d{2})/.exec(value)?.slice(1).reverse();
const slashDate = (value?: string | null) => (value ? dateParts(value)?.join('/') ?? value : NONE);
const shortDate = (value: string) => {
  const parts = dateParts(value);
  return parts ? `${parts[0]} ${MONTHS[Number(parts[1]) - 1]} ${parts[2]}` : value;
};
const clockTime = (value: string) => {
  const match = /^(\d{1,2}):(\d{2})/.exec(value);
  if (!match) return value;
  const hour = Number(match[1]);
  return `${String(hour % 12 || 12).padStart(2, '0')}:${match[2]} ${hour < 12 ? 'AM' : 'PM'}`;
};

function IdCard({home}: {home: VendorHomeData}) {
  const {colors, isDark} = useTheme();
  const {vendor, primaryLocation} = home;
  const muted = isDark ? colors.textSecondary : colors.textMuted;
  const blue = isDark ? colors.textBlue : '#2C4A8C';
  const name = [vendor.firstName, vendor.lastName].filter(Boolean).join(' ');
  const facts: [string, string][] = [
    ['Age', vendor.age ? String(vendor.age) : NONE],
    ['Email', vendor.email || NONE],
    ['Phone', vendor.mobile || NONE],
    ['Service start', slashDate(vendor.serviceStartDate)],
    // Only a location the server marks as home is printed as her address.
    ['Address', (primaryLocation?.locationType === 'HOME' && primaryLocation.address) || NONE],
  ];

  return (
    <View style={[styles.card, {backgroundColor: colors.card}]}>
      <View style={styles.cardClip}>
        <View style={styles.banner}>
          <Image source={banner} resizeMode="cover" accessible={false} style={styles.bannerImage} />
          <LogoWhite width={scaleFont(78)} height={(scaleFont(78) * 870) / 1970} style={styles.logo} />
        </View>
        <View style={[styles.photo, {backgroundColor: colors.card}]}>
          {vendor.photoUrl ? (
            <Image source={{uri: vendor.photoUrl}} accessibilityLabel="प्रोफाइल फोटो" style={styles.photoImage} />
          ) : (
            <Text style={[styles.initial, {color: muted}]}>{name.charAt(0).toUpperCase()}</Text>
          )}
        </View>
        <Text style={[styles.name, {color: colors.text}]}>{name || NONE}</Text>
        {!!vendor.services?.length && <Text style={[styles.role, {color: blue}]}>{vendor.services.join(' & ')}</Text>}

        <View style={styles.facts}>
          {facts.map(([label, value]) => (
            <View key={label} style={styles.fact}>
              <Text style={[styles.factLabel, {color: muted}]}>{label}</Text>
              <Text style={[styles.factColon, {color: muted}]}>:</Text>
              <Text style={[styles.factValue, {color: colors.text}]}>{value}</Text>
            </View>
          ))}
        </View>

        <View style={[styles.vendorId, {borderColor: colors.border}]}>
          <Text style={[styles.vendorIdText, {color: blue}]}>Vendor Id : {vendor.vendorCode || NONE}</Text>
        </View>
        <Text style={[styles.web, {color: blue}]}>www.momkidcare.com</Text>
      </View>
    </View>
  );
}

function FieldBox({icon, label, children}: {icon: React.ReactNode; label: string; children: React.ReactNode}) {
  const {colors, isDark} = useTheme();
  return (
    <View style={[styles.field, {backgroundColor: isDark ? colors.background : colors.inputBackground}]}>
      <View style={styles.fieldIcon}>{icon}</View>
      <View style={[styles.separator, {backgroundColor: colors.border}]} />
      <View style={styles.flex}>
        <Text style={[styles.fieldLabel, {color: isDark ? colors.textSecondary : colors.textMuted}]}>{label}</Text>
        {children}
      </View>
    </View>
  );
}

function ClientCard({client}: {client: CurrentClient}) {
  const {colors, isDark} = useTheme();
  const muted = isDark ? colors.textSecondary : colors.textMuted;
  const [open, setOpen] = useState(false);
  const period =
    client.periodStart && client.periodEnd ? `${shortDate(client.periodStart)} - ${shortDate(client.periodEnd)}` : NONE;
  const timing = client.dutyStart && client.dutyEnd ? `${clockTime(client.dutyStart)} - ${clockTime(client.dutyEnd)}` : NONE;
  const detail = (label: string, value: string) => (
    <View style={styles.flex}>
      <Text style={[styles.detailLabel, {color: muted}]}>{label}</Text>
      <Text style={[styles.detailValue, {color: colors.text}]}>{value}</Text>
    </View>
  );

  return (
    <View style={[styles.panel, styles.client, {backgroundColor: colors.card}]}>
      <Text style={[styles.clientName, {color: colors.text, borderBottomColor: colors.border}]}>{client.name}</Text>
      <FieldBox icon={<Glyph name="pin" size={scaleFont(20)} color={colors.primary} />} label="Address">
        <Text style={[styles.detailValue, {color: colors.text}]}>{client.address}</Text>
      </FieldBox>
      <FieldBox icon={<PhoneIcon width={scaleFont(18)} height={scaleFont(18)} fill={colors.primary} />} label="Mobile number">
        <Text style={[styles.mobile, {color: colors.primary}]}>🇮🇳 +91  {client.mobile}</Text>
      </FieldBox>
      <TouchableOpacity
        accessibilityRole="button"
        accessibilityState={{expanded: open}}
        style={styles.more}
        onPress={() => setOpen(value => !value)}>
        <Text style={[styles.moreText, {color: colors.primary}]}>{open ? 'View less details' : 'View more details'}</Text>
        <View style={open && styles.flipped}>
          <Glyph name="chevron" size={scaleFont(16)} color={colors.primary} />
        </View>
      </TouchableOpacity>
      {open && (
        <View style={[styles.details, {backgroundColor: isDark ? colors.background : colors.inputBackground}]}>
          {detail('सर्विस (SERVICE)', client.service)}
          <View style={[styles.detailRow, {borderBottomColor: colors.border}]}>
            {detail('समय अवधि (PERIOD)', period)}
            {detail('सेशन्स (SESSIONS)', client.sessions === null ? NONE : `${client.sessions} सेशन्स (Sessions)`)}
          </View>
          <Text style={[styles.detailLabel, {color: muted}]}>ड्यूटी का समय (TIMINGS)</Text>
          <View style={styles.timing}>
            <Glyph name="clock" size={scaleFont(14)} color={colors.primary} />
            <Text style={[styles.detailValue, {color: colors.text}]}>{timing}</Text>
          </View>
        </View>
      )}
    </View>
  );
}

export function IDCardScreen() {
  const {colors, isDark} = useTheme();
  const muted = isDark ? colors.textSecondary : colors.textMuted;
  const [home, setHome] = useState<VendorHomeData | null>(null);
  const [error, setError] = useState('');

  const load = useCallback(async () => {
    setError('');
    try {
      setHome(await fetchVendorHome());
    } catch (failure) {
      setError((failure as Error).message);
    }
  }, []);

  // Loaded before the tab is opened, then refreshed on each visit.
  useEffect(() => {
    load();
  }, [load]);
  useFocusEffect(
    useCallback(() => {
      load();
    }, [load]),
  );

  const panel = [styles.panel, {backgroundColor: colors.card}];

  return (
    <View style={[styles.flex, {backgroundColor: colors.background}]}>
      {/* White header up to the top of the phone. No StatusBar here: this tab is
          mounted while Home is showing and would override Home's. */}
      <SafeAreaView edges={['top']} style={{backgroundColor: colors.background}}>
        {/* A bottom tab, so there is nothing to go back to. */}
        <ScreenHeader title="आईडी कार्ड" back={false} />
      </SafeAreaView>
      <ScrollView showsVerticalScrollIndicator={false} contentContainerStyle={styles.scroll}>
        {/* The same soft colours and shapes as the Home screen, scrolling with the card. */}
        <LinearGradient
          colors={isDark ? [colors.background, colors.background] : ['#EEF4FF', '#F4F4FB', '#FCF0EE']}
          style={styles.content}>
          <View pointerEvents="none" style={[StyleSheet.absoluteFill, styles.backdrop]}>
            <BlurEllipse width={scaleFont(320)} height={scaleFont(190)} opacity={isDark ? 0.08 : 0.45} style={styles.glow} />
            <MKCLogoIconBlue width={scaleFont(120)} height={scaleFont(120)} style={styles.mark} />
            <View style={styles.blob}>
              <LoginScreenBottomIcon width={scaleFont(214)} height={scaleFont(221)} />
            </View>
          </View>
        {!!error && (
          <View style={styles.failed}>
            <Text accessibilityRole="alert" style={[styles.note, {color: colors.danger}]}>{error}</Text>
            <TouchableOpacity accessibilityRole="button" style={styles.more} onPress={load}>
              <Text style={[styles.moreText, {color: colors.primary}]}>दोबारा कोशिश करें</Text>
            </TouchableOpacity>
          </View>
        )}
        {!home ? (
          !error && <ActivityIndicator style={styles.loader} size="large" color={colors.primary} />
        ) : (
          <>
            <IdCard home={home} />

            <View style={[styles.disclaimer, {backgroundColor: isDark ? colors.surface : '#FEFBED'}]}>
              <Glyph name="warning" size={scaleFont(18)} color="#A85923" />
              <View style={styles.flex}>
                <Text style={styles.disclaimerTitle}>DISCLAIMER</Text>
                <Text style={styles.disclaimerText}>{DISCLAIMER}</Text>
              </View>
            </View>

            <Text style={[styles.section, {color: muted}]}>Download Digital Id Card</Text>
            {/* Downloading opens once the server sends the card's details. */}
            <TouchableOpacity accessibilityRole="button" disabled style={[...panel, styles.download]}>
              <IDCardIcon width={scaleFont(26)} height={scaleFont(26)} fill={colors.primary} />
              <Text style={[styles.downloadText, {color: colors.text}]}>डिजिटल आईडी कार्ड</Text>
              <Text style={styles.soon}>जल्द आ रहा है</Text>
            </TouchableOpacity>

            <Text style={[styles.section, {color: muted}]}>Current Client</Text>
            {home.currentClient ? (
              <ClientCard client={home.currentClient} />
            ) : (
              <View style={[...panel, styles.client]}>
                {home.currentClient === null ? (
                  <EmptyState
                    icon="users"
                    badge="plus"
                    title="अभी कोई क्लाइंट नहीं है"
                    text="नया काम मिलते ही क्लाइंट की जानकारी यहाँ दिखेगी।"
                  />
                ) : (
                  <EmptyState
                    icon="users"
                    badge="clock"
                    title="क्लाइंट की जानकारी अभी उपलब्ध नहीं है"
                    text="जानकारी मिलते ही यहाँ दिखेगी।"
                  />
                )}
              </View>
            )}
          </>
        )}
        </LinearGradient>
      </ScrollView>
    </View>
  );
}

const PHOTO = scaleFont(110);

const styles = StyleSheet.create({
  flex: {flex: 1, minWidth: 0},
  // Keeps the glow out of the white header.
  backdrop: {overflow: 'hidden'},
  glow: {position: 'absolute', top: -scaleFont(60), left: -scaleFont(90)},
  mark: {position: 'absolute', left: -scaleFont(64), top: Spacing.lg},
  blob: {position: 'absolute', right: -scaleFont(30), top: '45%'},
  scroll: {flexGrow: 1},
  content: {flexGrow: 1, paddingHorizontal: Spacing.lg, paddingTop: Spacing.md, paddingBottom: Spacing.tabBarSpace + Spacing.lg},
  loader: {marginTop: Spacing.xxl},
  failed: {alignItems: 'center', marginBottom: Spacing.md},
  note: {...Typography.caption, textAlign: 'center'},

  // Filled boxes: no shadows or outlines.
  card: {borderRadius: BorderRadius.button},
  cardClip: {borderRadius: BorderRadius.button, overflow: 'hidden', alignItems: 'center', paddingBottom: Spacing.hp},
  banner: {alignSelf: 'stretch', height: scaleFont(120), backgroundColor: '#2B2140'},
  bannerImage: {width: '100%', height: '100%'},
  logo: {position: 'absolute', alignSelf: 'center', top: scaleFont(12)},
  photo: {
    width: PHOTO,
    height: PHOTO,
    marginTop: -PHOTO / 2,
    borderRadius: PHOTO / 2,
    borderWidth: 2,
    borderColor: '#3D5FD0',
    alignItems: 'center',
    justifyContent: 'center',
    overflow: 'hidden',
  },
  photoImage: {width: '100%', height: '100%'},
  initial: {fontSize: scaleFont(40), fontWeight: '600'},
  name: {...Typography.bodyBold, marginTop: scaleFont(10), textAlign: 'center'},
  role: {...Typography.bodyBold, textAlign: 'center'},
  facts: {alignSelf: 'stretch', marginTop: scaleFont(22), paddingHorizontal: Spacing.hp, gap: scaleFont(10)},
  fact: {flexDirection: 'row', alignItems: 'flex-start'},
  factLabel: {...Typography.caption, width: scaleFont(92)},
  factColon: {...Typography.caption, width: scaleFont(12)},
  factValue: {...Typography.caption, fontWeight: '600', flex: 1},
  vendorId: {alignSelf: 'stretch', marginTop: Spacing.lg, marginHorizontal: Spacing.lg, paddingVertical: scaleFont(12), borderTopWidth: 1, borderBottomWidth: 1},
  vendorIdText: {...Typography.bodyBold, textAlign: 'center'},
  web: {fontSize: FontSizes.xs, fontWeight: '600', marginTop: scaleFont(18)},

  disclaimer: {flexDirection: 'row', gap: scaleFont(12), marginTop: Layout.sectionGap, padding: Spacing.md, borderRadius: BorderRadius.button},
  disclaimerTitle: {fontSize: FontSizes.xs, fontWeight: '700', color: '#A85923'},
  disclaimerText: {fontSize: FontSizes.xs, lineHeight: scaleLineHeight(18), color: '#A85923'},

  section: {...Typography.bodyBold, marginTop: Layout.sectionGap, marginBottom: Layout.contentGap},
  panel: {borderRadius: BorderRadius.button},
  download: {flexDirection: 'row', alignItems: 'center', gap: scaleFont(14), padding: Spacing.md},
  downloadText: {...Typography.body, flex: 1},
  soon: {
    fontSize: FontSizes.xs,
    fontWeight: '600',
    color: '#9A680A',
    backgroundColor: '#FEF5E1',
    paddingHorizontal: scaleFont(9),
    paddingVertical: scaleFont(3),
    borderRadius: BorderRadius.pill,
  },

  client: {padding: scaleFont(14)},
  clientName: {...Typography.bodyBold, paddingBottom: scaleFont(12), borderBottomWidth: 1},
  field: {flexDirection: 'row', alignItems: 'center', gap: scaleFont(10), marginTop: Spacing.md, padding: scaleFont(12), borderRadius: BorderRadius.sm},
  fieldIcon: {width: scaleFont(22), alignItems: 'center'},
  separator: {width: 1, alignSelf: 'stretch'},
  fieldLabel: {...Typography.caption},
  mobile: {...Typography.body},
  more: {flexDirection: 'row', alignItems: 'center', justifyContent: 'center', gap: scaleFont(6), minHeight: 44},
  moreText: {...Typography.caption, fontWeight: '700'},
  flipped: {transform: [{rotate: '180deg'}]},
  details: {padding: Spacing.md, borderRadius: BorderRadius.md, gap: scaleFont(6)},
  detailRow: {flexDirection: 'row', gap: scaleFont(12), paddingVertical: scaleFont(10), borderBottomWidth: 1},
  detailLabel: {fontSize: FontSizes.xs},
  detailValue: {...Typography.caption, fontWeight: '600'},
  timing: {flexDirection: 'row', alignItems: 'center', gap: scaleFont(6)},
});
