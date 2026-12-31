import {ApiError} from './apiRequest';

export function signupError(error: unknown, message: string): string {
  if (error instanceof ApiError) {
    if (error.code === 'NETWORK') return 'नेटवर्क एरर। इंटरनेट चेक करके फिर कोशिश करें।';
    if (error.code === 'INVALID_DATA') {
      console.warn('[Signup]', error.message);
      return 'सर्वर से सही जानकारी नहीं मिली। फिर कोशिश करें।';
    }
    if (error.message.trim() && error.message !== 'Request failed') return error.message;
    if (error.code === 'INVALID_OTP') return 'गलत OTP। नंबर चेक करके फिर कोशिश करें।';
    if (error.code === 'OTP_EXPIRED') return 'OTP एक्सपायर हो गया है। नया OTP मंगाएँ।';
    if (error.status === 429) return 'थोड़ी देर बाद फिर कोशिश करें।';
    if (error.status === 409) return 'आपकी जानकारी बदल गई है। सेव किए गए जवाब चेक करें।';
  }
  return message;
}
