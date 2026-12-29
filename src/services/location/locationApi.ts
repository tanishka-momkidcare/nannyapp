/**
 * Location API Client
 *
 * All endpoints here are authenticated — the Axios interceptor
 * attaches the Bearer token automatically from AsyncStorage.
 *
 * Handles communication with the backend for:
 * - Uploading location batches
 * - Fetching shift assignments
 * - Reporting fraud alerts
 */

import type { LocationBatch, ShiftAssignment, FraudAlert } from './types';
import Axios from '../Axios';
import {config1} from '../../constants/config';

// ─── Location Batch Upload ───────────────────────────────────────────────────

export async function uploadLocationBatch(batch: LocationBatch): Promise<boolean> {
  try {
    const {data} = await Axios.post<{success: boolean}>(
      `${config1.API_HOST}/api/v1/location/batch`, batch, {timeout: 15_000},
    );
    if (data?.success !== true) {
      console.warn('[Location] Batch was not acknowledged by the server');
      return false;
    }
    return true;
  } catch {
    console.warn('[Location] Batch upload failed');
    return false;
  }
}

// ─── Shift Assignments ───────────────────────────────────────────────────────

export async function fetchActiveShift(
  nannyId: string,
): Promise<ShiftAssignment | null> {
  const { data } = await Axios.get<{ shift: ShiftAssignment | null }>(
    `${config1.API_HOST}/api/v1/location/shifts/active`,
    { params: { nannyId }, timeout: 15_000 },
  );
  if (data?.shift === undefined) {
    throw new Error('Active shift response must include a shift or explicit null');
  }
  return data.shift;
}

// ─── Fraud Alerts ────────────────────────────────────────────────────────────

export async function reportFraudAlert(
  alert: Omit<FraudAlert, 'id' | 'resolved'>,
): Promise<void> {
  await Axios.post(`${config1.API_HOST}/api/v1/location/fraud/alert`, alert);
}
