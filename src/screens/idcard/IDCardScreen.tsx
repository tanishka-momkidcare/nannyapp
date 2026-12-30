import React, {useCallback, useEffect, useRef, useState} from 'react';
import {ActivityIndicator, Alert, Image, Linking, ScrollView, StatusBar, StyleSheet, Text, TouchableOpacity, View} from 'react-native';
import {captureRef} from 'react-native-view-shot';
import {useIsFocused} from '@react-navigation/native';
import {SafeAreaView, useSafeAreaInsets} from 'react-native-safe-area-context';
import LinearGradient from 'react-native-linear-gradient';
import {BlurEllipse} from '../../components/BlurEllipse';
import {MKCLogoIconBlue} from '../../assets/images/MKCLogoIconBlue';
import {LoginScreenBottomIcon} from '../../assets/images/LoginScreenBottomIcon';
import {Glyph} from '../../components/Glyph';
import {EmptyState} from '../../components/EmptyState';
import {SupportBanner} from '../../components/SupportBanner';
import {useAuth, useTheme} from '../../context';
import {BorderRadius, FontSizes, Layout, Spacing, Typography, scaleFont, scaleLineHeight} from '../../constants';
import {fetchIdCard, IdNotGeneratedError, type DigitalId} from '../../services/idCardApi';
import {ApiError} from '../../services/apiRequest';
import {saveBase64} from '../../services/savePassbook';
import {OFFICE} from '../../content/about';
import banner from '../../assets/idCardBanner.webp';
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
const indiaTime = new Intl.DateTimeFormat('en-IN', {
  timeZone: 'Asia/Kolkata', hour: '2-digit', minute: '2-digit', hour12: true,
});
const clockTime = (value: string) => indiaTime.format(new Date(value)).replace(/\s+/g, ' ').toUpperCase();

function call(phone: string) {
  Linking.openURL(phone).catch(() => Alert.alert('कॉल नहीं हो पाई।'));
}

function IdCard({vendor, onReady}: {vendor: DigitalId['card']; onReady: () => void}) {
  const {colors, isDark} = useTheme();
  const [photo, setPhoto] = useState(vendor.profileImage);
  const [photoReady, setPhotoReady] = useState(false);
  const [bannerReady, setBannerReady] = useState(false);
  useEffect(() => {
    if (photoReady && bannerReady) onReady();
  }, [photoReady, bannerReady, onReady]);
  const muted = isDark ? colors.textSecondary : colors.textMuted;
  const name = vendor.name ?? NONE;
  const facts: [string, string][] = [
    ['Category', vendor.category],
    ['Age', vendor.age === null ? NONE : String(vendor.age)],
    ['Email', vendor.email || NONE],
    ['Phone', vendor.mobile || NONE],
    ['Service start', slashDate(vendor.serviceStartDate)],
    ['Address', vendor.address ?? NONE],
  ];

  return (
    <View style={[styles.card, {backgroundColor: colors.card}]}>
      <View style={styles.cardClip}>
        <View style={[styles.banner, {backgroundColor: colors.primary}]}>
          <Image source={banner} resizeMode="cover" accessible={false} style={styles.bannerImage} onLoadEnd={() => setBannerReady(true)} />
          <LogoWhite width={scaleFont(78)} height={(scaleFont(78) * 870) / 1970} style={styles.logo} />
        </View>
        <View style={[styles.photo, {backgroundColor: colors.card, borderColor: colors.primary}]}>
          {photo ? (
            <Image accessibilityLabel="प्रोफाइल फोटो" source={{uri: photo}} style={styles.bannerImage}
              fadeDuration={0} onLoad={() => setPhotoReady(true)} onError={() => setPhoto(null)} />
          ) : (
            <Text onLayout={() => setPhotoReady(true)} style={[styles.initial, {color: muted}]}>{name.charAt(0).toUpperCase()}</Text>
          )}
        </View>
        <Text style={[styles.name, {color: colors.text}]}>{name || NONE}</Text>
        {!!vendor.services.length && <Text style={[styles.role, {color: colors.textBlue}]}>{vendor.services.join(', ')}</Text>}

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
          <Text style={[styles.vendorIdText, {color: colors.textBlue}]}>Vendor Id : {vendor.mkcId}</Text>
        </View>
        <Text style={[styles.web, {color: colors.textBlue}]}>www.momkidcare.com</Text>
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

function ClientCard({client}: {client: NonNullable<DigitalId['currentClient']>}) {
  const {colors, isDark} = useTheme();
  const muted = isDark ? colors.textSecondary : colors.textMuted;
  const [open, setOpen] = useState(false);
  const period = `${shortDate(client.startDate)} - ${shortDate(client.endDate)}`;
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
        <TouchableOpacity accessibilityRole="link" accessibilityLabel={`Call ${client.name}`} onPress={() => call(`tel:${client.mobile}`)}>
          <Text style={[styles.mobile, {color: colors.primary}]}>{client.mobile}</Text>
        </TouchableOpacity>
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
          <View style={styles.detailRow}>
            {detail('सर्विस (SERVICE)', client.service ?? NONE)}
            {detail('प्रकार (TYPE)', client.serviceType ?? NONE)}
          </View>
          <View style={[styles.detailRow, {borderBottomColor: colors.border}]}>
            {detail('समय अवधि (PERIOD)', period)}
            {detail('अवधि (TENURE)', client.tenure)}
          </View>
        </View>
      )}
    </View>
  );
}

