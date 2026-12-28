import Config from 'react-native-config';

// ─── API Config ──────────────────────────────────────────────────────────────

export const config = {
  API_HOST: 'http://192.168.1.35:3000',
  VMS_API_HOST: 'https://vmsapi.momkidcare.com',
  // The website's own support chatbot (vms.momkidcare.com/widget.js), opened inside the app.
  CHAT_URL:
    'https://vms.momkidcare.com/widget-chat' +
    '?key=MKC_6581279c25e22a4adc7eb50d' +
    '&host=https%3A%2F%2Fvms.momkidcare.com' +
    '&channelId=69089f0e5d1c0614432b1569',
};

// ─── Google Maps ─────────────────────────────────────────────────────────────

export const GOOGLE_MAPS_API_KEY = Config.GOOGLE_MAPS_API_KEY || '';

export async function lookupAddress(lat: number, lng: number, signal?: AbortSignal): Promise<string> {
  if (!GOOGLE_MAPS_API_KEY) throw new Error('Google Maps is not configured');
  const url =
    `https://maps.googleapis.com/maps/api/geocode/json` +
    `?latlng=${lat},${lng}&language=hi&key=${GOOGLE_MAPS_API_KEY}`;
  const res = await fetch(url, {signal});
  if (!res.ok) throw new Error(`Address lookup failed: HTTP ${res.status}`);
  const data = await res.json();
  const address = data.results?.[0]?.formatted_address;
  if (data.status !== 'OK' || typeof address !== 'string' || !address.trim()) {
    throw new Error('Address lookup returned no valid address');
  }
  return address;
}

export async function reverseGeocode(lat: number, lng: number): Promise<string> {
  try {
    return await lookupAddress(lat, lng);
  } catch {
    console.warn('[Location] Address lookup unavailable');
    return `${lat.toFixed(4)}, ${lng.toFixed(4)}`;
  }
}
