/**
 * Static job application form templates.
 *
 * MBM uses a separate per-visit form and is not a shift option.
 *
 * Location question logic:
 *  - Delhi NCR + 10h  → no location question
 *  - Delhi NCR + 24h  → options: दिल्ली NCR / पूरे भारत में कहीं भी
 *  - Outside NCR + 10h → options: NCR / अपने शहर में
 *  - Outside NCR + 24h → options: अपने शहर में / पूरे भारत में कहीं भी
 */

import {MBM_LABELS, SHIFT_HOURS, SHIFT_LOCATIONS, START_TIMES} from './jobApplicationApi';
import type {
  FormQuestion,
  FormTemplateResponse,
  HoursType,
  JobCategory,
  QuestionOption,
  ShiftLocationLabel,
} from './jobApplicationApi';

// ─── Delhi NCR Locations ──────────────────────────────────────────────────────

export const DELHI_NCR_LOCATIONS = [
  'faridabad',
  'gurugram',
  'gurgaon',
  'rohtak',
  'sonepat',
  'rewari',
  'jhajjhar',
  'panipat',
  'palwal',
  'bhiwani',
  'karnal',
  'meerut',
  'ghaziabad',
  'gautam-budh-nagar',
  'gautam-buddha-nagar',
  'alwar',
  'noida',
  'delhi',
  'mahendragarh',
  'kanina',
  // Hindi variants
  'फरीदाबाद',
  'गुरुग्राम',
  'गुड़गाँव',
  'रोहतक',
  'सोनीपत',
  'रेवाड़ी',
  'झज्जर',
  'पानीपत',
  'पलवल',
  'भिवानी',
  'करनाल',
  'मेरठ',
  'गाज़ियाबाद',
  'गाजियाबाद',
  'गौतमबुद्ध नगर',
  'अलवर',
  'नोएडा',
  'दिल्ली',
  'महेंद्रगढ़',
  'कनीना',
  'एनसीआर',
  'ncr',
];

export function isInDelhiNCR(address: string): boolean {
  const lower = address.toLowerCase();
  return DELHI_NCR_LOCATIONS.some(loc => lower.includes(loc));
}

// ─── Shared question builders ─────────────────────────────────────────────────

const JOB_TYPE_OPTIONS: QuestionOption[] = [
  {id: 'japa', label: 'जापा', value: 'japa'},
  {id: 'nanny', label: 'नैनी', value: 'nanny'},
  {id: 'babysitter', label: 'बेबीसिटर', value: 'babysitter'},
  {id: 'baby-maid', label: 'बेबी मेड', value: 'baby-maid'},
];

function options(labels: Record<string, string>): QuestionOption[] {
  return Object.entries(labels).map(([id, label]) => ({id, label}));
}

function startTimeQuestion(order: number): FormQuestion {
  return {
    id: 'start_time',
    question: {hi: 'आप काम कब से शुरू कर सकती हैं?', en: 'When can you start work?'},
    type: 'single-select',
    required: true,
    order,
    options: options(START_TIMES),
  };
}

export const MBM_FORM: Pick<FormTemplateResponse, 'subtitle' | 'questions'> = {
  subtitle: {
    hi: 'भुगतान प्रति विज़िट होगा।',
    en: 'Payment is per visit.',
  },
  questions: [
    {
      id: 'massage_type',
      question: {hi: 'आप कौन सी मालिश कर सकती हैं?', en: 'Which massages can you provide?'},
      type: 'single-select',
      required: true,
      order: 1,
      options: options(MBM_LABELS.massageType),
    },
    {
      id: 'massage_experience',
      question: {hi: 'मालिश का कितना अनुभव है?', en: 'How much massage experience do you have?'},
      type: 'single-select',
      required: true,
      order: 2,
      options: options(MBM_LABELS.massageExperience),
    },
    {
      id: 'visit_time',
      question: {hi: 'आप दिन में किस समय विज़िट कर सकती हैं?', en: 'What time of day can you visit?'},
      type: 'single-select',
      required: true,
      order: 3,
      options: options(MBM_LABELS.visitTime),
    },
    {
      id: 'daily_homes',
      question: {hi: 'आप एक दिन में कितने घर जा सकती हैं?', en: 'How many homes can you visit in a day?'},
      type: 'single-select',
      required: true,
      order: 4,
      options: options(MBM_LABELS.dailyHomes),
    },
    startTimeQuestion(5),
    {
      id: 'work_location',
      question: {hi: 'आप कहाँ काम करना चाहती हैं?', en: 'Where do you want to work?'},
      type: 'single-select',
      required: true,
      order: 6,
      options: options(MBM_LABELS.workLocationType),
    },
  ],
};

