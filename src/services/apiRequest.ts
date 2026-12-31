import axios, {type AxiosRequestConfig} from 'axios';
import Axios from './Axios';
import {config1} from '../constants/config';

export type ApiBody = {success: boolean; message?: string; data?: unknown; meta?: unknown; code?: string};

/** A failed request, with a message that can be shown to the user. */
export class ApiError extends Error {
  constructor(message: string, readonly status?: number, readonly retryAfter?: string, readonly code?: string) {
    super(message);
  }
}

export function retryDeadline(retryAfter?: string) {
  const deadline = retryAfter && /^\d+$/.test(retryAfter)
    ? Date.now() + Number(retryAfter) * 1000
    : Date.parse(retryAfter ?? '');
  return deadline > Date.now() ? deadline : Date.now() + 30_000;
}

/** Calls a vendor API and returns the body of a successful response. */
export async function apiRequest(path: string, options: AxiosRequestConfig = {}, expectedStatus?: number): Promise<ApiBody> {
  try {
    const {data, status} = await Axios.request<ApiBody>({...options, url: `${config1.API_HOST}/api/v1/vendor${path}`});
    if (!data?.success) throw new ApiError(data?.message || 'Request failed', undefined, undefined, data?.code);
    if (expectedStatus !== undefined && status !== expectedStatus) invalidData('HTTP status');
    return data;
  } catch (error) {
    if (!axios.isAxiosError<ApiBody>(error)) throw error;
    throw new ApiError(
      error.response?.data?.message ?? 'सर्वर से संपर्क नहीं हो पाया। दोबारा कोशिश करें।',
      error.response?.status,
      error.response?.headers?.['retry-after'],
      error.response?.data?.code ?? (error.response ? undefined : 'NETWORK'),
    );
  }
}

/** For responses that don't match the contract: name the field instead of guessing a value. */
export function invalidData(field: string): never {
  throw new ApiError(`सर्वर से गलत डेटा मिला (${field})।`, undefined, undefined, 'INVALID_DATA');
}

export function isRecord(value: unknown): value is Record<string, unknown> {
  return typeof value === 'object' && value !== null && !Array.isArray(value);
}

export function requireString(source: Record<string, unknown>, key: string, path: string): string {
  const value = source[key];
  return typeof value === 'string' && value ? value : invalidData(`${path}.${key}`);
}
