/**
 * Static job application form templates.
 *
 * The hours and category forms mirror the job-application API. MBM is a
 * per-visit preview; its selections reset on open and are never submitted.
 *
 * Location question logic:
 *  - Delhi NCR + 10h  → no location question
 *  - Delhi NCR + 24h  → options: दिल्ली NCR / पूरे भारत में कहीं भी
 *  - Outside NCR + 10h → options: NCR / अपने शहर में
 *  - Outside NCR + 24h → options: अपने शहर में / पूरे भारत में कहीं भी
 */

import type {
  FormQuestion,
  FormTemplateResponse,
  HoursType,
  JobCategory,
  QuestionOption,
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

const START_TIME_OPTIONS: QuestionOption[] = [
  {id: 'immediate', label: 'तुरंत', value: 'immediate'},
  {id: '1-week', label: '1 हफ्ते में', value: '1-week'},
  {id: '15-days', label: '15 दिनों में', value: '15-days'},
  {id: '1-month', label: '1 महीने में', value: '1-month'},
];

function startTimeQuestion(order: number): FormQuestion {
  return {
    id: 'start_time',
    question: {hi: 'आप काम कब से शुरू कर सकती हैं?', en: 'When can you start work?'},
    type: 'single-select',
    required: true,
    order,
    options: START_TIME_OPTIONS,
  };
}

export const MBM_FORM: Pick<FormTemplateResponse, 'subtitle' | 'questions'> & {
  initialAnswers: Record<string, string>;
} = {
  subtitle: {
    hi: 'माँ-शिशु मालिश के लिए अभी आवेदन जमा नहीं किया जा सकता।',
    en: 'Applications for mother and baby massage are not available yet.',
  },
  questions: [
    {
      id: 'massage_type',
      question: {hi: 'आप कौन सी मालिश कर सकती हैं?', en: 'Which massages can you provide?'},
      type: 'single-select',
      required: true,
      order: 1,
      options: [
        {id: 'mother', label: 'माँ की मालिश'},
        {id: 'baby', label: 'शिशु की मालिश'},
        {id: 'both', label: 'माँ और शिशु दोनों की'},
      ],
    },
    {
      id: 'massage_experience',
      question: {hi: 'मालिश का कितना अनुभव है?', en: 'How much massage experience do you have?'},
      type: 'single-select',
      required: true,
      order: 2,
      options: [
        {id: 'new', label: 'नई हूँ, सीखना है'},
        {id: 'under-1-year', label: '1 साल से कम'},
        {id: '1-3-years', label: '1–3 साल'},
        {id: 'over-3-years', label: '3 साल से ज़्यादा'},
      ],
    },
    {
      id: 'visit_time',
      question: {hi: 'आप दिन में किस समय विज़िट कर सकती हैं?', en: 'What time of day can you visit?'},
      type: 'single-select',
      required: true,
      order: 3,
      options: [
        {id: 'morning', label: 'सुबह'},
        {id: 'afternoon', label: 'दोपहर'},
        {id: 'evening', label: 'शाम'},
        {id: 'anytime', label: 'कभी भी'},
      ],
    },
    {
      id: 'daily_homes',
      question: {hi: 'आप एक दिन में कितने घर जा सकती हैं?', en: 'How many homes can you visit in a day?'},
      type: 'single-select',
      required: true,
      order: 4,
      options: [
        {id: '1-2', label: '1–2 घर'},
        {id: '3-4', label: '3–4 घर'},
        {id: '5-plus', label: '5 या ज़्यादा'},
      ],
    },
    startTimeQuestion(5),
    {
      id: 'work_location',
      question: {hi: 'आप कहाँ काम करना चाहती हैं?', en: 'Where do you want to work?'},
      type: 'single-select',
      required: true,
      order: 6,
      options: [
        {id: 'delhi-ncr', label: 'दिल्ली NCR'},
        {id: 'outside-ncr', label: 'दिल्ली NCR के बाहर'},
      ],
    },
  ],
  initialAnswers: {
    massage_type: 'both',
    massage_experience: '1-3-years',
    visit_time: 'morning',
    daily_homes: '1-2',
    start_time: '1-week',
    work_location: 'delhi-ncr',
  },
};

function getLocationOptions(
  isNCR: boolean,
  hours: HoursType,
): QuestionOption[] | null {
  if (isNCR && hours === '10-hours') return null; // don't ask
  if (isNCR && hours === '24-hours') {
    return [
      {id: 'myCity', label: 'दिल्ली NCR', value: 'myCity'},
      {id: 'both', label: 'पूरे भारत में कहीं भी', value: 'both'},
    ];
  }
  if (!isNCR && hours === '10-hours') {
    return [
      {id: 'outsideCity', label: 'NCR', value: 'outsideCity'},
      {id: 'myCity', label: 'अपने शहर में', value: 'myCity'},
    ];
  }
  // Outside NCR + 24h
  return [
    {id: 'myCity', label: 'अपने शहर में', value: 'myCity'},
    {id: 'both', label: 'पूरे भारत में कहीं भी', value: 'both'},
  ];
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

  const locationOpts = getLocationOptions(isNCR, hoursType);
  if (locationOpts) {
    questions.push({
      id: 'work_location',
      question: {hi: 'आप कहाँ काम करना चाहती हैं?', en: 'Where do you want to work?'},
      type: 'single-select',
      required: true,
      order: 3,
      options: locationOpts,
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
      options: [
        {id: '10-hours', label: '10 घंटे', value: '10-hours'},
        {id: '24-hours', label: '24 घंटे', value: '24-hours'},
      ],
    },
    startTimeQuestion(2),
  ];

  if (isNCR) {
    // NCR + 10h → no location question (showWhen only matches 24h)
    questions.push({
      id: 'work_location',
      question: {hi: 'आप कहाँ काम करना चाहती हैं?', en: 'Where do you want to work?'},
      type: 'single-select',
      required: true,
      order: 3,
      showWhen: {questionId: 'work_hours', hasValue: '24-hours'},
      options: [
        {id: 'myCity', label: 'दिल्ली NCR', value: 'myCity'},
        {id: 'both', label: 'पूरे भारत में कहीं भी', value: 'both'},
      ],
    });
  } else {
    // Outside NCR + 10h
    questions.push({
      id: 'work_location',
      question: {hi: 'आप कहाँ काम करना चाहती हैं?', en: 'Where do you want to work?'},
      type: 'single-select',
      required: true,
      order: 3,
      showWhen: {questionId: 'work_hours', hasValue: '10-hours'},
      options: [
        {id: 'outsideCity', label: 'NCR', value: 'outsideCity'},
        {id: 'myCity', label: 'अपने शहर में', value: 'myCity'},
      ],
    });
    // Outside NCR + 24h
    questions.push({
      id: 'work_location',
      question: {hi: 'आप कहाँ काम करना चाहती हैं?', en: 'Where do you want to work?'},
      type: 'single-select',
      required: true,
      order: 4,
      showWhen: {questionId: 'work_hours', hasValue: '24-hours'},
      options: [
        {id: 'myCity', label: 'अपने शहर में', value: 'myCity'},
        {id: 'both', label: 'पूरे भारत में कहीं भी', value: 'both'},
      ],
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
