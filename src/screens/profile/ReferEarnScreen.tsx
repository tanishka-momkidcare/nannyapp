import React, {useCallback, useEffect, useState} from 'react';
import {ActivityIndicator, ScrollView, StyleSheet, Text, TouchableOpacity, View} from 'react-native';
import {useNavigation} from '@react-navigation/native';
import type {NativeStackNavigationProp} from '@react-navigation/native-stack';
import {ScreenWrapper} from '../../components/ScreenWrapper';
import {ScreenHeader} from '../../components/ScreenHeader';
import {FaqItem} from '../../components/FaqItem';
import {Glyph, type GlyphName} from '../../components/Glyph';
import {EmptyState} from '../../components/EmptyState';
import {useTheme} from '../../context';
import {useReducedMotion} from '../../hooks/useReducedMotion';
import {BorderRadius, FontSizes, Layout, Spacing, Typography, scaleFont} from '../../constants';
import type {AppStackParamList} from '../../navigation/types';
import {
  fetchReferralHistory,
  fetchReferralProgram,
  type Referral,
  type ReferralPage,
  type ReferralProgram,
} from '../../services/referralApi';
import {ReferSheet, ReferSuccessSheet, TermsSheet} from './ReferSheets';
import GiftPop from '../../assets/giftPop.svg';
import HolderIcon from '../../assets/icons/profileTab.svg';

const MONTHS = ['Jan', 'Feb', 'Mar', 'Apr', 'May', 'Jun', 'Jul', 'Aug', 'Sep', 'Oct', 'Nov', 'Dec'];

function referredDate(iso: string) {
  const date = new Date(iso);
  if (Number.isNaN(date.getTime())) return iso;
  return `${String(date.getDate()).padStart(2, '0')} ${MONTHS[date.getMonth()]} ${date.getFullYear()}`;
}

function ReferralCard({referral}: {referral: Referral}) {
  const {colors, isDark} = useTheme();
  const muted = isDark ? colors.textSecondary : colors.textMuted;
  // None of these means a bonus was paid.
  const statuses: Record<string, {icon: GlyphName; color: string; text: string}> = {
    new: {icon: 'check', color: colors.success, text: 'आपने सफलतापूर्वक इन्हें रेफर किया'},
    inProgress: {icon: 'clock', color: colors.primary, text: 'प्रक्रिया जारी है'},
    qualified: {icon: 'check', color: colors.success, text: 'योग्य पाई गईं'},
    needTraining: {icon: 'clock', color: colors.primary, text: 'ट्रेनिंग की ज़रूरत है'},
    rejected: {icon: 'warning', color: colors.danger, text: 'चयन नहीं हुआ'},
  };
  const status = statuses[referral.status] ?? {icon: 'warning' as const, color: muted, text: referral.status};

  return (
    <View style={[styles.card, styles.referral, {backgroundColor: isDark ? colors.surface : '#FFFFFF'}]}>
      <View style={styles.referralTop}>
        <View style={[styles.referralIcon, {backgroundColor: colors.inputBackground}]}>
          <HolderIcon width={scaleFont(16)} height={scaleFont(16)} fill={colors.text} />
        </View>
        <View style={styles.flex}>
          <Text style={[styles.name, {color: colors.text}]}>{referral.name}</Text>
          <Text style={[styles.small, {color: muted}]}>रेफर किया: {referredDate(referral.referredAt)}</Text>
        </View>
      </View>
      <View style={[styles.status, {backgroundColor: colors.inputBackground}]}>
        <Glyph name={status.icon} size={scaleFont(15)} color={status.color} />
        <Text style={[styles.statusText, {color: status.color}]}>{status.text}</Text>
      </View>
    </View>
  );
}

function Failed({message, onRetry}: {message: string; onRetry: () => void}) {
  const {colors} = useTheme();
  return (
    <View style={styles.failed}>
      <Text accessibilityRole="alert" style={[styles.small, {color: colors.danger}]}>{message}</Text>
      <TouchableOpacity accessibilityRole="button" style={styles.link} onPress={onRetry}>
        <Text style={[styles.linkText, {color: colors.primary}]}>दोबारा कोशिश करें</Text>
      </TouchableOpacity>
    </View>
  );
}

