import React, {useState} from 'react';
import {Image, Modal, Platform, Pressable, ScrollView, StyleSheet, Text, TouchableOpacity, View} from 'react-native';
import {useSafeAreaInsets} from 'react-native-safe-area-context';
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
import {InfoScreen, useMuted} from './blocks';
import {Banner, Heading, Help, openLink, s, Tiles, usePanelColors} from './InfoPanels';

const icons = [Wallet, Bank, HealthCard, Gift];
const perks = page.perks.map((item, index) => ({...item, Icon: icons[index]}));
const portraits = [rajni, meena, geeta, aarti];
const affiliations = [startup, dwssc];
const storyWidth = scaleFont(272);
const videoWidth = scaleFont(196);
const gap = Layout.itemGap;
type Video = typeof page.videos[number];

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

function YouTubeLink({video}: {video?: Video}) {
  const {colors} = useTheme();
  return (
    <TouchableOpacity accessibilityRole="link" style={styles.channel}
      onPress={() => openLink(video ? `https://www.youtube.com/watch?v=${video.id}` : CHANNEL)}>
      <Ionicons name="logo-youtube" size={scaleFont(20)} color="#E62117" />
      <Text style={[styles.link, s.flex, {color: colors.textBlue}]}>
        {video ? 'यह वीडियो YouTube पर खोलें' : 'YouTube पर और वीडियो'}
      </Text>
      <Glyph name="next" size={14} color={colors.iconBlue} />
    </TouchableOpacity>
  );
}

function VideoSheet({video, close}: {video: Video; close: () => void}) {
  const {colors} = useTheme();
  const {bottom, top} = useSafeAreaInsets();
  const [failed, setFailed] = useState(false);
  const uri = `https://www.youtube-nocookie.com/embed/${video.id}?autoplay=1&rel=0&playsinline=1&modestbranding=1`;
  return (
    <Modal transparent visible statusBarTranslucent navigationBarTranslucent animationType="fade" onRequestClose={close}>
      <View style={[styles.overlay, {paddingTop: top}]}>
        <Pressable accessibilityLabel="बंद करें" onPress={close} style={StyleSheet.absoluteFill} />
        <ScrollView style={[styles.sheet, {backgroundColor: colors.background}]}
          contentContainerStyle={{padding: Spacing.lg, paddingBottom: bottom + Spacing.md}}>
          <View style={[styles.handle, {backgroundColor: colors.border}]} />
          <View style={styles.person}>
            <Text style={[s.flex, styles.link, {color: colors.textBlue}]}>Momkidcare Academy</Text>
            <TouchableOpacity accessibilityRole="button" accessibilityLabel="बंद करें" onPress={close} style={styles.close}>
              <Glyph name="close" size={20} color={colors.text} />
            </TouchableOpacity>
          </View>
          <Text style={[Typography.notoHeading4, {color: colors.text}]}>{video.title}</Text>
          <View style={styles.player}>
            {failed ? <Text accessibilityRole="alert" style={styles.failure}>यह वीडियो यहाँ नहीं चल पा रहा। YouTube पर देखें</Text>
              : Platform.OS === 'web' ? React.createElement('iframe', {
                src: uri, title: video.title, allow: 'autoplay; encrypted-media; picture-in-picture; fullscreen',
                style: {height: '100%', width: '100%', border: 0},
              }) : (
                <WebView source={{uri, headers: {Referer: 'https://com.nannyapp/'}}}
                  allowsFullscreenVideo allowsInlineMediaPlayback mediaPlaybackRequiresUserAction={false}
                  onError={() => setFailed(true)} onHttpError={() => setFailed(true)} />
              )}
          </View>
          <YouTubeLink video={video} />
        </ScrollView>
      </View>
    </Modal>
  );
}

function Videos() {
  const {colors} = useTheme();
  const [playing, setPlaying] = useState<Video | null>(null);
  return (
    <>
      <ScrollView horizontal showsHorizontalScrollIndicator={false} snapToInterval={videoWidth + gap}
        decelerationRate="fast" style={styles.rail} contentContainerStyle={styles.items}>
        {page.videos.map(video => (
          <TouchableOpacity key={video.id} accessibilityRole="button" accessibilityLabel={video.title}
            onPress={() => setPlaying(video)} style={styles.video}>
            <View style={[styles.thumbnail, {backgroundColor: colors.inputBackground}]}>
              <Image source={{uri: `https://img.youtube.com/vi/${video.id}/hqdefault.jpg`}}
                accessible={false} style={StyleSheet.absoluteFill} />
              <View style={styles.play}><Ionicons name="play" size={scaleFont(18)} color="#E62117" /></View>
            </View>
            <Text numberOfLines={2} style={[Typography.notoHeading6, {color: colors.text}]}>{video.title}</Text>
          </TouchableOpacity>
        ))}
      </ScrollView>
      <YouTubeLink />
      {playing && <VideoSheet video={playing} close={() => setPlaying(null)} />}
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
  overlay: {flex: 1, backgroundColor: 'rgba(0,0,0,0.54)', justifyContent: 'flex-end'},
  sheet: {flexGrow: 0, borderTopLeftRadius: 24, borderTopRightRadius: 24},
  handle: {width: 44, height: 5, borderRadius: 3, alignSelf: 'center'},
  close: {width: 44, height: 44, alignItems: 'center', justifyContent: 'center'},
  player: {aspectRatio: 16 / 9, marginTop: gap, borderRadius: BorderRadius.container, overflow: 'hidden', backgroundColor: '#000000', justifyContent: 'center'},
  failure: {...Typography.body, textAlign: 'center', color: '#FFFFFF', padding: Spacing.md},
  trust: {flexDirection: 'row', gap: Layout.itemGap},
  partner: {flex: 1, alignItems: 'center', gap: Spacing.sm},
  partnerLogo: {width: '100%', height: scaleFont(40), borderRadius: BorderRadius.sm},
  light: {backgroundColor: '#FFFFFF'},
  caption: {...Typography.caption, fontSize: FontSizes.xs2, lineHeight: scaleLineHeight(15), textAlign: 'center'},
  social: {flexDirection: 'row', justifyContent: 'center', gap: Spacing.lg, marginTop: Layout.sectionGap, flexWrap: 'wrap'},
  footer: {alignItems: 'center', marginTop: Layout.sectionGap, gap: Spacing.sm},
});
