import React, {useEffect, useRef, useState} from 'react';
import {
  ActivityIndicator, Animated, BackHandler, Easing, Image, Platform, ScrollView,
  StyleSheet, Text, TouchableOpacity, View,
} from 'react-native';
import {useNavigation} from '@react-navigation/native';
import Ionicons from 'react-native-vector-icons/Ionicons';
import {WebView} from 'react-native-webview';
import hero from '../../assets/aboutHero.webp';
import rajni from '../../assets/about/rajni.jpg';
import meena from '../../assets/about/meena.jpg';
import geeta from '../../assets/about/geeta.jpg';
import aarti from '../../assets/about/aarti.jpg';
import startup from '../../assets/about/startup-india.png';
import dwssc from '../../assets/about/dwssc.png';
import Wallet from '../../assets/icons/wallet.svg';
import Bank from '../../assets/icons/bank.svg';
import HealthCard from '../../assets/icons/health-card.svg';
import Gift from '../../assets/icons/giftBlue.svg';
import {MKCLogo} from '../../assets/images/MKCLogo';
import {Glyph} from '../../components/Glyph';
import {BorderRadius, FontSizes, Layout, Spacing, Typography, scaleFont, scaleLineHeight} from '../../constants';
import {CHANNEL, SOCIAL} from '../../content/about';
import page from '../../content/aboutPage.json';
import {useTheme} from '../../context';
import {useReducedMotion} from '../../hooks/useReducedMotion';
import {InfoScreen, useMuted} from './blocks';
import {Banner, Heading, Help, openLink, s, Tiles, usePanelColors} from './InfoPanels';

const icons = [Wallet, Bank, HealthCard, Gift];
const perks = page.perks.map((item, index) => ({...item, Icon: icons[index]}));
const portraits = [rajni, meena, geeta, aarti];
const affiliations = [startup, dwssc];
const storyWidth = scaleFont(272);
const videoWidth = scaleFont(196);
const videoFooterHeight = Math.max(68, scaleFont(76));
const gap = Layout.itemGap;
type Video = typeof page.videos[number];
const poster = (video: Video) => `https://img.youtube.com/vi/${video.id}/hqdefault.jpg`;

function Stories() {
  const [active, setActive] = useState(0);
  const {colors, isDark} = useTheme();
  const {tint, ink, line} = usePanelColors();
  const muted = useMuted();
  return (
    <>
      <ScrollView horizontal showsHorizontalScrollIndicator={false} decelerationRate="fast"
        snapToInterval={storyWidth + gap} style={styles.rail} contentContainerStyle={styles.items}
        scrollEventThrottle={32} onScroll={({nativeEvent: {contentOffset, contentSize, layoutMeasurement}}) => {
          const last = contentOffset.x + layoutMeasurement.width >= contentSize.width - 1;
          setActive(last ? page.stories.length - 1 : Math.max(0, Math.round(contentOffset.x / (storyWidth + gap))));
        }}>
        {page.stories.map(({name, img, text}, index) => {
          const [start, emphasis, end] = text.split(/\[\[|\]\]/);
          return (
            <View key={img} style={[styles.story, {backgroundColor: tint}]}>
              <View style={styles.person}>
                <View>
                  <Image source={portraits[index]} accessible={false} style={styles.face} />
                  <Text style={[styles.quote, {backgroundColor: colors.primary}]}>“</Text>
                </View>
                <View style={s.flex}>
                  <Text style={[s.headline, {color: colors.text}]}>{name}</Text>
                  <Text style={[s.small, {color: muted}]}>नैनी / जापा</Text>
                </View>
              </View>
              <Text style={[styles.body, {color: ink}]}>
                {start}<Text style={[Typography.notoHeading5, {color: isDark ? colors.textBlue : colors.primaryDark}]}>{emphasis}</Text>{end}
              </Text>
            </View>
          );
        })}
      </ScrollView>
      <View style={styles.dots}>
        {page.stories.map(({img}, index) => (
          <View key={img} style={[styles.dot, {width: index === active ? 16 : 6, backgroundColor: index === active ? colors.primary : line}]} />
        ))}
      </View>
    </>
  );
}