export function ReferEarnScreen() {
  const navigation = useNavigation<NativeStackNavigationProp<AppStackParamList>>();
  const {colors, isDark} = useTheme();
  const muted = isDark ? colors.textSecondary : colors.textMuted;
  const reduceMotion = useReducedMotion();
  const [program, setProgram] = useState<ReferralProgram | null>(null);
  const [programError, setProgramError] = useState('');
  const [history, setHistory] = useState<(ReferralPage & {page: number}) | null>(null);
  const [historyError, setHistoryError] = useState('');
  const [loadingMore, setLoadingMore] = useState(false);
  const [expanded, setExpanded] = useState(false);
  const [openFaq, setOpenFaq] = useState<number | null>(null);
  const [sheet, setSheet] = useState<'terms' | 'refer' | 'success' | null>(null);

  const loadProgram = useCallback(async () => {
    setProgramError('');
    try {
      setProgram(await fetchReferralProgram());
    } catch (error) {
      setProgramError((error as Error).message);
    }
  }, []);

  const loadHistory = useCallback(async () => {
    setHistoryError('');
    try {
      setHistory({...(await fetchReferralHistory(1)), page: 1});
    } catch (error) {
      setHistoryError((error as Error).message);
    }
  }, []);

  useEffect(() => {
    loadProgram();
    loadHistory();
  }, [loadProgram, loadHistory]);

  async function loadMore() {
    if (!history || loadingMore) return;
    setLoadingMore(true);
    setHistoryError('');
    try {
      const next = await fetchReferralHistory(history.page + 1);
      setHistory({...next, page: history.page + 1, items: [...history.items, ...next.items]});
    } catch (error) {
      setHistoryError((error as Error).message);
    } finally {
      setLoadingMore(false);
    }
  }

  const amount = program && (program.currency === 'INR' ? `₹${program.maxBonus}` : `${program.currency} ${program.maxBonus}`);
  const card = {backgroundColor: isDark ? colors.surface : '#FFFFFF'};

  return (
    <ScreenWrapper>
      <ScreenHeader title="रेफर करें और कमाएं" />
      <ScrollView showsVerticalScrollIndicator={false} contentContainerStyle={styles.content}>
        {!program ? (
          programError ? (
            <Failed message={programError} onRetry={loadProgram} />
          ) : (
            <ActivityIndicator style={styles.loader} size="large" color={colors.primary} />
          )
        ) : (
          <>
            <View style={[styles.hero, {backgroundColor: isDark ? colors.surface : '#EFF5FD'}]}>
              <GiftPop width={scaleFont(200)} height={scaleFont(98)} />
              <Text accessibilityRole="header" style={[styles.heroTitle, {color: colors.text}]}>
                {`हर रेफरल (प्रति व्यक्ति) पर\n${amount} तक बोनस!*`}
              </Text>
              <Text style={[styles.heroText, {color: muted}]}>
                {`अपनी सहेलियों को Momkidcare से जोड़ें। उनके कम से कम ${program.minimumWorkMonths} महीने सफलतापूर्वक काम करने और जांच के बाद बोनस मिलता है।`}
              </Text>
              <TouchableOpacity accessibilityRole="button" style={styles.link} onPress={() => setSheet('terms')}>
                <Text style={[styles.terms, {color: colors.primary}]}>* नियम और शर्तें लागू (T&C Apply)</Text>
              </TouchableOpacity>
              <TouchableOpacity accessibilityRole="button" style={styles.share} onPress={() => setSheet('refer')}>
                <Glyph name="share" size={scaleFont(15)} color="#FFFFFF" />
                <Text style={styles.shareText}>अपनी सहेली के साथ शेयर करें</Text>
              </TouchableOpacity>
            </View>

            <View style={[styles.card, styles.how, card]}>
              <Text accessibilityRole="header" style={[styles.sectionTitle, styles.howTitle, {color: colors.text, borderBottomColor: colors.border}]}>
                यह कैसे काम करता है?
              </Text>
              {program.steps.map((step, index) => (
                <View key={step} style={styles.step}>
                  <View style={[styles.stepNumber, {backgroundColor: colors.iconCircleBackground}]}>
                    <Text style={[styles.name, {color: colors.text}]}>{index + 1}</Text>
                  </View>
                  <Text style={[styles.stepText, {color: colors.text}]}>{step}</Text>
                </View>
              ))}
            </View>

            <Text accessibilityRole="header" style={[styles.sectionTitle, styles.section, {color: colors.textBlue}]}>
              अक्सर पूछे जाने वाले प्रश्न
            </Text>
            {program.faq.map((item, index) => (
              <FaqItem
                key={item.q}
                item={item}
                isExpanded={openFaq === index}
                reduceMotion={reduceMotion}
                onToggle={() => setOpenFaq(open => (open === index ? null : index))}
              />
            ))}
          </>
        )}

        <View style={[styles.historyHead, styles.section]}>
          <Text accessibilityRole="header" style={[styles.sectionTitle, {color: colors.text}]}>मेरे रेफ़रल (HISTORY)</Text>
          {history && (
            <Text style={[styles.chip, {color: colors.primary, backgroundColor: colors.iconCircleBackground}]}>
              कुल रेफरल: {history.total}
            </Text>
          )}
        </View>
        {!!historyError && <Failed message={historyError} onRetry={loadHistory} />}
        {!history ? (
          !historyError && <ActivityIndicator style={styles.loader} color={colors.primary} />
        ) : history.items.length === 0 ? (
          <EmptyState
            icon="share"
            badge="plus"
            title="अभी तक कोई रेफरल नहीं है"
            text="अपनी सहेली को रेफर करें, उनकी जानकारी यहाँ दिखेगी।"
          />
        ) : (
          <>
            <View style={styles.list}>
              {(expanded ? history.items : history.items.slice(0, 1)).map(referral => (
                <ReferralCard key={referral.id} referral={referral} />
              ))}
            </View>
            <View style={styles.more}>
              {expanded && history.hasMore && (
                <TouchableOpacity accessibilityRole="button" disabled={loadingMore} style={styles.link} onPress={loadMore}>
                  <Text style={[styles.linkText, {color: colors.primary}]}>{loadingMore ? 'लोड हो रहा है…' : 'और देखें'}</Text>
                </TouchableOpacity>
              )}
              {history.total > 1 && (
                <TouchableOpacity
                  accessibilityRole="button"
                  accessibilityState={{expanded}}
                  style={styles.link}
                  onPress={() => setExpanded(open => !open)}>
                  <Text style={[styles.linkText, {color: colors.primary}]}>{expanded ? 'View less' : 'View more'}</Text>
                </TouchableOpacity>
              )}
            </View>
          </>
        )}
      </ScrollView>

      <TermsSheet visible={sheet === 'terms'} onClose={() => setSheet(null)} terms={program?.terms ?? []} />
      <ReferSheet
        visible={sheet === 'refer'}
        onClose={() => setSheet(null)}
        onSent={() => {
          setSheet('success');
          loadHistory();
        }}
      />
      <ReferSuccessSheet
        visible={sheet === 'success'}
        onClose={() => setSheet(null)}
        onDashboard={() => {
          setSheet(null);
          navigation.popTo('MainTabs', {screen: 'Home'});
        }}
      />
    </ScreenWrapper>
  );
}

