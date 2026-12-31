import {ApiError, apiRequest, invalidData, isRecord} from './apiRequest';
import type {JobLocation} from './jobLocationApi';

export const religions = [
  'Hindu', 'Muslim', 'Sikhism', 'Christian', 'Buddhism', 'Jainism', 'Shinto', 'Judaism',
] as const;

export type OnboardingAnswers = {
  fullName: string;
  age: number;
  religion: typeof religions[number];
  gender: 'Male' | 'Female';
  hasWorkExperience: boolean;
  previousWork: ('Childcare' | 'Other')[];
  childcareExperience?: 'Under 1 year' | '1-3 years' | '3-5 years' | 'Over 5 years';
  preferredJobs: ('Nanny' | 'Babysitter' | 'Japa Maid' | 'Baby Maid')[];
  workingHours: ('6 hours' | '10-12 hours' | '24 hours')[];
  livesInDelhi: boolean;
  preferredWorkArea: 'Delhi NCR' | 'Own city' | 'Anywhere in India';
  location: Pick<JobLocation, 'address' | 'latitude' | 'longitude'>;
};

export type SignupUpdate =
  | {step: 'personal'; answers: Pick<OnboardingAnswers, 'fullName' | 'age' | 'religion' | 'gender'>}
  | {step: 'experience'; answers: Pick<OnboardingAnswers, 'hasWorkExperience'>}
  | {step: 'previous'; answers: Pick<OnboardingAnswers, 'previousWork' | 'childcareExperience'>}
  | {step: 'jobs'; answers: Pick<OnboardingAnswers, 'preferredJobs'>}
  | {step: 'hours'; answers: Pick<OnboardingAnswers, 'workingHours'>}
  | {step: 'residence'; answers: Pick<OnboardingAnswers, 'livesInDelhi'>};

export type SignupProgress = {
  nextStep: SignupUpdate['step'] | 'workplace';
  answers: Partial<Omit<OnboardingAnswers, 'preferredWorkArea' | 'location'>>;
};

function choices(value: unknown, allowed: readonly string[]) {
  return Array.isArray(value) && value.length > 0 && new Set(value).size === value.length &&
    value.every(item => allowed.includes(item));
}

function validateAnswers(a: Record<string, unknown>): asserts a is SignupProgress['answers'] {
  const fields = ['fullName', 'age', 'religion', 'gender', 'hasWorkExperience', 'previousWork',
    'childcareExperience', 'preferredJobs', 'workingHours', 'livesInDelhi'];
  if (Object.keys(a).some(key => !fields.includes(key))) invalidData('onboardingProgress.answers');
  if (Object.keys(a).length) {
    if (typeof a.fullName !== 'string' || !a.fullName.trim()) invalidData('answers.fullName');
    if (typeof a.age !== 'number' || !Number.isInteger(a.age) || a.age < 18 || a.age > 999) invalidData('answers.age');
    if ('religion' in a && !religions.some(item => item === a.religion)) invalidData('answers.religion');
    if (a.gender !== 'Male' && a.gender !== 'Female') invalidData('answers.gender');
  }
  if ('hasWorkExperience' in a && typeof a.hasWorkExperience !== 'boolean') invalidData('answers.hasWorkExperience');
  if ('preferredJobs' in a && !('hasWorkExperience' in a)) invalidData('answers.hasWorkExperience');
  if ('workingHours' in a && !('preferredJobs' in a)) invalidData('answers.preferredJobs');
  if ('livesInDelhi' in a && !('workingHours' in a)) invalidData('answers.workingHours');
  if (a.hasWorkExperience === false) {
    if (!Array.isArray(a.previousWork) || a.previousWork.length) invalidData('answers.previousWork');
  } else if ('previousWork' in a && (!a.hasWorkExperience || !choices(a.previousWork, ['Childcare', 'Other']))) {
    invalidData('answers.previousWork');
  }
  if ('childcareExperience' in a && (!Array.isArray(a.previousWork) || !a.previousWork.includes('Childcare'))) {
    invalidData('answers.childcareExperience');
  }
  if ('preferredJobs' in a && !choices(a.preferredJobs, ['Nanny', 'Babysitter', 'Japa Maid', 'Baby Maid'])) {
    invalidData('answers.preferredJobs');
  }
  if ('workingHours' in a && !choices(a.workingHours, ['6 hours', '10-12 hours', '24 hours'])) {
    invalidData('answers.workingHours');
  }
  if ('livesInDelhi' in a && typeof a.livesInDelhi !== 'boolean') invalidData('answers.livesInDelhi');
}

