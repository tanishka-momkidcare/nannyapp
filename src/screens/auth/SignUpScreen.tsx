import React, {useCallback, useEffect, useLayoutEffect, useRef, useState} from 'react';
import {
  Animated, BackHandler, Easing, Keyboard, Modal, Platform, Pressable, ScrollView, StyleSheet, Text, TextInput, TouchableOpacity,
  useWindowDimensions, View, type ViewStyle,
} from 'react-native';
import {KeyboardAwareScrollView} from 'react-native-keyboard-aware-scroll-view';
import {LoginScreenBottomIcon} from '../../assets/images/LoginScreenBottomIcon';
import {LoginScreenMomWithBaby} from '../../assets/images/LoginScreenMomWithBaby';
import {MKCLogo} from '../../assets/images/MKCLogo';
import {MKCLogoIconBlue} from '../../assets/images/MKCLogoIconBlue';
import LogoWhite from '../../assets/mkcLogoWhite.svg';
import {BottomRightDecoration} from '../../components/BottomRightDecoration';
import {Button} from '../../components/Button';
import {Collapse} from '../../components/Collapse';
import {Glyph} from '../../components/Glyph';
import {Enter} from '../../components/Motion';
import {RadioOption} from '../../components/RadioOption';
import {ScreenHeader} from '../../components/ScreenHeader';
import {ScreenWrapper} from '../../components/ScreenWrapper';
import {BorderRadius, FontSizes, Layout, Spacing, Typography} from '../../constants';
import {useAuth, useTheme} from '../../context';
import {useReducedMotion} from '../../hooks/useReducedMotion';
import {religions, type OnboardingAnswers, type SignupProgress, type SignupUpdate} from '../../services/onboardingApi';
import {signupError} from '../../services/signupError';
import {ApiError} from '../../services/apiRequest';
import {useRetryDelay} from '../../hooks/useRetryDelay';
import {EditLocationScreen} from '../profile/EditLocationScreen';

const religionLabels: Record<OnboardingAnswers['religion'], string> = {
  Hindu: 'हिंदू', Muslim: 'मुस्लिम', Sikhism: 'सिख', Christian: 'ईसाई',
  Buddhism: 'बौद्ध', Jainism: 'जैन', Shinto: 'शिंतो', Judaism: 'यहूदी',
};
function religionLabel(value: OnboardingAnswers['religion']) {
  return `${religionLabels[value]} (${value})`;
}
const menuRowHeight = 44;
const menuMaxHeight = menuRowHeight * 5.5;
const checkboxSize = 20;
const durations = [
  ['Under 1 year', '1 साल से कम'], ['1-3 years', '1–3 साल'],
  ['3-5 years', '3–5 साल'], ['Over 5 years', '5 साल से ज़्यादा'],
] as const;
const jobs = [
  ['Nanny', 'नैनी (Nanny)'], ['Babysitter', 'बेबीसिटर (Babysitter)'],
  ['Japa Maid', 'जापा मेड (Japa Maid)'], ['Baby Maid', 'बेबी मेड (Baby Maid)'],
] as const;
const hours = [
  ['6 hours', '6 घंटे'], ['10-12 hours', '10–12 घंटे'], ['24 hours', '24 घंटे'],
] as const;
const multiple = 'एक से ज़्यादा विकल्प चुन सकते हैं';
const questions = {
  personal: ['अपनी जानकारी भरें', ''],
  experience: ['काम का अनुभव', 'क्या आपने इससे पहले कोई काम किया है?'],
  previous: ['आपका अनुभव', `आपने पहले किस तरह का काम किया है?\n${multiple}`],
  jobs: ['आप कौन सा काम करना चाहते हैं?', multiple],
  hours: ['काम की जानकारी', `आप कितने घंटे काम कर सकते हैं?\n${multiple}`],
  residence: ['आपका शहर', 'क्या आप दिल्ली में रहते हैं?'],
  workplace: ['काम की जगह', 'आप कहाँ काम करना चाहते हैं?'],
};
type Step = SignupProgress['nextStep'];
const previousStep: Partial<Record<Step, Step>> = {
  experience: 'personal', previous: 'experience', jobs: 'previous',
  hours: 'jobs', residence: 'hours', workplace: 'residence',
};