const styles = StyleSheet.create({
  flex: {flex: 1, minWidth: 0},
  content: {paddingHorizontal: Spacing.lg, paddingTop: Layout.contentGap, paddingBottom: Spacing.xxl},
  loader: {marginVertical: Spacing.xl},
  failed: {alignItems: 'center', marginVertical: Spacing.md},
  link: {minHeight: 36, justifyContent: 'center', paddingHorizontal: Spacing.sm},
  linkText: {...Typography.caption, fontWeight: '700'},

  hero: {alignItems: 'center', padding: Spacing.lg, borderRadius: BorderRadius.xl},
  heroTitle: {...Typography.bodyBold, fontSize: FontSizes.subtitle2, textAlign: 'center', marginTop: Spacing.sm},
  heroText: {...Typography.body, textAlign: 'center', marginTop: Spacing.sm},
  terms: {...Typography.caption},
  share: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: Spacing.sm,
    minHeight: 44,
    paddingHorizontal: Spacing.md,
    borderRadius: BorderRadius.button,
    backgroundColor: '#3CD186',
  },
  shareText: {...Typography.bodyBold, color: '#FFFFFF'},

  card: {borderRadius: BorderRadius.xl, padding: Spacing.lg, boxShadow: '0 4px 16px rgba(0, 0, 0, 0.08)'},
  how: {marginTop: Spacing.xl, gap: Spacing.md},
  sectionTitle: {...Typography.bodyBold, fontSize: FontSizes.subtitle2},
  howTitle: {paddingBottom: Spacing.sm, borderBottomWidth: 1.5},
  step: {flexDirection: 'row', gap: scaleFont(12)},
  stepNumber: {
    width: scaleFont(26),
    height: scaleFont(26),
    borderRadius: BorderRadius.pill,
    alignItems: 'center',
    justifyContent: 'center',
  },
  stepText: {...Typography.body, flex: 1},
  small: {...Typography.caption},
  section: {marginTop: Spacing.xl},

  historyHead: {flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', marginBottom: Spacing.md},
  chip: {...Typography.caption, fontWeight: '700', paddingHorizontal: scaleFont(10), paddingVertical: scaleFont(5), borderRadius: 4},
  list: {gap: scaleFont(12)},
  referral: {borderRadius: BorderRadius.lg},
  referralTop: {flexDirection: 'row', alignItems: 'center', gap: Spacing.md},
  referralIcon: {width: scaleFont(28), height: scaleFont(28), borderRadius: 4, alignItems: 'center', justifyContent: 'center'},
  name: {...Typography.bodyBold},
  status: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: scaleFont(10),
    marginTop: scaleFont(12),
    paddingHorizontal: scaleFont(12),
    paddingVertical: scaleFont(8),
    borderRadius: 4,
  },
  statusText: {...Typography.caption, fontWeight: '700', flex: 1},
  more: {flexDirection: 'row', justifyContent: 'flex-end', gap: Spacing.md, marginTop: Spacing.sm},
});
