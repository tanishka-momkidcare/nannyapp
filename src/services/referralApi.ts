/** Refer and earn: /api/v1/vendor/referrals (auth). */

import {apiRequest, invalidData, isRecord} from './apiRequest';

export type ReferralProgram = {
  // One sentence per step.
  steps: string[];
  terms: string[];
  faq: {q: string; a: string}[];
  currency: string;
  maxBonus: number;
  minimumWorkMonths: number;
  payoutMode: string;
};

const statuses = ['new', 'qualified', 'needTraining', 'rejected', 'inProgress'] as const;
/** `referredAt` is when she was referred, not a signup date. No status means paid. */
export type Referral = {id: string; name: string; referredAt: string; status: typeof statuses[number]};

export type ReferralPage = {items: Referral[]; total: number; page: number; limit: number; hasMore: boolean};

const BASE = '/referrals';

function list<T>(value: unknown, path: string, parse: (item: unknown, itemPath: string) => T): T[] {
  return Array.isArray(value) ? value.map((item, i) => parse(item, `${path}[${i}]`)) : invalidData(path);
}

function record(value: unknown, path: string): Record<string, unknown> {
  return isRecord(value) ? value : invalidData(path);
}

function text(value: unknown, path: string) {
  return typeof value === 'string' && value.trim() ? value.trim() : invalidData(path);
}

function readReferral(value: unknown, path: string): Referral {
  const entry = record(value, path);
  const status = statuses.find(item => item === entry.status);
  if (!status) invalidData(`${path}.status`);
  const referredAt = text(entry.referredAt, `${path}.referredAt`);
  if (!Number.isFinite(Date.parse(referredAt))) invalidData(`${path}.referredAt`);
  return {id: text(entry.id, `${path}.id`), name: text(entry.name, `${path}.name`), referredAt, status};
}

export async function fetchReferralProgram(): Promise<ReferralProgram> {
  const body = await apiRequest(`${BASE}/program`);
  if (body.success !== true) invalidData('success');
  const data = record(body.data, 'program');
  const {maxBonus, minimumWorkMonths} = data;
  if (typeof maxBonus !== 'number' || !Number.isFinite(maxBonus) || maxBonus <= 0) invalidData('program.maxBonus');
  if (typeof minimumWorkMonths !== 'number' || !Number.isInteger(minimumWorkMonths) || minimumWorkMonths < 1) {
    invalidData('program.minimumWorkMonths');
  }
  return {
    maxBonus,
    minimumWorkMonths,
    currency: text(data.currency, 'program.currency'),
    payoutMode: text(data.payoutMode, 'program.payoutMode'),
    steps: list(data.steps, 'program.steps', text),
    terms: list(data.terms, 'program.terms', text),
    faq: list(data.faq, 'program.faq', (item, path) => {
      const entry = record(item, path);
      return {q: text(entry.question, `${path}.question`), a: text(entry.answer, `${path}.answer`)};
    }),
  };
}

export async function submitReferral(name: string, mobile: string): Promise<Referral> {
  const body = await apiRequest(BASE, {method: 'POST', data: {name, mobile}}, 201);
  if (body.success !== true) invalidData('success');
  return readReferral(body.data, 'referral');
}

export async function fetchReferralHistory(page: number, limit = 10): Promise<ReferralPage> {
  if (!Number.isSafeInteger(page) || page < 1 || !Number.isInteger(limit) || limit < 1 || limit > 50) {
    throw new RangeError('Invalid referral history page or limit');
  }
  const body = await apiRequest(`${BASE}/history`, {params: {page, limit}});
  if (body.success !== true) invalidData('success');
  const meta = record(body.meta, 'meta');
  const {total, hasMore} = meta;
  if (meta.page !== page) invalidData('meta.page');
  if (meta.limit !== limit) invalidData('meta.limit');
  if (typeof total !== 'number' || !Number.isSafeInteger(total) || total < 0) invalidData('meta.total');
  if (typeof hasMore !== 'boolean' || hasMore !== (page * limit < total)) invalidData('meta.hasMore');
  const items = list(body.data, 'history', readReferral);
  if (items.length > limit || items.length > total || (!items.length && hasMore)) invalidData('history');
  return {items, total, page, limit, hasMore};
}