export function IDCardScreen() {
  const {isLoggedIn, vendorId} = useAuth();
  return isLoggedIn && vendorId ? <DigitalIdScreen key={vendorId} /> : null;
}

function DigitalIdScreen() {
  const {signOut} = useAuth();
  const {colors, isDark} = useTheme();
  const insets = useSafeAreaInsets();
  const muted = isDark ? colors.textSecondary : colors.textMuted;
  const [data, setData] = useState<DigitalId | null>(null);
  const [error, setError] = useState<ApiError | null>(null);
  const [attempt, setAttempt] = useState(0);
  const [waiting, setWaiting] = useState(false);
  const [ready, setReady] = useState(false);
  const [saving, setSaving] = useState(false);
  const cardRef = useRef<View>(null);
  const onReady = useCallback(() => setReady(true), []);
  const retryAt = useRef(0);

  const focused = useIsFocused();
  useEffect(() => {
    if (!focused) return;
    const controller = new AbortController();
    let timer: ReturnType<typeof setTimeout>;
    const wait = () => {
      setWaiting(true);
      timer = setTimeout(() => setWaiting(false), retryAt.current - Date.now());
    };
    async function load() {
      if (retryAt.current > Date.now()) return wait();
      setWaiting(false);
      setError(null);
      try {
        const result = await fetchIdCard(controller.signal);
        if (!controller.signal.aborted) setData(result);
      } catch (failure) {
        if (controller.signal.aborted) return;
        if (failure instanceof ApiError && failure.status === 429) {
          const retry = failure.retryAfter;
          const deadline = retry && /^\d+$/.test(retry) ? Date.now() + Number(retry) * 1000 : Date.parse(retry ?? '');
          retryAt.current = deadline > Date.now() ? deadline : Date.now() + 30000;
          wait();
        }
        setError(failure instanceof ApiError ? failure : new ApiError('आईडी कार्ड लोड नहीं हुआ।'));
      }
    }
    load();
    return () => {
      controller.abort();
      clearTimeout(timer);
      setData(null);
      setReady(false);
    };
  }, [focused, attempt]);

  async function download() {
    const card = cardRef.current;
    if (!card || !ready || saving) return;
    setSaving(true);
    try {
      const png = await captureRef(card, {format: 'png', result: 'base64'});
      if (cardRef.current !== card) return;
      const result = await saveBase64(png, `Digital-ID-${Date.now()}.png`, 'image/png');
      if (result === 'saved') Alert.alert('आईडी कार्ड डाउनलोड हो गया।');
    } catch {
      Alert.alert('आईडी कार्ड डाउनलोड नहीं हुआ। दोबारा कोशिश करें।');
    } finally {
      setSaving(false);
    }
  }

  if (!focused) return null;
  const panel = [styles.panel, {backgroundColor: colors.card}];
  const unavailable = error?.status === 403 || error instanceof IdNotGeneratedError;

  return (
    <SafeAreaView edges={unavailable ? [] : ['top']} style={[styles.flex, {backgroundColor: colors.background}]}>
      {unavailable && (
        <StatusBar translucent backgroundColor="transparent" barStyle={isDark ? 'light-content' : 'dark-content'} />
      )}
      <ScrollView showsVerticalScrollIndicator={false} contentContainerStyle={styles.scroll}>
        {/* The same soft colours and shapes as the Home screen, scrolling with the card. */}
        <LinearGradient
          colors={isDark ? [colors.background, colors.background] : [colors.selectedRow, colors.background, colors.cardTinted]}
          style={[styles.content, unavailable && {paddingTop: Spacing.md + insets.top}]}>
          <View pointerEvents="none" style={[StyleSheet.absoluteFill, styles.backdrop]}>
            <BlurEllipse width={scaleFont(320)} height={scaleFont(190)} opacity={isDark ? 0.08 : 0.45} style={styles.glow} />
            <MKCLogoIconBlue width={scaleFont(120)} height={scaleFont(120)} style={styles.mark} />
            <View style={styles.blob}>
              <LoginScreenBottomIcon width={scaleFont(214)} height={scaleFont(221)} />
            </View>
          </View>
        {error?.status === 403 ? (
          <>
            <View style={styles.unavailable}>
              <View accessible={false} style={[styles.halo, {backgroundColor: colors.iconCircleBackground}]}>
                <View style={[styles.orbit, {borderColor: colors.avatarBackground}]} />
                <LinearGradient colors={[colors.textBlue, colors.primary]} useAngle angle={135} style={styles.idSymbol}>
                  <Glyph name="idCard" size={scaleFont(48)} color={colors.textInverse} />
                </LinearGradient>
                <View style={[styles.clockBadge, {borderColor: colors.background}]}>
                  <Glyph name="clock" size={scaleFont(20)} color="#744604" />
                </View>
              </View>
              <Text accessibilityRole="header" style={[styles.unavailableTitle, {color: colors.text}]}>
                आईडी कार्ड अभी उपलब्ध नहीं है
              </Text>
              <Text style={[styles.unavailableNote, {color: colors.textSecondary}]}>
                Momkidcare के साथ आपकी ऑनबोर्डिंग पूरी होने के बाद आप यहाँ से अपना डिजिटल आईडी कार्ड डाउनलोड कर सकेंगे।
              </Text>
            </View>
            <SupportBanner inline style={styles.support} onCall={() => call(OFFICE.phone)} />
          </>
        ) : error && (
          <View style={styles.failed}>
            {error instanceof IdNotGeneratedError ? (
              <EmptyState icon="clock" badge="refresh" title={error.message} text="कार्ड बनने पर आप इसे यहाँ से डाउनलोड कर सकेंगे।" />
            ) : (
              <Text accessibilityRole="alert" style={[styles.note, {color: colors.danger}]}>
                {error.message}
              </Text>
            )}
            <TouchableOpacity accessibilityRole="button" disabled={waiting} style={styles.more}
                onPress={() => {
                  if (error.status === 401) return signOut();
                  if (error.status === 404) return call(OFFICE.phone);
                  setAttempt(value => value + 1);
                }}>
                <Text style={[styles.moreText, {color: colors.primary}]}>
                  {error.status === 401 ? 'दोबारा लॉग इन करें' : error.status === 404 ? 'सहायता के लिए कॉल करें' :
                    waiting ? 'थोड़ा इंतज़ार करें' : 'दोबारा कोशिश करें'}
                </Text>
            </TouchableOpacity>
          </View>
        )}
        {!data ? (
          !error && <ActivityIndicator style={styles.loader} size="large" color={colors.primary} />
        ) : (
          <>
            <View ref={cardRef} collapsable={false} testID="digital-id-export">
              <IdCard vendor={data.card} onReady={onReady} />
            </View>

            <View style={[styles.disclaimer, {backgroundColor: isDark ? colors.surface : '#FEFBED'}]}>
              <Glyph name="warning" size={scaleFont(18)} color="#A85923" />
              <View style={styles.flex}>
                <Text style={styles.disclaimerTitle}>DISCLAIMER</Text>
                <Text style={styles.disclaimerText}>{DISCLAIMER}</Text>
              </View>
            </View>

            <Text style={[styles.section, {color: muted}]}>Download Digital Id Card</Text>
            <TouchableOpacity accessibilityRole="button" accessibilityLabel="Download Digital ID" disabled={!ready || saving}
              onPress={download} style={[...panel, styles.download]}>
              <IDCardIcon width={scaleFont(26)} height={scaleFont(26)} fill={colors.primary} />
              <Text style={[styles.downloadText, {color: colors.text}]}>डिजिटल आईडी कार्ड</Text>
              {ready && !saving ? <Glyph name="download" size={scaleFont(20)} color={colors.primary} /> : <ActivityIndicator color={colors.primary} />}
            </TouchableOpacity>

            {data.currentClient && (
              <>
                <Text style={[styles.section, {color: muted}]}>Current Client</Text>
                <ClientCard client={data.currentClient} />
              </>
            )}
            {data.currentShift && (
              <>
                <Text style={[styles.section, {color: muted}]}>ड्यूटी का समय (IST)</Text>
                <View style={[...panel, styles.client, styles.timing]}>
                  <Glyph name="clock" size={scaleFont(14)} color={colors.primary} />
                  <Text style={[styles.detailValue, {color: colors.text}]}>
                    {`${clockTime(data.currentShift.startTime)} - ${clockTime(data.currentShift.endTime)}`}
                  </Text>
                </View>
              </>
            )}
          </>
        )}
        </LinearGradient>
      </ScrollView>
    </SafeAreaView>
  );
}