function toggle<T>(values: T[], value: T) {
  return values.includes(value) ? values.filter(item => item !== value) : [...values, value];
}

function CheckboxOption({label, hint, checked, onPress, children}: {
  label: string; hint?: string; checked: boolean; onPress: () => void;
  children?: React.ReactNode;
}) {
  const {colors} = useTheme();
  return (
    <View>
      <TouchableOpacity accessibilityRole="checkbox" accessibilityState={{checked}} accessibilityLabel={label}
        style={s.checkboxOption} activeOpacity={0.75} onPress={onPress}>
        <View style={s.checkboxRow}>
          <View style={[s.mark, {
            borderColor: checked ? colors.primary : colors.checkboxBorder,
            backgroundColor: checked ? colors.primary : colors.card,
          }]}>
            {checked && <Glyph name="check" size={16} color={colors.textInverse} />}
          </View>
          <Text style={[s.flex, Typography.notoSubheading3, {color: colors.text}]}>{label}</Text>
        </View>
        {hint && <Text style={[s.checkboxHint, Typography.body, {color: colors.textSecondary}]}>{hint}</Text>}
      </TouchableOpacity>
      {children}
    </View>
  );
}

export function SignUpScreen() {
  const {signupProgress} = useAuth();
  return signupProgress ? <Questionnaire progress={signupProgress} /> : null;
}

