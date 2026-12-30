/**
 * JobApplicationSheet
 *
 * Bottom sheet that slides up from the bottom when a job type card is tapped.
 * Renders local questions for the selected category or hours.
 * Supports: single-select, multi-select, text, number question types.
 * Shows a success screen on submit.
 */

import React, { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import {
  Animated,
  Dimensions,
  KeyboardAvoidingView,
  Modal,
  Platform,
  ScrollView,
  StyleSheet,
  Text,
  TextInput,
  TouchableOpacity,
  TouchableWithoutFeedback,
  View,
} from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import ReactNativeHapticFeedback from 'react-native-haptic-feedback';
import Svg, { Circle, Path } from 'react-native-svg';
import { useTheme } from '../context/ThemeContext';
import { Button } from './Button';

// ─── Decorative SVGs ──────────────────────────────────────────────────────────

function WavyCircle() {
  return (
    <Svg width={125} height={100} viewBox="0 0 124.613 99.561" fill="none">
      <Path
        d="M62.307,0c34.411,0,62.307,22.233,62.307,49.658s-3.3,49.9-37.71,49.9S0,77.084,0,49.658,27.9,0,62.307,0Z"
        fill="#98c4f7"
        opacity={0.25}
      />
    </Svg>
  );
}

function ParallelogramIcon() {
  return (
    <Svg width={120} height={93} viewBox="0 0 167.463 129.588" fill="none">
      <Path
        d="M-3.056,51.316l47.5-53.361L148.5,36.865l-20.178,65.953Z"
        transform="translate(3.365 27.801) rotate(-10)"
        fill="#b3d3f9"
        opacity={0.56}
      />
    </Svg>
  );
}
import { BorderRadius, FontSizes, Spacing, Typography, scaleLineHeight } from '../constants';
import {
  JOB_NAMES,
  MBM_LABELS,
  SHIFT_HOURS,
  START_TIMES,
  submitJobApplication,
} from '../services/jobApplicationApi';
import { getStaticForm, getStaticCategoryForm, isInDelhiNCR, MBM_FORM, shiftLocationLabels } from '../services/staticFormTemplates';
import type {
  ApplicantContact,
  FormQuestion,
  HoursType,
  JobCategory,
  JobApplicationPayload,
  SubmitApplicationResponse,
} from '../services/jobApplicationApi';

// ─── Props ────────────────────────────────────────────────────────────────────

export interface JobCategoryInfo {
  title: string;
  subtitle: string;
  categoryKey: JobCategory | 'mbm';
}

interface Props {
  visible: boolean;
  hoursType: HoursType;
  jobCategory?: JobCategoryInfo;
  applicant: ApplicantContact;
  vendorAddress?: string;
  onClose: () => void;
}

const { height: SH } = Dimensions.get('window');
const SHEET_MAX_HEIGHT = SH * 0.88;
const QUESTION_TEXT = '#535151';

function selectedLabel<T extends string>(labels: Record<string, T>, answer: string | string[] | undefined) {
  return Object.entries(labels).find(([id]) => id === answer)?.[1];
}

// ─── Small Icons ─────────────────────────────────────────────────────────────

function CloseIcon({ color }: { color: string }) {
  return (
    <Svg width={18} height={18} viewBox="0 0 24 24" fill="none">
      <Path
        d="M18 6L6 18M6 6l12 12"
        stroke={color}
        strokeWidth={2}
        strokeLinecap="round"
      />
    </Svg>
  );
}

function CheckIcon({ color }: { color: string }) {
  return (
    <Svg width={12} height={12} viewBox="0 0 16 16" fill="none">
      <Path
        d="M13.3 4.3L6 11.6L2.7 8.3"
        stroke={color}
        strokeWidth={2.5}
        strokeLinecap="round"
        strokeLinejoin="round"
      />
    </Svg>
  );
}

// ─── Question Field ───────────────────────────────────────────────────────────

interface QuestionFieldProps {
  question: FormQuestion;
  isMbm: boolean;
  value: string | string[] | undefined;
  onChange: (value: string | string[]) => void;
}

function QuestionField({ question, isMbm, value, onChange }: QuestionFieldProps) {
  const { colors, isDark } = useTheme();
  const optionColor = isDark ? colors.text : QUESTION_TEXT;
  const selected = value;
  const selectedArr = (value as string[]) || [];

  switch (question.type) {
    case 'single-select':
      return (
        <View
          style={s.radioGrid}
          accessibilityRole="radiogroup"
          accessibilityLabel={question.question.hi}>
          {question.options?.map(opt => {
            const isSelected = selected === opt.id;
            return (
              <TouchableOpacity
                key={opt.id}
                accessibilityRole="radio"
                accessibilityState={{ checked: isSelected }}
                style={s.radioRow}
                activeOpacity={0.75}
                onPress={() => onChange(opt.id)}>
                <View
                  style={[
                    s.radioCircle,
                    isDark && { borderColor: colors.textSecondary },
                    isSelected && { borderColor: colors.primary },
                    isMbm && isSelected && { backgroundColor: colors.primary },
                  ]}>
                  {isSelected && (isMbm
                    ? <CheckIcon color="#fff" />
                    : <View style={[s.radioDot, { backgroundColor: colors.primary }]} />)}
                </View>
                <Text style={[s.radioLabel, isDark && { color: colors.text }]}>
                  {opt.label}
                </Text>
              </TouchableOpacity>
            );
          })}
        </View>
      );

    case 'multi-select':
      return (
        <View style={s.optionsGrid}>
          {question.options?.map(opt => {
            const isSelected = selectedArr.includes(opt.id);
            return (
              <TouchableOpacity
                key={opt.id}
                style={[
                  s.optionCard,
                  isSelected
                    ? { backgroundColor: colors.primaryLight, borderColor: colors.primary, borderWidth: 1.5 }
                    : { backgroundColor: colors.iconCircleBackground, borderColor: 'transparent', borderWidth: 1.5 },
                ]}
                activeOpacity={0.75}
                onPress={() => {
                  if (isSelected) {
                    onChange(selectedArr.filter(v => v !== opt.id));
                  } else {
                    onChange([...selectedArr, opt.id]);
                  }
                }}>
                <View
                  style={[
                    s.optionCheckSquare,
                    {
                      borderColor: colors.primary,
                      backgroundColor: isSelected ? colors.primary : colors.background,
                    },
                  ]}>
                  {isSelected && <CheckIcon color="#fff" />}
                </View>
                <Text
                  style={[
                    s.optionLabel,
                    { color: isSelected ? colors.textBlue : optionColor },
                  ]}>
                  {opt.label}
                </Text>
              </TouchableOpacity>
            );
          })}
        </View>
      );

    case 'text':
      return (
        <TextInput
          style={[
            s.textInput,
            {
              color: colors.inputText,
              backgroundColor: colors.inputBackground,
              borderColor: colors.inputBorder,
            },
          ]}
          value={(value as string) || ''}
          onChangeText={onChange}
          placeholderTextColor={colors.inputPlaceholder}
          placeholder="यहाँ लिखें..."
        />
      );

    case 'number':
      return (
        <TextInput
          style={[
            s.textInput,
            {
              color: colors.inputText,
              backgroundColor: colors.inputBackground,
              borderColor: colors.inputBorder,
            },
          ]}
          value={(value as string) || ''}
          onChangeText={onChange}
          keyboardType="numeric"
          placeholderTextColor={colors.inputPlaceholder}
          placeholder="अंक दर्ज करें..."
        />
      );

    default:
      return null;
  }
}

// ─── Success Screen ───────────────────────────────────────────────────────────

function SuccessView({
  result,
  onClose,
  colors,
}: {
  result: SubmitApplicationResponse;
  onClose: () => void;
  colors: any;
}) {
  return (
    <View style={s.successContainer}>
      <View style={s.successIconWrap}>
        <Svg width={72} height={72} viewBox="0 0 80 80" fill="none">
          <Circle cx={40} cy={40} r={38} stroke={colors.success} strokeWidth={4} />
          <Path
            d="M25 40L35 50L55 30"
            stroke={colors.success}
            strokeWidth={4}
            strokeLinecap="round"
            strokeLinejoin="round"
          />
        </Svg>
      </View>
      <Text style={[s.successTitle, { color: colors.text }]}>आवेदन सफल!</Text>
      <Text style={[s.successMessage, { color: colors.textSecondary }]}>
        {result.message.hi}
      </Text>
      <Button label="डैशबोर्ड पर लौटें" style={s.submitBtn} onPress={onClose} />
    </View>
  );
}

// ─── Main Sheet ───────────────────────────────────────────────────────────────

export function JobApplicationSheet({ visible, hoursType, jobCategory, applicant, vendorAddress = '', onClose }: Props) {
  const { colors, isDark } = useTheme();
  const isNCR = isInDelhiNCR(vendorAddress);
  const insets = useSafeAreaInsets();
  const slideAnim = useRef(new Animated.Value(SH)).current;
  const backdropAnim = useRef(new Animated.Value(0)).current;

  const [submitError, setSubmitError] = useState<string | null>(null);
  const [answers, setAnswers] = useState<Record<string, string | string[]>>({});
  const inFlight = useRef(false);
  const [submitting, setSubmitting] = useState(false);
  const [submitResult, setSubmitResult] = useState<SubmitApplicationResponse | null>(null);
  const isMbm = jobCategory?.categoryKey === 'mbm';
  const formContent = useMemo(() => {
    if (jobCategory?.categoryKey === 'mbm') return MBM_FORM;
    return jobCategory ? getStaticCategoryForm(jobCategory.categoryKey, isNCR) : getStaticForm(hoursType, isNCR);
  }, [jobCategory, isNCR, hoursType]);
  const workingHourType = jobCategory ? answers.work_hours : hoursType;
  const workLocationType = isNCR && workingHourType === '10-hours' ? 'myCity' : answers.work_location;
  const questionStyle = [s.questionText, { color: isDark ? colors.text : QUESTION_TEXT }];
  const radioQuestionStyle = [s.radioQuestionText, { color: isDark ? colors.textSecondary : '#9FA5B1' }];

  // ── Animations ──────────────────────────────────────────────────────────────

  useEffect(() => {
    if (visible) {
      // Reset to off-screen so the slide-up animation always plays
      slideAnim.setValue(SH);
      backdropAnim.setValue(0);
      ReactNativeHapticFeedback.trigger('contextClick');
      setAnswers({});
      setSubmitResult(null);
      setSubmitError(null);
      Animated.parallel([
        Animated.spring(slideAnim, {
          toValue: 0,
          useNativeDriver: true,
          bounciness: 4,
        }),
        Animated.timing(backdropAnim, {
          toValue: 1,
          duration: 250,
          useNativeDriver: true,
        }),
      ]).start();
    } else {
      Animated.parallel([
        Animated.timing(slideAnim, {
          toValue: SH,
          duration: 280,
          useNativeDriver: true,
        }),
        Animated.timing(backdropAnim, {
          toValue: 0,
          duration: 250,
          useNativeDriver: true,
        }),
      ]).start();
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [visible]);

  // ── Answer helpers ──────────────────────────────────────────────────────────

  const handleAnswer = useCallback(
    (questionId: string, value: string | string[]) => {
      setAnswers(prev => {
        const next = { ...prev, [questionId]: value };
        // Clear location answer when hours change (options differ per scenario)
        if (questionId === 'work_hours') {
          delete next.work_location;
        }
        return next;
      });
    },
    [],
  );

  const shouldShow = useCallback(
    (q: FormQuestion): boolean => {
      if (!q.showWhen) return true;
      const dep = answers[q.showWhen.questionId];
      if (!dep) return false;
      const { hasValue } = q.showWhen;
      return Array.isArray(hasValue)
        ? hasValue.includes(dep as string)
        : dep === hasValue;
    },
    [answers],
  );

  // ── Submit ──────────────────────────────────────────────────────────────────

  async function handleSubmit() {
    if (inFlight.current || submitResult) return;
    const preferredWorkStartDate = selectedLabel(START_TIMES, answers.start_time);
    if (!preferredWorkStartDate) {
      return setSubmitError('कृपया काम शुरू करने का समय चुनें।');
    }
    const address = vendorAddress.trim();
    let payload: JobApplicationPayload;
    if (isMbm) {
      const massageType = selectedLabel(MBM_LABELS.massageType, answers.massage_type);
      const massageExperience = selectedLabel(MBM_LABELS.massageExperience, answers.massage_experience);
      const visitTime = selectedLabel(MBM_LABELS.visitTime, answers.visit_time);
      const dailyHomes = selectedLabel(MBM_LABELS.dailyHomes, answers.daily_homes);
      const region = selectedLabel(MBM_LABELS.workLocationType, answers.work_location);
      if (!massageType) return setSubmitError('कृपया मालिश का प्रकार चुनें।');
      if (!massageExperience) return setSubmitError('कृपया मालिश का अनुभव चुनें।');
      if (!visitTime) return setSubmitError('कृपया विज़िट का समय चुनें।');
      if (!dailyHomes) return setSubmitError('कृपया रोज़ कितने घर जा सकती हैं, यह चुनें।');
      if (!region) return setSubmitError('कृपया काम की जगह चुनें।');
      payload = {
        ...applicant,
        jobConcern: MBM_LABELS.jobConcern,
        workingHourType: MBM_LABELS.workingHourType,
        massageType,
        massageExperience,
        visitTime,
        dailyHomes,
        preferredWorkStartDate,
        workLocationType: region,
        ...(address && {myCity: address}),
      };
    } else {
      const jobConcern = selectedLabel(JOB_NAMES, jobCategory ? jobCategory.categoryKey : answers.job_type);
      if (!jobConcern) {
        return setSubmitError('कृपया काम का प्रकार चुनें।');
      }
      if (workingHourType !== '10-hours' && workingHourType !== '24-hours') {
        return setSubmitError('कृपया काम के घंटे चुनें।');
      }
      const location = selectedLabel(shiftLocationLabels(isNCR, workingHourType), workLocationType);
      if (!location) {
        return setSubmitError('कृपया काम की जगह चुनें।');
      }
      payload = {
        ...applicant,
        jobConcern,
        workingHourType: SHIFT_HOURS[workingHourType],
        workLocationType: location,
        preferredWorkStartDate,
        ...(workLocationType === 'myCity' && address && {workLocation: address}),
      };
    }

    // Two taps can arrive before React renders the disabled button.
    inFlight.current = true;
    setSubmitting(true);
    setSubmitError(null);
    try {
      const result = await submitJobApplication(payload);
      setSubmitResult(result);
    } catch (error) {
      setSubmitError(error instanceof Error ? error.message : 'Submission could not be confirmed.');
    } finally {
      inFlight.current = false;
      setSubmitting(false);
    }
  }

  function closeSheet() {
    if (!inFlight.current) onClose();
  }

  // ── Render ──────────────────────────────────────────────────────────────────

  const hoursLabel = jobCategory
    ? `${jobCategory.title} (${jobCategory.subtitle})`
    : hoursType === '24-hours' ? '24 घंटे के लिए' : '10 घंटे के लिए';

  return (
    <Modal
      visible={visible}
      transparent
      animationType="none"
      statusBarTranslucent
      onRequestClose={closeSheet}>
      {/* Backdrop */}
      <TouchableWithoutFeedback onPress={closeSheet}>
        <Animated.View
          style={[s.backdrop, { opacity: backdropAnim }]}
          pointerEvents={visible ? 'auto' : 'none'}
        />
      </TouchableWithoutFeedback>

      {/* Sheet */}
      <Animated.View
        style={[s.sheet, { transform: [{ translateY: slideAnim }] }]}
        pointerEvents="box-none">
        <KeyboardAvoidingView
          behavior={Platform.OS === 'ios' ? 'padding' : undefined}
          style={{ flex: 1 }}>
          <View
            style={[
              s.sheetInner,
              isDark && { backgroundColor: colors.sheetBackground },
              {
                paddingBottom: insets.bottom + 16,
                maxHeight: SHEET_MAX_HEIGHT,
              },
            ]}>
            {/* Handle + Close row */}
            <View style={s.handleRow}>
              <View style={{ flex: 1 }} />
              <View style={[s.handle, { backgroundColor: colors.sheetHandle }]} />
              <View style={{ flex: 1, alignItems: 'flex-end' }}>
                <TouchableOpacity
                  accessibilityRole="button"
                  accessibilityLabel="बंद करें"
                  style={[s.closeBtn, { backgroundColor: 'transparent' }]}
                  disabled={submitting}
                  onPress={() => { ReactNativeHapticFeedback.trigger('contextClick'); closeSheet(); }}
                  hitSlop={{ top: 8, bottom: 8, left: 8, right: 8 }}>
                  <CloseIcon color={colors.textSecondary} />
                </TouchableOpacity>
              </View>
            </View>

            {/* Decorative wavy circle — header area */}
            <View style={s.wavyCircleWrap} pointerEvents="none">
              <WavyCircle />
            </View>

            {/* Decorative parallelogram — bottom right */}
            <View style={s.parallelogramWrap} pointerEvents="none">
              <ParallelogramIcon />
            </View>
            {submitResult ? (
              <SuccessView
                result={submitResult}
                onClose={onClose}
                colors={colors}
              />
            ) : (
              <>
                {/* Header */}
                <View style={s.header}>
                  <Text style={[s.headerLabel, { color: colors.primary }]}>
                    {isMbm ? 'आवेदन फॉर्म' : 'आवेदन की गई नौकरी'}
                  </Text>
                  <Text style={[s.headerHours, { color: colors.text }]}>
                    {hoursLabel}
                  </Text>
                  {formContent && (
                    <Text style={[s.headerSubtitle, { color: colors.textSecondary }]}>
                      {formContent.subtitle.hi}
                    </Text>
                  )}
                </View>

                {/* Body */}
                <ScrollView
                    showsVerticalScrollIndicator={false}
                    keyboardShouldPersistTaps="handled"
                    contentContainerStyle={s.scrollContent}>
                    <View style={[s.questionsContainer, { backgroundColor: colors.background }]}
                      pointerEvents={submitting ? 'none' : 'auto'}>
                      {formContent.questions
                        .filter(shouldShow)
                        .sort((a, b) => a.order - b.order)
                        .map((q, idx, arr) => (
                          <React.Fragment key={`${q.id}-${idx}`}>
                            <View style={s.questionBlock}>
                              <Text style={q.type === 'single-select' && !isMbm ? radioQuestionStyle : questionStyle}>
                                {q.question.hi}
                                {q.required && (
                                  <Text style={{ color: colors.danger }}> *</Text>
                                )}
                              </Text>
                              <QuestionField
                                question={q}
                                isMbm={isMbm}
                                value={answers[q.id]}
                                onChange={v => handleAnswer(q.id, v)}
                              />
                            </View>
                            {idx < arr.length - 1 && <View style={[s.questionDivider, { backgroundColor: colors.inputBorder }]} />}
                          </React.Fragment>
                        ))}
                      {!!submitError && (
                        <Text accessibilityRole="alert" style={[s.errorText, {color: colors.danger}]}>
                          {submitError}
                        </Text>
                      )}
                      <Button
                        label="आवेदन जमा करें"
                        disabled={submitting}
                        loading={submitting}
                        style={s.submitBtn}
                        onPress={handleSubmit}
                      />
                    </View>
                </ScrollView>
              </>
            )}
          </View>
        </KeyboardAvoidingView>
      </Animated.View>
    </Modal>
  );
}

// ─── Styles ───────────────────────────────────────────────────────────────────

const s = StyleSheet.create({
  backdrop: {
    ...StyleSheet.absoluteFillObject,
    backgroundColor: 'rgba(0,0,0,0.5)',
  },
  sheet: {
    position: 'absolute',
    left: 0,
    right: 0,
    bottom: 0,
  },
  sheetInner: {
    backgroundColor: '#F4F5F7',
    borderTopLeftRadius: BorderRadius.xxl,
    borderTopRightRadius: BorderRadius.xxl,
    overflow: 'hidden',
  },
  wavyCircleWrap: {
    position: 'absolute',
    top: -50,
    left: -70,
    zIndex: 0,
  },
  parallelogramWrap: {
    position: 'absolute',
    bottom: 200,
    right: -93,
    zIndex: 0,
  },
  handleRow: {
    flexDirection: 'row',
    alignItems: 'center',
    paddingTop: 14,
    paddingHorizontal: Spacing.lg,
    zIndex: 10,
  },
  handle: {
    width: 40,
    height: 4,
    borderRadius: 2,
  },
  closeBtn: {
    width: 30,
    height: 30,
    borderRadius: 15,
    alignItems: 'center',
    justifyContent: 'center',
  },
  header: {
    paddingHorizontal: Spacing.lg,
    paddingTop: Spacing.xl,
    paddingBottom: 4,
  },
  headerLabel: {
    fontSize: FontSizes.subtitle,
    fontFamily: 'NotoSansDevanagari-Medium',
    fontWeight: '500',
    letterSpacing: 0.2,
  },
  headerHours: {
    fontSize: FontSizes.h2x,
    fontFamily: 'NotoSansDevanagari-Bold',
    fontWeight: '700',
    marginTop: 2,
    lineHeight: scaleLineHeight(32),
  },
  headerSubtitle: {
    fontSize: FontSizes.sm,
    fontFamily: 'NotoSansDevanagari-Regular',
    marginTop: 2,
    lineHeight: 20,
  },
  errorText: {
    ...Typography.notoSubheading4,
    paddingHorizontal: Spacing.md,
    textAlign: 'center',
  },
  scrollContent: {
    paddingHorizontal: Spacing.lg,
    paddingTop: Spacing.sm,
    paddingBottom: Spacing.md,
    gap: 12,
  },
  questionsContainer: {
    borderRadius: BorderRadius.lg,
    overflow: 'hidden',
    paddingBottom: 16,
  },
  questionBlock: {
    padding: Spacing.md,
  },
  questionDivider: {
    height: StyleSheet.hairlineWidth,
    marginHorizontal: Spacing.md,
  },
  questionText: {
    fontSize: FontSizes.body,
    fontFamily: 'NotoSansDevanagari-Medium',
    fontWeight: '700',
    lineHeight: 22,
    marginBottom: 8,
  },
  radioQuestionText: {
    ...Typography.bodyBold,
    fontSize: FontSizes.input2,
    lineHeight: scaleLineHeight(22),
    marginBottom: 6,
  },
  radioGrid: {
    flexDirection: 'row',
    flexWrap: 'wrap',
  },
  radioRow: {
    flexDirection: 'row',
    alignItems: 'center',
    flexGrow: 1,
    minWidth: '50%',
    maxWidth: '100%',
    minHeight: 44,
    paddingEnd: Spacing.sm,
    paddingVertical: Spacing.xs,
    gap: Spacing.sm,
  },
  radioCircle: {
    width: 22,
    height: 22,
    borderRadius: 11,
    borderWidth: 1.5,
    borderColor: '#7E7E7E',
    alignItems: 'center',
    justifyContent: 'center',
  },
  radioDot: {
    width: 12,
    height: 12,
    borderRadius: 6,
  },
  radioLabel: {
    ...Typography.h3,
    color: '#374151',
    flexShrink: 1,
  },
  // Multi-select options
  optionsGrid: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    gap: 10,
  },
  optionCard: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 8,
    paddingHorizontal: 12,
    paddingVertical: 10,
    borderRadius: 50,
    minWidth: '45%',
    flexShrink: 1,
  },
  optionCheckSquare: {
    width: 20,
    height: 20,
    borderRadius: 4,
    borderWidth: 2,
    alignItems: 'center',
    justifyContent: 'center',
  },
  optionLabel: {
    fontSize: FontSizes.sm,
    fontFamily: 'NotoSansDevanagari-SemiBold',
    fontWeight: '600',
    flexShrink: 1,
  },
  // Text / number inputs
  textInput: {
    height: 46,
    borderWidth: 1,
    borderRadius: BorderRadius.container,
    paddingHorizontal: 12,
    fontSize: FontSizes.body,
    fontFamily: 'GolosText-Regular',
  },
  // Submit button
  submitBtn: {
    marginTop: 8,
  },
  // Success
  successContainer: {
    alignItems: 'center',
    paddingHorizontal: Spacing.lg,
    paddingVertical: Spacing.xl,
    gap: 12,
  },
  successIconWrap: {
    marginBottom: 8,
  },
  successTitle: {
    fontSize: FontSizes.h2,
    fontFamily: 'NotoSansDevanagari-SemiBold',
    fontWeight: '700',
    textAlign: 'center',
  },
  successMessage: {
    fontSize: FontSizes.body,
    fontFamily: 'GolosText-Regular',
    textAlign: 'center',
    lineHeight: 22,
    marginBottom: 8,
  },
});
