/**
 * Auth API Client (No auth token required)
 *
 * Communicates with the vendor-auth backend endpoints:
 *  - POST /api/v1/vendor/auth/send-otp
 *  - POST /api/v1/vendor/auth/verify-otp
 */

import Axios from './Axios';
import {config} from '../constants/config';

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
    // For the ID card. Not sent by the server yet.
    vendorCode?: string | null;
    photoUrl?: string | null;
    services?: string[];
    age?: number | null;
    serviceStartDate?: string | null;
  };
  primaryLocation: VendorHomeLocation | null;
  secondaryLocations: VendorHomeLocation[];
  // Not sent yet; null will mean she has no client right now.
  currentClient?: CurrentClient | null;
}

/** Dates are YYYY-MM-DD and times HH:mm. */
export interface CurrentClient {
  name: string;
  address: string;
  mobile: string;
  service: string;
  periodStart: string | null;
  periodEnd: string | null;
  sessions: number | null;
  dutyStart: string | null;
  dutyEnd: string | null;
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

export interface LoginLocation {
  latitude: number;
  longitude: number;
  area?: string;
  accuracy?: number;
}

async function request<T>(path: string, body: Record<string, unknown>): Promise<ApiResponse<T>> {
  try {
    const { data } = await Axios.post<ApiResponse<T>>(`${config.API_HOST}${path}`, body);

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

/** Send OTP to the given mobile number. */
export async function sendOtp(mobile: string): Promise<void> {
  await request('/api/v1/vendor/auth/send-otp', { mobile });
}

/** Verify OTP and get auth token + vendor info. Optionally sends login location. */
export async function verifyOtp(
  mobile: string,
  otp: string,
  location?: LoginLocation,
): Promise<VerifyOtpResponse> {
  const body: Record<string, unknown> = { mobile, otp };
  if (location) {
    body.location = location;
  }

  const res = await request<VerifyOtpResponse>('/api/v1/vendor/auth/verify-otp', body);

  if (!res.data) {
    throw new Error('Invalid server response');
  }

  return res.data;
}

// ─── Vendor Home ──────────────────────────────────────────────────────────────

export async function fetchVendorHome(): Promise<VendorHomeData> {
  const { data } = await Axios.get<ApiResponse<VendorHomeData>>(
    `${config.API_HOST}/api/v1/vendor/home`,
  );

  if (!data.success || !data.data) {
    throw new Error(data.message || 'Failed to load home data');
  }

  return data.data;
}

// ─── Logout ──────────────────────────────────────────────────────────────────

/** Invalidate the refresh token on the server (single device). */
export async function logoutVendor(refreshToken: string): Promise<void> {
  try {
    await Axios.post(`${config.API_HOST}/api/v1/vendor/auth/logout`, {refreshToken});
  } catch {
    // Best-effort — always clear local state even if request fails
  }
}

/** Invalidate all refresh tokens for this vendor (all devices). Requires valid access token. */
export async function logoutAllVendor(): Promise<void> {
  try {
    await Axios.post(`${config.API_HOST}/api/v1/vendor/auth/logout-all`);
  } catch {
    // Best-effort
  }
}