export function shiftLocationLabels(isNCR: boolean, hours: HoursType): Record<string, ShiftLocationLabel> {
  const myCity = isNCR ? SHIFT_LOCATIONS.delhi : SHIFT_LOCATIONS.myCity;
  if (hours === '24-hours') return {myCity, both: SHIFT_LOCATIONS.both};
  if (isNCR) return {myCity};
  return {outsideCity: SHIFT_LOCATIONS.outsideCity, myCity};
}

const FORM_TITLE = {hi: 'आवेदन की गई नौकरी', en: 'Job Application'};
const FORM_SUBTITLE = {
  hi: '( आवेदन करने के लिए कृपया नीचे दी गई जानकारी भरें )',
  en: '( Please fill in the information below to apply )',
};

// ─── Hours-flow form (10h / 24h card) ─────────────────────────────────────────

export function getStaticForm(
  hoursType: HoursType,
  isNCR: boolean,
): FormTemplateResponse {
  const questions: FormQuestion[] = [
    {
      id: 'job_type',
      question: {hi: 'आप किस क्षेत्र में काम देख रही हैं?', en: 'What type of work are you looking for?'},
      type: 'single-select',
      required: true,
      order: 1,
      options: JOB_TYPE_OPTIONS,
    },
    startTimeQuestion(2),
  ];

  if (!isNCR || hoursType !== '10-hours') {
    questions.push({
      id: 'work_location',
      question: {hi: 'आप कहाँ काम करना चाहती हैं?', en: 'Where do you want to work?'},
      type: 'single-select',
      required: true,
      order: 3,
      options: options(shiftLocationLabels(isNCR, hoursType)),
    });
  }

  return {
    formId: `static-form-${hoursType}-v1`,
    version: 1,
    category: 'japa',
    hoursType,
    title: FORM_TITLE,
    subtitle: FORM_SUBTITLE,
    questions,
  };
}

// ─── Category-flow form (opened from job category cards) ─────────────────────

export function getStaticCategoryForm(
  category: JobCategory,
  isNCR: boolean,
): FormTemplateResponse {
  const questions: FormQuestion[] = [
    {
      id: 'work_hours',
      question: {hi: 'आपको कितने घंटे काम करना है?', en: 'How many hours do you want to work?'},
      type: 'single-select',
      required: true,
      order: 1,
      options: options(SHIFT_HOURS),
    },
    startTimeQuestion(2),
  ];

  for (const hours of ['10-hours', '24-hours'] as const) {
    if (isNCR && hours === '10-hours') continue;
    questions.push({
      id: 'work_location',
      question: {hi: 'आप कहाँ काम करना चाहती हैं?', en: 'Where do you want to work?'},
      type: 'single-select',
      required: true,
      order: questions.length + 1,
      showWhen: {questionId: 'work_hours', hasValue: hours},
      options: options(shiftLocationLabels(isNCR, hours)),
    });
  }

  return {
    formId: `static-form-category-${category}-v1`,
    version: 1,
    category,
    title: FORM_TITLE,
    subtitle: FORM_SUBTITLE,
    questions,
  };
}
