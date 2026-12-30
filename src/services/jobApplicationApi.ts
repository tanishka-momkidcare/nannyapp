/**
 * Job Application API Client
 *
 * Templates are local. Only the app backend talks to CRM.
 */

import axios from 'axios';
import Axios from './Axios';
import {ApiError, isRecord} from './apiRequest';
import {config1} from '../constants/config';

// ─── Types ───────────────────────────────────────────────────────────────────

export type QuestionType = 'single-select' | 'multi-select' | 'text' | 'number';
// Option IDs stay in the form. The request uses the corresponding display labels.
export const JOB_NAMES = {
  japa: 'Japa',
  nanny: 'Nanny',
  babysitter: 'Babysitter',
  'baby-maid': 'Baby Maid',
} as const;

export const SHIFT_HOURS = {'10-hours': '10 घंटे', '24-hours': '24 घंटे'} as const;
export const SHIFT_LOCATIONS = {
  delhi: 'दिल्ली NCR',
  myCity: 'अपने शहर में',
  outsideCity: 'NCR',
  both: 'पूरे भारत में कहीं भी',
} as const;
export const START_TIMES = {
  immediate: 'तुरंत',
  '1-week': '1 हफ्ते में',
  '15-days': '15 दिनों में',
  '1-month': '1 महीने में',
} as const;
export const MBM_LABELS = {
  jobConcern: 'Mother and Baby Massage (MBM)',
  workingHourType: 'प्रति विज़िट',
  massageType: {mother: 'माँ की मालिश', baby: 'शिशु की मालिश', both: 'माँ और शिशु दोनों की'},
  massageExperience: {
    new: 'नई हूँ, सीखना है',
    'under-1-year': '1 साल से कम',
    '1-3-years': '1–3 साल',
    'over-3-years': '3 साल से ज़्यादा',
  },
  visitTime: {morning: 'सुबह', afternoon: 'दोपहर', evening: 'शाम', anytime: 'कभी भी'},
  dailyHomes: {'1-2': '1–2 घर', '3-4': '3–4 घर', '5-plus': '5 या ज़्यादा'},
  workLocationType: {'delhi-ncr': 'दिल्ली NCR', 'outside-ncr': 'दिल्ली NCR के बाहर'},
} as const;

type Label<T> = T[keyof T];
export type JobCategory = keyof typeof JOB_NAMES;
export type HoursType = keyof typeof SHIFT_HOURS;
export type ShiftLocationLabel = Label<typeof SHIFT_LOCATIONS>;
export type ApplicationStatus = 'pending' | 'under-review' | 'approved' | 'rejected';

export interface QuestionOption {
  id: string;
  label: string;
  value?: string;
  icon?: string;
}

export interface FormQuestion {
  id: string;
  question: {hi: string; en: string};
  type: QuestionType;
  options?: QuestionOption[];
  required: boolean;
  order: number;
  showWhen?: {
    questionId: string;
    hasValue: string | string[];
  };
}

export interface FormTemplateResponse {
  formId: string;
  version: number;
  category: JobCategory;
  hoursType?: HoursType;
  title: {hi: string; en: string};
  subtitle: {hi: string; en: string};
  questions: FormQuestion[];
}

export interface QuestionAnswer {
  questionId: string;
  value: string | string[] | number;
}

export interface ApplicantContact {
  name?: string;
  phone?: string;
  email?: string;
}

interface Application extends ApplicantContact {
  preferredWorkStartDate: Label<typeof START_TIMES>;
  myCity?: string;
}

interface ShiftApplication extends Application {
  jobConcern: Label<typeof JOB_NAMES>;
  workingHourType: Label<typeof SHIFT_HOURS>;
  workLocationType: ShiftLocationLabel;
  workLocation?: string;
  massageType?: never;
  massageExperience?: never;
  visitTime?: never;
  dailyHomes?: never;
}

interface MbmApplication extends Application {
  jobConcern: typeof MBM_LABELS.jobConcern;
  workingHourType: typeof MBM_LABELS.workingHourType;
  massageType: Label<typeof MBM_LABELS.massageType>;
  massageExperience: Label<typeof MBM_LABELS.massageExperience>;
  visitTime: Label<typeof MBM_LABELS.visitTime>;
  dailyHomes: Label<typeof MBM_LABELS.dailyHomes>;
  workLocationType: Label<typeof MBM_LABELS.workLocationType>;
  workLocation?: never;
}

export type JobApplicationPayload = ShiftApplication | MbmApplication;

export interface SubmitApplicationResponse {
  message: {hi: string; en: string};
}

const UNCONFIRMED = 'Submission could not be confirmed. Please check before resubmitting.';

// ─── Submit Application ───────────────────────────────────────────────────────

export async function submitJobApplication(
  payload: JobApplicationPayload,
): Promise<SubmitApplicationResponse> {
  const url = `${config1.API_HOST}/api/v1/vendor/job-application/submit`;
  let response;
  try {
    response = await Axios.post<unknown>(url, payload, {timeout: 20_000});
  } catch (error) {
    if (!axios.isAxiosError<unknown>(error)) throw error;
    const status = error.response?.status;
    const body = error.response?.data;
    if ((status === 400 || status === 401) && isRecord(body) &&
        typeof body.message === 'string' && body.message.trim()) {
      throw new ApiError(body.message, status);
    }
    // CRM may already have saved this submission. Never retry an uncertain write.
    throw new ApiError(UNCONFIRMED, status);
  }

  const {status, data} = response;
  if (status !== 201 || !isRecord(data) || data.success !== true || !isRecord(data.data) ||
      !isRecord(data.data.message)) {
    throw new ApiError(UNCONFIRMED, status);
  }
  const {hi, en} = data.data.message;
  if (typeof hi !== 'string' || !hi.trim() || typeof en !== 'string' || !en.trim()) {
    throw new ApiError(UNCONFIRMED, status);
  }
  return {message: {hi, en}};
}