export function readSignupProgress(data: unknown): SignupProgress | null {
  if (!isRecord(data) || typeof data.isNewUser !== 'boolean') invalidData('data.isNewUser');
  const progress = data.onboardingProgress;
  if (!data.isNewUser) return progress === null ? null : invalidData('data.onboardingProgress');
  if (!isRecord(progress) || !isRecord(progress.answers)) invalidData('data.onboardingProgress');
  const answers = {...progress.answers};
  // Repaired drafts require an explicit choice, never a replacement value.
  if (answers.religion === 'Sikh' || answers.religion === 'Jain' || answers.religion === 'Other') {
    delete answers.religion;
  }
  if ('childcareExperience' in answers &&
      !['Under 1 year', '1-3 years', '3-5 years', 'Over 5 years'].some(value => value === answers.childcareExperience)) {
    if (progress.nextStep !== 'previous' || !Array.isArray(answers.previousWork) ||
        !answers.previousWork.includes('Childcare')) invalidData('answers.childcareExperience');
    delete answers.childcareExperience;
  }
  validateAnswers(answers);
  let nextStep: SignupProgress['nextStep'];
  if (!answers.fullName || !answers.religion) nextStep = 'personal';
  else if (answers.hasWorkExperience === undefined) nextStep = 'experience';
  else if (answers.hasWorkExperience && (!answers.previousWork ||
      (answers.previousWork.includes('Childcare') && !answers.childcareExperience))) nextStep = 'previous';
  else if (!answers.preferredJobs) nextStep = 'jobs';
  else if (!answers.workingHours) nextStep = 'hours';
  else if (answers.livesInDelhi === undefined) nextStep = 'residence';
  else nextStep = 'workplace';
  if (progress.nextStep !== nextStep) invalidData('data.onboardingProgress.nextStep');
  return {nextStep, answers};
}

const progressPath = '/onboarding/progress';

export async function fetchSignupProgress() {
  const body = await apiRequest(progressPath, {method: 'GET', timeout: 15_000}, 200);
  if (body.success !== true) invalidData('success');
  return readSignupProgress(body.data);
}

async function save(path: string, data: OnboardingAnswers | SignupUpdate) {
  try {
    const body = await apiRequest(path, {method: 'PUT', data, timeout: 15_000}, 200);
    if (body.success !== true) invalidData('success');
    const progress = readSignupProgress(body.data);
    if (progress && 'step' in data && !matchesUpdate(progress, data)) invalidData('data.onboardingProgress.answers');
    return progress;
  } catch (error) {
    // A timed-out PUT may have committed. Read the vendor's state before retrying.
    if (!(error instanceof ApiError) || error.code !== 'NETWORK') throw error;
    const progress = await fetchSignupProgress();
    if (progress && (!('step' in data) || !matchesUpdate(progress, data))) throw error;
    return progress;
  }
}

function matchesUpdate(progress: SignupProgress, update: SignupUpdate) {
  return Object.entries(update.answers).every(([key, value]) => {
    const saved = progress.answers[key as keyof SignupProgress['answers']];
    return Array.isArray(value) ? Array.isArray(saved) && value.length === saved.length &&
      value.every(item => saved.some(choice => choice === item)) : value === saved;
  });
}

export function saveSignupStep(update: SignupUpdate): Promise<SignupProgress | null> {
  return save(progressPath, update);
}

export async function saveOnboarding(answers: OnboardingAnswers): Promise<void> {
  const progress = await save('/onboarding', answers);
  if (progress !== null) invalidData('data.isNewUser');
}