function Questionnaire({progress}: {progress: SignupProgress}) {
  const {completeSignup, saveStep, restoreSignup} = useAuth();
  const {waiting, delayRetry} = useRetryDelay();
  const {colors, isDark} = useTheme();
  const reduceMotion = useReducedMotion();
  const {width, height} = useWindowDimensions();
  const compact = height < 640;
  const hero = Math.min(width * 0.7, height * (compact ? 0.24 : 0.3), 280);
  const contentStyle = [s.content, !compact && s.tallContent];
  const scroll = useRef<ScrollView>(null);
  const [{step, direction}, setPage] = useState<{step: Step; direction: 'forward' | 'back'}>({
    step: progress.nextStep, direction: 'forward',
  });
  useLayoutEffect(() => {
    scroll.current?.scrollTo({y: 0, animated: false});
  }, [step]);
  const [draft, setDraft] = useState<Partial<OnboardingAnswers>>(progress.answers);
  const [choosingLocation, setChoosingLocation] = useState(false);
  const [location, setLocation] = useState<OnboardingAnswers['location']>();
  const {fullName: name = '', religion, gender, hasWorkExperience: experienced,
    previousWork = [], childcareExperience: duration, preferredJobs = [], workingHours = [],
    livesInDelhi, preferredWorkArea: area} = draft;
  const [age, setAge] = useState(progress.answers.age?.toString() ?? '');
  const [menuState, setMenuState] = useState<'closed' | 'open' | 'closing'>('closed');
  const open = menuState !== 'closed';
  const [menuMotion] = useState(() => new Animated.Value(0));
  const religionField = useRef<View>(null);
  const [menuPosition, setMenuPosition] = useState<ViewStyle | null>(null);
  const menuReady = menuPosition !== null;
  const closeMenu = useCallback(() => {
    setMenuState(reduceMotion || !menuReady ? 'closed' : 'closing');
  }, [menuReady, reduceMotion]);

  useEffect(() => {
    if (menuState === 'closed' || !menuReady) {
      menuMotion.setValue(0);
      return;
    }
    const closing = menuState === 'closing';
    if (reduceMotion) {
      menuMotion.setValue(closing ? 0 : 1);
      if (closing) setMenuState('closed');
      return;
    }
    const animation = Animated.timing(menuMotion, {
      toValue: closing ? 0 : 1,
      duration: closing ? 120 : 180,
      easing: closing ? Easing.in(Easing.cubic) : Easing.out(Easing.cubic),
      useNativeDriver: true,
    });
    animation.start(({finished}) => {
      if (finished && closing) setMenuState('closed');
    });
    return () => animation.stop();
  }, [menuMotion, menuReady, menuState, reduceMotion]);

  const positionMenu = useCallback(() => {
    religionField.current?.measureInWindow((left, top, fieldWidth, fieldHeight) => {
      const below = top + fieldHeight + Spacing.xs;
      const spaceBelow = height - below - Spacing.sm;
      const spaceAbove = top - Spacing.xs - Spacing.sm;
      const showAbove = spaceBelow < menuMaxHeight && spaceAbove > spaceBelow;
      setMenuPosition({
        left, width: fieldWidth,
        maxHeight: Math.min(menuMaxHeight, showAbove ? spaceAbove : spaceBelow),
        ...(showAbove ? {bottom: height - top + Spacing.xs} : {top: below}),
      });
    });
  }, [height]);

  useEffect(() => {
    if (!open) return;
    positionMenu();
    const sub = Keyboard.addListener('keyboardDidHide', positionMenu);
    return () => sub.remove();
  }, [open, positionMenu, width]);
  const [error, setError] = useState('');
  const [saving, setSaving] = useState(false);
  const submitting = useRef(false);
  function edit(fields: Partial<OnboardingAnswers>) {
    setDraft(current => ({...current, ...fields}));
    setError('');
  }

  const previous = step === 'jobs' && !experienced ? 'experience' : previousStep[step];
  const childcare = previousWork.includes('Childcare');
  const validAge = /^\d{2,3}$/.test(age) && Number(age) >= 18;
  const [title, question] = questions[step];
  const inputStyle = [s.input, {backgroundColor: colors.inputBackground, color: colors.inputText}];
  const labelStyle = [Typography.notoSubheading4, {color: colors.text}];

  const goBack = useCallback(() => {
    if (submitting.current) return true;
    if (open) closeMenu();
    else if (previous) {
      setError('');
      setPage({step: previous, direction: 'back'});
    } else return false;
    return true;
  }, [closeMenu, open, previous]);

  useEffect(() => {
    if (Platform.OS !== 'android') return;
    const sub = BackHandler.addEventListener('hardwareBackPress', goBack);
    return () => sub.remove();
  }, [goBack]);

  function currentSubmission(): SignupUpdate | OnboardingAnswers | null {
    switch (step) {
      case 'personal':
        if (!name.trim() || !validAge || !religion || !gender || open) return null;
        return {step, answers: {fullName: name.trim(), age: Number(age), religion, gender}};
      case 'experience':
        return experienced === undefined ? null : {step, answers: {hasWorkExperience: experienced}};
      case 'previous':
        if (!previousWork.length || (childcare && !duration)) return null;
        return {step, answers: {previousWork, ...(childcare && {childcareExperience: duration})}};
      case 'jobs': return preferredJobs.length ? {step, answers: {preferredJobs}} : null;
      case 'hours': return workingHours.length ? {step, answers: {workingHours}} : null;
      case 'residence':
        return livesInDelhi === undefined ? null : {step, answers: {livesInDelhi}};
      case 'workplace':
        if (!religion || !gender || experienced === undefined || livesInDelhi === undefined || !area || !location) return null;
        return {
          fullName: name.trim(), age: Number(age), religion, gender, hasWorkExperience: experienced,
          previousWork, ...(childcare && {childcareExperience: duration}),
          preferredJobs, workingHours, livesInDelhi, preferredWorkArea: area, location,
        };
    }
  }
  const submission = currentSubmission();

  function showProgress(saved: SignupProgress) {
    setDraft(saved.answers);
    setAge(saved.answers.age?.toString() ?? '');
    setPage({step: saved.nextStep, direction: 'forward'});
  }

  async function next() {
    if (!submission || submitting.current || waiting) return;
    Keyboard.dismiss();
    submitting.current = true;
    setSaving(true);
    setError('');
    try {
      if ('step' in submission) {
        const saved = await saveStep(submission);
        if (saved) showProgress(saved);
      } else {
        await completeSignup(submission);
      }
    } catch (err) {
      delayRetry(err);
      setError(signupError(err, 'जानकारी सेव नहीं हुई। फिर कोशिश करें।'));
      if (err instanceof ApiError && err.status === 409) {
        setLocation(undefined);
        const latest = await restoreSignup();
        if (latest) showProgress(latest);
      }
    } finally {
      submitting.current = false;
      setSaving(false);
    }
  }

  function content() {
    switch (step) {
      case 'personal':
        return (
          <>
            <Text style={labelStyle}>पूरा नाम</Text>
            <TextInput accessibilityLabel="पूरा नाम" placeholder="जैसे : लक्ष्मी शर्मा"
              placeholderTextColor={colors.textSecondary} style={inputStyle}
              autoCapitalize="words" autoComplete="name" value={name} editable={!saving} onChangeText={fullName => edit({fullName})} />
            <Text style={[labelStyle, s.nextLabel]}>उम्र (साल में)</Text>
            <TextInput accessibilityLabel="उम्र" placeholder="जैसे : 35" keyboardType="number-pad"
              placeholderTextColor={colors.textSecondary} style={inputStyle} value={age}
              editable={!saving} onChangeText={setAge} />
            {!!age && !validAge && <Text style={[Typography.body, {color: colors.danger}]}>
              उम्र पूरे सालों में लिखें। कम से कम 18 साल ज़रूरी हैं।
            </Text>}
            <Text style={[labelStyle, s.nextLabel]}>धर्म</Text>
            <View ref={religionField} collapsable={false} style={s.field}>
              <TouchableOpacity accessibilityRole="button" accessibilityLabel="धर्म चुनें"
                accessibilityState={{expanded: open}} style={[s.row, {backgroundColor: colors.inputBackground}]}
                onPress={() => { Keyboard.dismiss(); setMenuPosition(null); setMenuState('open'); }}>
                <Text style={[s.flex, s.value, {color: religion ? colors.inputText : colors.textSecondary}]}>
                  {religion ? religionLabel(religion) : 'धर्म चुनें'}
                </Text>
                <Animated.View style={{transform: [{rotate: menuMotion.interpolate({
                  inputRange: [0, 1], outputRange: ['0deg', '180deg'],
                })}]}}>
                  <Glyph name="chevron" size={20} color={colors.iconBlue} />
                </Animated.View>
              </TouchableOpacity>
            </View>
            <Text style={[labelStyle, s.nextLabel]}>जेंडर चुनें</Text>
            <View style={[s.radioGrid, s.inlineRadios]} accessibilityRole="radiogroup" accessibilityLabel="जेंडर चुनें">
              <RadioOption inline label="महिला" checked={gender === 'Female'} onPress={() => edit({gender: 'Female'})} />
              <RadioOption inline label="पुरुष" checked={gender === 'Male'} onPress={() => edit({gender: 'Male'})} />
            </View>
          </>
        );
      case 'experience':
        return (
          <>
            <RadioOption label="हाँ, मैंने पहले काम किया है" checked={experienced === true} onPress={() => edit({hasWorkExperience: true})} />
            <RadioOption label="नहीं, मैं फ्रेशर हूँ" checked={experienced === false}
              onPress={() => edit({hasWorkExperience: false, previousWork: [], childcareExperience: undefined})} />
          </>
        );
      case 'previous':
        return (
          <>
            <CheckboxOption label="बच्चों से जुड़ा काम" hint="जैसे नैनी, जापा या बेबीसिटर" checked={childcare}
              onPress={() => edit({previousWork: toggle(previousWork, 'Childcare'), childcareExperience: undefined})}>
              <Collapse open={childcare} reduceMotion={reduceMotion}>
                <View style={s.duration} pointerEvents={childcare ? 'auto' : 'none'}>
                  <Text style={labelStyle}>कितने साल का अनुभव है?</Text>
                  <View style={s.radioGrid} accessibilityRole="radiogroup" accessibilityLabel="कितने साल का अनुभव है?">
                    {durations.map(([value, label]) => (
                      <RadioOption key={value} label={label} checked={duration === value}
                        onPress={() => edit({childcareExperience: value})} />
                    ))}
                  </View>
                </View>
              </Collapse>
            </CheckboxOption>
            <CheckboxOption label="कोई और काम" hint="बच्चों से अलग काम" checked={previousWork.includes('Other')}
              onPress={() => edit({previousWork: toggle(previousWork, 'Other')})} />
          </>
        );
      case 'jobs':
        return jobs.map(([value, label]) => (
          <CheckboxOption key={value} label={label} checked={preferredJobs.includes(value)}
            onPress={() => edit({preferredJobs: toggle(preferredJobs, value)})} />
        ));
      case 'hours':
        return hours.map(([value, label]) => (
          <CheckboxOption key={value} label={label} checked={workingHours.includes(value)}
            onPress={() => edit({workingHours: toggle(workingHours, value)})} />
        ));
      case 'residence':
        return (
          <View style={[s.radioGrid, s.inlineRadios]} accessibilityRole="radiogroup" accessibilityLabel={question}>
            {[true, false].map(value => (
              <RadioOption inline key={String(value)} label={value ? 'हाँ' : 'नहीं'} checked={livesInDelhi === value}
                onPress={() => edit({livesInDelhi: value, preferredWorkArea: livesInDelhi === value ? area : undefined})} />
            ))}
          </View>
        );
      case 'workplace':
        return (
          <>
            <RadioOption label="दिल्ली एनसीआर" checked={area === 'Delhi NCR'} onPress={() => edit({preferredWorkArea: 'Delhi NCR'})} />
            {livesInDelhi
              ? <RadioOption label="भारत में कहीं भी" checked={area === 'Anywhere in India'}
                  onPress={() => edit({preferredWorkArea: 'Anywhere in India'})} />
              : <RadioOption label="मेरे अपने शहर में" checked={area === 'Own city'} onPress={() => edit({preferredWorkArea: 'Own city'})} />}
            <Text style={[labelStyle, s.nextLabel]}>आपकी वर्तमान लोकेशन (जॉब लोकेशन भी)</Text>
            <TouchableOpacity accessibilityRole="button" accessibilityLabel="अपनी लोकेशन चुनें"
              accessibilityValue={{text: location?.address}} disabled={saving}
              style={[s.row, s.location, {backgroundColor: colors.inputBackground}]}
              onPress={() => setChoosingLocation(true)}>
              <Glyph name="pin" size={20} color={colors.iconBlue} />
              <Text style={[s.flex, Typography.body, {color: location ? colors.inputText : colors.textSecondary}]}>
                {location ? location.address : 'एरिया खोजें या GPS से चुनें'}
              </Text>
              <Glyph name={location ? 'edit' : 'next'} size={18} color={colors.iconBlue} />
            </TouchableOpacity>
          </>
        );
    }
  }

  const page = (
    <>
      <View pointerEvents="none" style={s.decoration}><MKCLogoIconBlue width={130} height={130} /></View>
      <Enter reduceMotion={reduceMotion}>
        <View style={[s.hero, step === 'personal' && s.logo]}>
          {step === 'personal'
            ? (isDark ? <LogoWhite width={106} height={46} /> : <MKCLogo width={106} height={46} />)
            : <LoginScreenMomWithBaby width={hero} height={hero} />}
        </View>
      </Enter>
      <Enter key={step} direction={direction} reduceMotion={reduceMotion}>
        <Text accessibilityRole="header" style={[Typography.notoHeading2, {color: colors.text}]}>{title}</Text>
        {!!question && <Text style={[Typography.body, s.question, {color: colors.textSecondary}]}>{question}</Text>}
        <View pointerEvents={saving ? 'none' : 'auto'} style={[s.options, step === 'personal' && s.fields]}>{content()}</View>
        {!!error && <Text accessibilityRole="alert" style={[Typography.body, s.error, {color: colors.danger}]}>{error}</Text>}
        <Button label={step === 'workplace' ? 'सेव करें' : 'आगे बढ़ें'} arrow
          disabled={!submission || waiting} loading={saving} style={s.button} onPress={next} />
      </Enter>
    </>
  );

  return (
    <ScreenWrapper>
      <ScreenHeader title="प्रोफाइल पूरी करें" back={!!previous} onBack={goBack} />
      {step === 'personal' ? (
        <KeyboardAwareScrollView enableOnAndroid keyboardShouldPersistTaps="handled"
          onScroll={open ? positionMenu : undefined} contentContainerStyle={contentStyle}>
          {page}
        </KeyboardAwareScrollView>
      ) : (
        <ScrollView ref={scroll} contentContainerStyle={contentStyle}>
          {page}
        </ScrollView>
      )}
      <BottomRightDecoration icon={<LoginScreenBottomIcon width={280} height={280} />} />
      {choosingLocation && (
        <Modal visible animationType={reduceMotion ? 'none' : 'slide'} onRequestClose={() => setChoosingLocation(false)}>
          <EditLocationScreen onBack={() => setChoosingLocation(false)} onPick={selected => {
            setLocation(selected);
            setError('');
            setChoosingLocation(false);
          }} />
        </Modal>
      )}
      {open && (
        <Modal transparent visible onRequestClose={closeMenu}>
          <Pressable style={StyleSheet.absoluteFill} accessibilityLabel="बंद करें" accessibilityRole="button"
            onPress={closeMenu} />
          <Animated.View pointerEvents={menuState === 'closing' ? 'none' : 'auto'} style={[s.menu, menuPosition, {
            backgroundColor: colors.card, shadowColor: colors.shadow, opacity: menuMotion,
            transform: [{translateY: menuMotion.interpolate({
              inputRange: [0, 1], outputRange: [menuPosition?.bottom !== undefined ? 6 : -6, 0],
            })}],
          }]}>
            <ScrollView style={s.menuContent} keyboardShouldPersistTaps="handled">
              {religions.map(value => (
                <TouchableOpacity key={value} accessibilityRole="radio" accessibilityState={{checked: religion === value}}
                  accessibilityLabel={religionLabel(value)} style={[s.menuRow, religion === value && {backgroundColor: colors.selectedRow}]}
                  onPress={() => { edit({religion: value}); closeMenu(); }}>
                  <Text style={[s.value, {color: religion === value ? colors.textBlue : colors.text}]}>{religionLabel(value)}</Text>
                </TouchableOpacity>
              ))}
            </ScrollView>
          </Animated.View>
        </Modal>
      )}
    </ScreenWrapper>
  );
}

