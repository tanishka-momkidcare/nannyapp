import {useEffect, useState} from 'react';
import {AccessibilityInfo} from 'react-native';

export function useReducedMotion() {
  const [reduced, setReduced] = useState(true);

  useEffect(() => {
    let active = true;
    let preferenceChanged = false;
    const subscription = AccessibilityInfo.addEventListener('reduceMotionChanged', enabled => {
      preferenceChanged = true;
      setReduced(enabled);
    });
    AccessibilityInfo.isReduceMotionEnabled()
      .then(enabled => {
        if (active && !preferenceChanged) setReduced(enabled);
      })
      .catch(error => console.warn('Could not read reduce motion setting:', error));
    return () => {
      active = false;
      subscription.remove();
    };
  }, []);

  return reduced;
}