const PHOTO = scaleFont(110);

const styles = StyleSheet.create({
  flex: {flex: 1, minWidth: 0},
  backdrop: {overflow: 'hidden'},
  glow: {position: 'absolute', top: -scaleFont(60), left: -scaleFont(90)},
  mark: {position: 'absolute', left: -scaleFont(64), top: Spacing.lg},
  blob: {position: 'absolute', right: -scaleFont(30), top: '45%'},
  scroll: {flexGrow: 1},
  content: {flexGrow: 1, paddingHorizontal: Spacing.lg, paddingTop: Spacing.md, paddingBottom: Spacing.tabBarSpace + Spacing.lg},
  loader: {marginTop: Spacing.xxl},
  unavailable: {
    alignItems: 'center', paddingTop: Spacing.xl, paddingBottom: Layout.sectionGap,
  },
  halo: {
    width: scaleFont(124), height: scaleFont(124), borderRadius: scaleFont(62),
    alignItems: 'center', justifyContent: 'center', marginBottom: Spacing.xl,
  },
  orbit: {
    position: 'absolute', width: scaleFont(144), height: scaleFont(144),
    borderRadius: scaleFont(72), borderWidth: 1,
  },
  idSymbol: {
    width: scaleFont(84), height: scaleFont(60), borderRadius: BorderRadius.lg,
    alignItems: 'center', justifyContent: 'center', transform: [{rotate: '-8deg'}],
  },
  clockBadge: {
    position: 'absolute', bottom: Spacing.md, right: Layout.itemGap, backgroundColor: '#FFE3A1',
    width: scaleFont(38), height: scaleFont(38), borderRadius: scaleFont(19), borderWidth: 3,
    alignItems: 'center', justifyContent: 'center',
  },
  unavailableTitle: {...Typography.notoHeading3, textAlign: 'center'},
  support: {width: '100%', maxWidth: scaleFont(290), alignSelf: 'center'},
  unavailableNote: {
    ...Typography.notoSubheading4, lineHeight: scaleLineHeight(24), textAlign: 'center',
    maxWidth: scaleFont(290), marginTop: Layout.itemGap,
  },
  failed: {alignItems: 'center', marginBottom: Spacing.md},
  note: {...Typography.caption, textAlign: 'center'},

  // Filled boxes: no shadows or outlines.
  card: {borderRadius: BorderRadius.container},
  cardClip: {borderRadius: BorderRadius.container, overflow: 'hidden', alignItems: 'center', paddingBottom: Spacing.hp},
  banner: {alignSelf: 'stretch', height: scaleFont(120)},
  bannerImage: {width: '100%', height: '100%'},
  logo: {position: 'absolute', alignSelf: 'center', top: scaleFont(12)},
  photo: {
    width: PHOTO,
    height: PHOTO,
    marginTop: -PHOTO / 2,
    borderRadius: PHOTO / 2,
    borderWidth: 2,
    alignItems: 'center',
    justifyContent: 'center',
    overflow: 'hidden',
  },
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

  disclaimer: {flexDirection: 'row', gap: scaleFont(12), marginTop: Layout.sectionGap, padding: Spacing.md, borderRadius: BorderRadius.container},
  disclaimerTitle: {fontSize: FontSizes.xs, fontWeight: '700', color: '#A85923'},
  disclaimerText: {fontSize: FontSizes.xs, lineHeight: scaleLineHeight(18), color: '#A85923'},

  section: {...Typography.bodyBold, marginTop: Layout.sectionGap, marginBottom: Layout.contentGap},
  panel: {borderRadius: BorderRadius.container},
  download: {flexDirection: 'row', alignItems: 'center', gap: scaleFont(14), padding: Spacing.md, borderRadius: BorderRadius.button},
  downloadText: {...Typography.body, flex: 1},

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
