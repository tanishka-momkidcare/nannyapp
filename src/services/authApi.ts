/**
 * Auth API Client (No auth token required)
 *
 * Communicates with the vendor-auth backend endpoints:
 *  - POST /api/v1/vendor/auth/send-otp
 *  - POST /api/v1/vendor/auth/verify-otp
 */

import Axios from './Axios';
import {config1} from '../constants/config';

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
  message: string;
  data?: T;
}

interface VerifyOtpResponse {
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

async function request<T>(path: string, body: Record<string, unknown>, timeout?: number): Promise<ApiResponse<T>> {
  try {
    const { data } = await Axios.post<ApiResponse<T>>(`${config1.API_HOST}${path}`, body, {timeout});

    if (!data.success) {
      throw new Error(data.message || 'API error');
    }

    return data;
  } catch (err: any) {
    // Extract message from API response body (e.g. {success:false, message:"Invalid OTP."})
    const apiMessage = err?.response?.data?.message;
    if (apiMessage) {
      throw new Error(apiMessage);
    }
    throw err;
  }
}

// Reopening the OTP screen while the first request is pending must not send two SMS messages.
const pendingSends = new Map<string, Promise<void>>();

export function sendOtp(mobile: string): Promise<void> {
  const pending = pendingSends.get(mobile);
  if (pending) return pending;
  const sending = request('/api/v1/vendor/auth/send-otp', {mobile}, 15_000)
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
  const res = await request<VerifyOtpResponse>('/api/v1/vendor/auth/verify-otp', {mobile, otp});

  if (!res.data) {
    throw new Error('Invalid server response');
  }

  return res.data;
}

// ─── Vendor Home ──────────────────────────────────────────────────────────────

export async function fetchVendorHome(): Promise<VendorHomeData> {
  const { data } = await Axios.get<ApiResponse<VendorHomeData>>(
    `${config1.API_HOST}/api/v1/vendor/home`,
  );

  if (data.success !== true || !data.data) {
    throw new Error(data.message || 'Failed to load home data');
  }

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