function YouTubeLink() {
  const {colors} = useTheme();
  return (
    <TouchableOpacity accessibilityRole="link" style={styles.channel} onPress={() => openLink(CHANNEL)}>
      <Ionicons name="logo-youtube" size={scaleFont(20)} color="#E62117" />
      <Text style={[styles.link, s.flex, {color: colors.textBlue}]}>
        YouTube पर और वीडियो
      </Text>
      <Glyph name="next" size={14} color={colors.iconBlue} />
    </TouchableOpacity>
  );
}

function InlineVideo({video, startX, rowHeight, width, close, reduceMotion, progress}: {
  video: Video; startX: number; rowHeight: number; width: number; close: () => void;
  reduceMotion: boolean; progress: Animated.Value;
}) {
  const {colors} = useTheme();
  const playerWidth = width - 2 * Spacing.sm;
  const playerHeight = Math.max(200, playerWidth * 9 / 16);
  const thumbHeight = videoWidth * 9 / 16;
  const rowProgress = useRef(new Animated.Value(reduceMotion ? 1 : 0)).current;
  const posterOpacity = useRef(new Animated.Value(1)).current;
  const [closing, setClosing] = useState(false);
  const [status, setStatus] = useState<'opening' | 'loading' | 'ready' | 'failed'>('opening');
  const dismiss = () => setClosing(true);
  const from = (start: number, end = 0) => progress.interpolate({inputRange: [0, 1], outputRange: [start, end]});
  const uri = `https://www.youtube-nocookie.com/embed/${video.id}?autoplay=1&rel=0&playsinline=1&modestbranding=1`;

  useEffect(() => {
    const finish = () => {
      if (closing) close();
      else setStatus(current => current === 'opening' ? 'loading' : current);
    };
    const toValue = closing ? 0 : 1;
    if (reduceMotion) {
      progress.setValue(toValue);
      rowProgress.setValue(toValue);
      finish();
      return;
    }
    const timing = {
      toValue, duration: closing ? 240 : 300,
      easing: closing ? Easing.bezier(0.4, 0, 0.2, 1) : Easing.bezier(0.25, 0.1, 0.25, 1),
    };
    // Keep the player at its final resolution. Only the space below it needs layout updates.
    const animation = Animated.parallel([
      Animated.timing(progress, {...timing, useNativeDriver: Platform.OS !== 'web'}),
      Animated.timing(rowProgress, {...timing, useNativeDriver: false}),
    ]);
    animation.start(({finished}) => {
      if (finished) finish();
    });
    return () => animation.stop();
  }, [close, closing, progress, reduceMotion, rowProgress]);

  useEffect(() => {
    const toValue = closing || status === 'opening' || status === 'loading' ? 1 : 0;
    if (reduceMotion || (!closing && toValue === 1)) {
      posterOpacity.setValue(toValue);
      return;
    }
    const fade = Animated.timing(posterOpacity, {
      toValue, duration: closing ? 80 : 140, easing: Easing.out(Easing.quad),
      useNativeDriver: Platform.OS !== 'web',
    });
    fade.start();
    return () => fade.stop();
  }, [closing, posterOpacity, reduceMotion, status]);

  useEffect(() => {
    if (Platform.OS !== 'android') return;
    const back = BackHandler.addEventListener('hardwareBackPress', () => {
      setClosing(true);
      return true;
    });
    return () => back.remove();
  }, []);

  return (
    <Animated.View style={[styles.videoCard, {
      height: rowProgress.interpolate({inputRange: [0, 1], outputRange: [rowHeight, playerHeight + videoFooterHeight]}),
    }]} onAccessibilityEscape={dismiss}>
      <Animated.View style={[styles.player, {
        height: playerHeight,
        opacity: progress.interpolate({inputRange: [0, 0.16, 1], outputRange: [0, 1, 1]}),
        transform: [
          {translateX: from(startX + videoWidth / 2 - width / 2)},
          {translateY: from((thumbHeight - playerHeight) / 2)},
          {scaleX: from(videoWidth / playerWidth, 1)},
          {scaleY: from(thumbHeight / playerHeight, 1)},
        ],
      }]}>
        {status === 'failed' && <Text accessibilityRole="alert" style={styles.failure}>यह वीडियो यहाँ नहीं चल पा रहा। YouTube पर देखें</Text>}
        {(status === 'loading' || status === 'ready') && (Platform.OS === 'web' ? React.createElement('iframe', {
          src: uri, title: video.title, allow: 'autoplay; encrypted-media; picture-in-picture; fullscreen',
          style: {height: '100%', width: '100%', border: 0},
          onLoad: () => setStatus('ready'), onError: () => setStatus('failed'),
        }) : (
          <WebView source={{uri, headers: {Referer: 'https://com.nannyapp/'}}}
            allowsFullscreenVideo allowsInlineMediaPlayback mediaPlaybackRequiresUserAction={false}
            onLoad={() => setStatus('ready')} onError={() => setStatus('failed')} onHttpError={() => setStatus('failed')} />
        ))}
        <Animated.View pointerEvents="none" style={[styles.loading, {opacity: posterOpacity}]}>
          <Image source={{uri: poster(video)}} fadeDuration={0} accessible={false} style={StyleSheet.absoluteFill} />
          {!closing && status === 'loading' && <ActivityIndicator color="#FFFFFF" size="large" />}
        </Animated.View>
      </Animated.View>
      <Animated.View style={[styles.videoFooter, {
        opacity: progress.interpolate({inputRange: [0, 0.55, 1], outputRange: [0, 0, 1]}),
        transform: [{translateY: from(thumbHeight - playerHeight)}],
      }]}>
        <TouchableOpacity accessibilityRole="link" style={s.flex}
          onPress={() => openLink(`https://www.youtube.com/watch?v=${video.id}`)}>
          <Text numberOfLines={2} style={[Typography.notoHeading5, {color: colors.text}]}>{video.title}</Text>
          <View style={styles.watchLink}>
            <Ionicons name="logo-youtube" size={16} color="#E62117" />
            <Text style={[Typography.notoSubheading5, {color: colors.textBlue}]}>YouTube पर खोलें</Text>
            <Glyph name="next" size={12} color={colors.iconBlue} />
          </View>
        </TouchableOpacity>
        <TouchableOpacity accessibilityRole="button" accessibilityLabel="वीडियो बंद करें" onPress={dismiss}
          style={[styles.close, {backgroundColor: colors.inputBackground}]}>
          <Glyph name="close" size={20} color={colors.text} />
        </TouchableOpacity>
      </Animated.View>
    </Animated.View>
  );
}

