import {useCallback, useEffect, useState} from 'react';
import axios from 'axios';
import {ApiError, retryDeadline} from '../services/apiRequest';

export function useRetryDelay() {
  const [deadline, setDeadline] = useState(0);
  const delayRetry = useCallback((error: unknown) => {
    if (error instanceof ApiError && error.status === 429) {
      setDeadline(retryDeadline(error.retryAfter));
    } else if (axios.isAxiosError(error) && error.response?.status === 429) {
      setDeadline(retryDeadline(error.response.headers?.['retry-after']));
    }
  }, []);

  useEffect(() => {
    if (!deadline) return;
    const timer = setTimeout(() => setDeadline(0), deadline - Date.now());
    return () => clearTimeout(timer);
  }, [deadline]);

  return {waiting: deadline > Date.now(), delayRetry};
}
