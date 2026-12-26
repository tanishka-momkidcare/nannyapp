/** Refer and earn: /api/v1/vendor/referrals (auth). */

import {apiRequest, invalidData, isRecord, requireString} from './apiRequest';

export type ReferralProgram = {
  // One sentence per step.
  steps: string[];
  terms: string[];
  faq: {q: string; a: string}[];
  currency: string;
  maxBonus: number;
  minimumWorkMonths: number;
};

/** `referredAt` is when she was referred, not a signup date. No status means paid. */
export type Referral = {id: string; name: string; referredAt: string; status: string};

export type ReferralPage = {items: Referral[]; total: number; hasMore: boolean};

const BASE = '/referrals';

function list<T>(value: unknown, path: string, parse: (item: unknown, itemPath: string) => T): T[] {
  return Array.isArray(value) ? value.map((item, i) => parse(item, `${path}[${i}]`)) : invalidData(path);
}

function record(value: unknown, path: string): Record<string, unknown> {
  return isRecord(value) ? value : invalidData(path);
}

export async function fetchReferralProgram(): Promise<ReferralProgram> {
  const data = record((await apiRequest(`${BASE}/program`)).data, 'program');
  const {maxBonus, minimumWorkMonths} = data;
  if (typeof maxBonus !== 'number') return invalidData('program.maxBonus');
  if (typeof minimumWorkMonths !== 'number') return invalidData('program.minimumWorkMonths');
  const text = (item: unknown, path: string) => (typeof item === 'string' && item ? item : invalidData(path));
  return {
    maxBonus,
    minimumWorkMonths,
    currency: requireString(data, 'currency', 'program'),
    steps: list(data.steps, 'program.steps', text),
    terms: list(data.terms, 'program.terms', text),
    faq: list(data.faq, 'program.faq', (item, path) => {
      const entry = record(item, path);
      return {q: requireString(entry, 'question', path), a: requireString(entry, 'answer', path)};
    }),
  };
}

export async function submitReferral(name: string, mobile: string): Promise<void> {
  await apiRequest(BASE, {method: 'POST', data: {name, mobile}});
}

export async function fetchReferralHistory(page: number, limit = 10): Promise<ReferralPage> {
  const body = await apiRequest(`${BASE}/history`, {params: {page, limit}});
  const meta = record(body.meta, 'meta');
  const {total, hasMore} = meta;
  if (typeof total !== 'number') return invalidData('meta.total');
  if (typeof hasMore !== 'boolean') return invalidData('meta.hasMore');
  return {
    total,
    hasMore,
    items: list(body.data, 'history', (item, path) => {
      const entry = record(item, path);
      return {
        id: requireString(entry, 'id', path),
        name: requireString(entry, 'name', path),
        referredAt: requireString(entry, 'referredAt', path),
        status: requireString(entry, 'status', path),
      };
    }),
  };
}