function Videos() {
  const {colors} = useTheme();
  const navigation = useNavigation();
  const reduceMotion = useReducedMotion();
  const scrollX = useRef(0);
  const progress = useRef(new Animated.Value(0)).current;
  const [size, setSize] = useState({width: 0, height: 0});
  const [playing, setPlaying] = useState<{video: Video; startX: number} | null>(null);
  const close = React.useCallback(() => {
    progress.setValue(0);
    setPlaying(null);
  }, [progress]);
  useEffect(() => navigation.addListener('blur', close), [navigation, close]);

  return (
    <>
      <View style={[styles.rail, styles.videoRow]}>
        <Animated.ScrollView horizontal showsHorizontalScrollIndicator={false} snapToInterval={videoWidth + gap}
          decelerationRate="fast" contentContainerStyle={styles.items}
          onLayout={({nativeEvent: {layout}}) => setSize({width: layout.width, height: layout.height})}
          onScroll={event => { scrollX.current = event.nativeEvent.contentOffset.x; }} scrollEventThrottle={16}
          style={playing && [styles.parkedRail, {opacity: progress.interpolate({inputRange: [0, 0.6, 1], outputRange: [1, 0, 0]})}]}
          pointerEvents={playing ? 'none' : 'auto'}
          accessibilityElementsHidden={!!playing} importantForAccessibility={playing ? 'no-hide-descendants' : 'auto'}>
          {page.videos.map((video, index) => (
            <TouchableOpacity key={video.id} accessibilityRole="button" accessibilityLabel={video.title}
              disabled={!size.width || !size.height || !!playing}
              onPress={() => setPlaying({video, startX: Spacing.lg + index * (videoWidth + gap) - scrollX.current})}
              style={styles.video}>
              <View style={[styles.thumbnail, {backgroundColor: colors.inputBackground}]}>
                <Image source={{uri: poster(video)}} accessible={false} style={StyleSheet.absoluteFill} />
                <View style={styles.play}><Ionicons name="play" size={scaleFont(18)} color="#E62117" /></View>
              </View>
              <Text numberOfLines={2} style={[Typography.notoHeading6, {color: colors.text}]}>{video.title}</Text>
            </TouchableOpacity>
          ))}
        </Animated.ScrollView>
        {playing && <InlineVideo video={playing.video} startX={playing.startX} width={size.width}
          rowHeight={size.height} close={close} reduceMotion={reduceMotion} progress={progress} />}
      </View>
      <YouTubeLink />
    </>
  );
}

