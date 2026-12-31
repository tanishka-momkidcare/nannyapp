/**
 * Auth API Client (No auth token required)
 *
 * Communicates with the vendor-auth backend endpoints:
 *  - POST /api/v1/vendor/auth/send-otp
 *  - POST /api/v1/vendor/auth/verify-otp
 */

import Axios from './Axios';
import {config1} from '../constants/config';
import axios from 'axios';
import {ApiError, invalidData} from './apiRequest';
import {readSignupProgress, type SignupProgress} from './onboardingApi';

// ─── Vendor Home ─────────────────────────────────────────────────────────────

export interface VendorHomeLocation {
  id: string;
  latitude: number;
  longitude: number;
  address: string;
  locationType: string;
  isActive: boolean;
}

export interface VendorHomeData {
  vendor: {
    id: string;
    firstName: string;
    lastName: string;
    mobile: string;
    email?: string;
    // CRM Category, e.g. "Qualified"; null until one is set.
    category: string | null;
    stage: string;
    profileImage: string | null;
  };
  primaryLocation: VendorHomeLocation | null;
  secondaryLocations: VendorHomeLocation[];
}

interface ApiResponse<T = unknown> {
  success: boolean;
  code?: string;
  message: string;
  data?: T;
}

interface VerifyOtpResponse {
  isNewUser: boolean;
  onboardingProgress: SignupProgress | null;
  accessToken: string;
  refreshToken: string;
  expiresIn: number;
  vendor: {
    id: string;
    mobile: string;
    firstName?: string;
    lastName?: string;
  };
}

async function request<T>(path: string, body: Record<string, unknown>): Promise<ApiResponse<T>> {
  try {
    const {data, status} = await Axios.post<ApiResponse<T>>(`${config1.API_HOST}${path}`, body, {timeout: 15_000});

    if (data?.success !== true) {
      throw new ApiError(data?.message || '', status, undefined, data?.code);
    }
    if (status !== 200) invalidData('HTTP status');

    return data;
  } catch (err) {
    if (!axios.isAxiosError<ApiResponse>(err)) throw err;
    const response = err.response;
    throw new ApiError(response?.data?.message || '', response?.status, response?.headers?.['retry-after'],
      response ? response.data?.code : 'NETWORK');
  }
}

// Reopening the OTP screen while the first request is pending must not send two SMS messages.
const pendingSends = new Map<string, Promise<void>>();

export function sendOtp(mobile: string): Promise<void> {
  const pending = pendingSends.get(mobile);
  if (pending) return pending;
  const sending = request('/api/v1/vendor/auth/send-otp', {mobile})
    .then(() => undefined)
    .finally(() => pendingSends.delete(mobile));
  pendingSends.set(mobile, sending);
  return sending;
}

/** Verify OTP and get auth token + vendor info. */
export async function verifyOtp(
  mobile: string,
  otp: string,
): Promise<VerifyOtpResponse> {
  const {data} = await request<VerifyOtpResponse>('/api/v1/vendor/auth/verify-otp', {mobile, otp});
  if (!data) invalidData('data');
  const onboardingProgress = readSignupProgress(data);
  if (typeof data.accessToken !== 'string' || !data.accessToken.trim()) invalidData('data.accessToken');
  if (typeof data.refreshToken !== 'string' || !data.refreshToken.trim()) invalidData('data.refreshToken');
  if (!Number.isFinite(data.expiresIn) || data.expiresIn <= 0) invalidData('data.expiresIn');
  if (typeof data.vendor?.id !== 'string' || !data.vendor.id.trim()) invalidData('data.vendor.id');
  if (data.vendor.mobile !== mobile) invalidData('data.vendor.mobile');
  return {...data, onboardingProgress};
}

// ─── Vendor Home ──────────────────────────────────────────────────────────────

export async function fetchVendorHome(): Promise<VendorHomeData> {
  const { data } = await Axios.get<ApiResponse<VendorHomeData>>(
    `${config1.API_HOST}/api/v1/vendor/home`,
  );

  if (data.success !== true || !data.data) {
    throw new Error(data.message || 'Failed to load home data');
  }

  const {primaryLocation, secondaryLocations} = data.data;
  const validLocation = (location: VendorHomeLocation) =>
    typeof location?.isActive === 'boolean' && typeof location.address === 'string' && !!location.address.trim();
  if (primaryLocation !== null && !validLocation(primaryLocation)) invalidData('data.primaryLocation');
  if (!Array.isArray(secondaryLocations) || !secondaryLocations.every(validLocation)) invalidData('data.secondaryLocations');
  return data.data;
}

// ─── Logout ──────────────────────────────────────────────────────────────────

/** Invalidate the refresh token on the server (single device). */
export async function logoutVendor(refreshToken: string): Promise<void> {
  try {
    await Axios.post(`${config1.API_HOST}/api/v1/vendor/auth/logout`, {refreshToken});
  } catch {
    // Best-effort — always clear local state even if request fails
  }
}