const s = StyleSheet.create({
  flex: {flex: 1},
  content: {paddingHorizontal: Spacing.lg, paddingBottom: Spacing.lg},
  tallContent: {paddingTop: Spacing.xxl},
  decoration: {position: 'absolute', left: -72, top: -30},
  hero: {alignItems: 'center', marginTop: Spacing.sm, marginBottom: Layout.itemGap},
  logo: {marginBottom: Layout.sectionGap},
  question: {marginTop: Spacing.xs},
  options: {marginTop: Layout.itemGap, gap: Spacing.xs},
  fields: {marginTop: Layout.contentGap, gap: Spacing.sm},
  nextLabel: {marginTop: Spacing.sm},
  inlineRadios: {columnGap: Spacing.lg},
  location: {borderRadius: BorderRadius.container},
  error: {marginTop: Layout.itemGap},
  button: {marginTop: Spacing.hp},
  field: {borderRadius: BorderRadius.container, overflow: 'hidden'},
  input: {
    fontSize: FontSizes.input, paddingHorizontal: Spacing.md, paddingVertical: 12,
    minHeight: 48, borderRadius: BorderRadius.container,
  },
  value: {fontSize: FontSizes.input},
  menu: {
    position: 'absolute', borderRadius: BorderRadius.container,
    elevation: 6, shadowOpacity: 0.14, shadowRadius: 8, shadowOffset: {width: 0, height: 3},
  },
  menuContent: {borderRadius: BorderRadius.container},
  menuRow: {minHeight: menuRowHeight, paddingHorizontal: Spacing.md, justifyContent: 'center'},
  radioGrid: {flexDirection: 'row', flexWrap: 'wrap'},
  row: {
    flexDirection: 'row', alignItems: 'center', gap: Spacing.sm, minHeight: 50,
    paddingVertical: Layout.itemGap, paddingHorizontal: Spacing.md,
  },
  checkboxOption: {minHeight: 44, justifyContent: 'center'},
  checkboxRow: {flexDirection: 'row', alignItems: 'center', gap: Spacing.sm},
  checkboxHint: {marginStart: checkboxSize + Spacing.sm},
  mark: {width: checkboxSize, height: checkboxSize, borderRadius: BorderRadius.xs, borderWidth: 1.5, alignItems: 'center', justifyContent: 'center'},
  duration: {paddingVertical: Spacing.sm, gap: Spacing.xs},
});