export function AboutScreen() {
  const {colors, isDark} = useTheme();
  const {ink, line} = usePanelColors();
  const muted = useMuted();
  return (
    <InfoScreen title="Momkidcare के बारे में">
      <Banner about title="स्वस्थ मातृत्व में आपका साथी" text="माँ और बच्चे की देखभाल से जुड़ा प्लेटफ़ॉर्म।" image={hero} />
      <Text style={[styles.body, styles.intro, {color: ink}]}>दिल्ली NCR में हम देखभाल का काम करने वाली महिलाओं को परिवारों से जोड़ते हैं।</Text>
      <View style={styles.stats}>
        {page.stats.map(({value, label}, index) => (
          <View key={label} style={[styles.stat, index > 0 && {borderLeftWidth: 1, borderColor: line}]}>
            <Text style={[styles.number, {color: colors.textBlue}]}>{value}</Text>
            <Text style={[s.small, styles.center, {color: muted}]}>{label}</Text>
          </View>
        ))}
      </View>
      <Heading>जुड़ने पर आपको क्या मिलेगा</Heading>
      <Tiles items={perks} />
      <Heading>हमारी नैनियां क्या कहती हैं</Heading>
      <Stories />
      <Heading>प्रशिक्षित नैनियों के वीडियो और कार्य अनुभव</Heading>
      <Videos />
      <Heading>हम इनसे जुड़े हैं</Heading>
      <View style={styles.trust}>
        {page.trust.map(({img, sub}, index) => (
          <View key={img} style={styles.partner}>
            <Image source={affiliations[index]} accessibilityLabel={index ? 'DWSSC' : 'Startup India'}
              resizeMode="contain" style={[styles.partnerLogo, isDark && styles.light]} />
            <Text style={[styles.caption, {color: muted}]}>{sub}</Text>
          </View>
        ))}
      </View>
      <Help />
      <View style={styles.social}>
        {SOCIAL.map(({name, href}) => (
          <Text accessibilityRole="link" key={name} onPress={() => openLink(href)}
            style={[styles.link, {color: colors.textBlue}]}>{name}</Text>
        ))}
      </View>
      <View style={styles.footer}>
        <MKCLogo width={62} height={26} />
        <Text style={[styles.caption, {color: muted}]}>© {new Date().getFullYear()} Insurgics Health Solution Pvt. Ltd.</Text>
      </View>
    </InfoScreen>
  );
}

