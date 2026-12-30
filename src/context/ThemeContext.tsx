import React, {createContext, useContext, useDeferredValue, useEffect, useLayoutEffect, useMemo, useRef, useState} from 'react';
import {Animated, Easing, StyleSheet, useColorScheme} from 'react-native';
import AsyncStorage from '@react-native-async-storage/async-storage';
import {Colors, type ThemeColors} from '../constants';
import {useReducedMotion} from '../hooks/useReducedMotion';

type ThemeMode = 'light' | 'dark' | 'system';

type ThemePreference = {
  themeMode: ThemeMode;
  setThemeMode: (mode: ThemeMode) => void;
};

const STORAGE_KEY = '@nannyapp_theme_mode';

const lightTheme = {colors: Colors.light, isDark: false};
const darkTheme = {colors: Colors.dark, isDark: true};
const ThemeContext = createContext<{colors: ThemeColors; isDark: boolean}>(lightTheme);
const ThemePreferenceContext = createContext<ThemePreference>({
  themeMode: 'light',
  setThemeMode: () => {},
});

function ThemeFade() {
  const {isDark} = useTheme();
  const reduceMotion = useReducedMotion();
  const previousDark = useRef(isDark);
  const opacity = useRef(new Animated.Value(0)).current;

  useLayoutEffect(() => {
    const changed = previousDark.current !== isDark;
    previousDark.current = isDark;
    if (!changed || reduceMotion) return;

    opacity.setValue(0.6);
    const fade = Animated.timing(opacity, {
      toValue: 0,
      duration: 200,
      easing: Easing.out(Easing.cubic),
      useNativeDriver: true,
      isInteraction: false,
    });
    fade.start();
    return () => {
      fade.stop();
      opacity.setValue(0);
    };
  }, [isDark, opacity, reduceMotion]);

  if (reduceMotion) return null;
  const backgroundColor = isDark ? Colors.light.background : Colors.dark.background;
  return <Animated.View pointerEvents="none" style={[StyleSheet.absoluteFill, {backgroundColor, opacity}]} />;
}

export function ThemeProvider({children}: {children: React.ReactNode}) {
  const systemScheme = useColorScheme();
  const [preference, setPreference] = useState<ThemeMode | null>(null);
  const themeMode = preference ?? 'light';

  useEffect(() => {
    AsyncStorage.getItem(STORAGE_KEY).then(stored => {
      const initial = stored === 'system' || stored === 'dark' ? stored : 'light';
      setPreference(current => current ?? initial);
    }).catch(() => {
      console.warn('[Theme] Could not load saved preference');
      setPreference(current => current ?? 'light');
    });
  }, []);

  const selection = useMemo<ThemePreference>(() => ({
    themeMode,
    setThemeMode(mode) {
      if (mode === themeMode) return;
      setPreference(mode);
      AsyncStorage.setItem(STORAGE_KEY, mode)
        .catch(() => console.warn('[Theme] Could not save preference'));
    },
  }), [themeMode]);

  // Let the selector respond before repainting screens, and skip repaints for identical palettes.
  const isDark = themeMode === 'dark' || (themeMode === 'system' && systemScheme === 'dark');
  const palette = useDeferredValue(preference === null ? null : isDark ? darkTheme : lightTheme);

  return (
    <ThemePreferenceContext.Provider value={selection}>
      <ThemeContext.Provider value={palette ?? lightTheme}>
        {children}
        {palette && <ThemeFade />}
      </ThemeContext.Provider>
    </ThemePreferenceContext.Provider>
  );
}

export function useTheme() {
  return useContext(ThemeContext);
}

export function useThemePreference() {
  return useContext(ThemePreferenceContext);
}