const styles = StyleSheet.create({
  body: {...Typography.body, lineHeight: scaleLineHeight(23)},
  intro: {marginTop: Layout.contentGap},
  stats: {flexDirection: 'row', marginTop: Layout.contentGap},
  stat: {flex: 1, paddingHorizontal: Spacing.sm, alignItems: 'center', gap: Spacing.xs},
  number: {...Typography.golosHeading2, fontSize: FontSizes.h2x},
  center: {textAlign: 'center'},
  rail: {marginHorizontal: -Spacing.lg},
  items: {gap, paddingHorizontal: Spacing.lg},
  story: {width: storyWidth, padding: scaleFont(18), borderRadius: scaleFont(18), gap: scaleFont(14)},
  person: {flexDirection: 'row', alignItems: 'center', gap},
  face: {width: scaleFont(58), height: scaleFont(58), borderRadius: BorderRadius.pill, borderWidth: 2, borderColor: '#FFFFFF'},
  quote: {position: 'absolute', right: -4, bottom: -2, width: scaleFont(22), height: scaleFont(22), borderRadius: 20,
    textAlign: 'center', color: '#FFFFFF', fontSize: FontSizes.h3, lineHeight: scaleLineHeight(26), fontWeight: '700', borderWidth: 2, borderColor: '#FFFFFF'},
  dots: {flexDirection: 'row', justifyContent: 'center', gap: 6, marginTop: gap},
  dot: {height: 6, borderRadius: 4},
  video: {width: videoWidth, gap: 6},
  thumbnail: {aspectRatio: 16 / 9, alignItems: 'center', justifyContent: 'center', borderRadius: BorderRadius.lg, overflow: 'hidden'},
  play: {width: scaleFont(40), height: scaleFont(40), borderRadius: BorderRadius.pill, alignItems: 'center', justifyContent: 'center', backgroundColor: '#FFFFFFEB'},
  channel: {flexDirection: 'row', alignItems: 'center', gap: Spacing.sm, minHeight: 44},
  link: {...Typography.notoSubheading5, fontSize: FontSizes.sm2},
  videoRow: {overflow: 'hidden'},
  parkedRail: {position: 'absolute', top: 0, left: 0, right: 0},
  videoCard: {marginHorizontal: Spacing.sm},
  close: {width: 44, height: 44, alignItems: 'center', justifyContent: 'center', borderRadius: 22},
  player: {width: '100%', flexShrink: 0, borderRadius: BorderRadius.lg, overflow: 'hidden', backgroundColor: '#000000', justifyContent: 'center'},
  loading: {...StyleSheet.absoluteFillObject, backgroundColor: '#0F182B', alignItems: 'center', justifyContent: 'center'},
  videoFooter: {flexDirection: 'row', alignItems: 'center', minHeight: videoFooterHeight, gap: Layout.itemGap, paddingHorizontal: Spacing.lg - Spacing.sm},
  watchLink: {flexDirection: 'row', alignItems: 'center', gap: Spacing.xs, marginTop: Spacing.xs},
  failure: {...Typography.body, textAlign: 'center', color: '#FFFFFF', padding: Spacing.md},
  trust: {flexDirection: 'row', gap: Layout.itemGap},
  partner: {flex: 1, alignItems: 'center', gap: Spacing.sm},
  partnerLogo: {width: '100%', height: scaleFont(40), borderRadius: BorderRadius.sm},
  light: {backgroundColor: '#FFFFFF'},
  caption: {...Typography.caption, fontSize: FontSizes.xs2, lineHeight: scaleLineHeight(15), textAlign: 'center'},
  social: {flexDirection: 'row', justifyContent: 'center', gap: Spacing.lg, marginTop: Layout.sectionGap, flexWrap: 'wrap'},
  footer: {alignItems: 'center', marginTop: Layout.sectionGap, gap: Spacing.sm},
});
