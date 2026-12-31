import React, {createContext, useCallback, useContext, useEffect, useRef, useState} from 'react';
import AsyncStorage from '@react-native-async-storage/async-storage';
import {DeviceEventEmitter, NativeModules, Platform} from 'react-native';
import {fetchVendorHome, logoutVendor} from '../services/authApi';
import {resolveProfileImage} from '../services/profileImage';
import type {NativeLocationModule} from '../services/location/types';
import {checkLocationAccess, type LocationAccess} from '../services/location/permissions';
import {addJobLocation} from '../services/jobLocationApi';
import {fetchSignupProgress, saveOnboarding, saveSignupStep, type OnboardingAnswers, type SignupProgress} from '../services/onboardingApi';
import {isRecord} from '../services/apiRequest';
import {signupError} from '../services/signupError';
import {useRetryDelay} from '../hooks/useRetryDelay';
import {ACCESS_TOKEN_KEY, REFRESH_TOKEN_KEY, FORCE_SIGN_OUT_EVENT} from '../services/Axios';

type SignInDetails = {name?: string; termsAccepted: boolean; onboardingProgress: SignupProgress | null};
type SignupLocation = OnboardingAnswers['location'];
const pendingLocationKey = (id: string) => `@nannyapp_pending_signup_location:${id}`;
const TRACKING_STAGES = new Set(['Onboard', 'Not Available', 'Available', 'Engaged']);

async function readPendingLocation(id: string): Promise<SignupLocation | null> {
  const raw = await AsyncStorage.getItem(pendingLocationKey(id));
  if (raw === null) return null;
  const location: unknown = JSON.parse(raw);
  if (!isRecord(location) || typeof location.address !== 'string' ||
      typeof location.latitude !== 'number' || typeof location.longitude !== 'number') {
    throw new Error('Invalid pending signup location');
  }
  return {address: location.address, latitude: location.latitude, longitude: location.longitude};
}

type AuthContextType = {
  isLoggedIn: boolean;
  isLoading: boolean;
  hasSeenOnboarding: boolean;
  needsSignup: boolean;
  signupProgress: SignupProgress | null;
  restoreError: string;
  restoreWaiting: boolean;
  restoreSignup: () => Promise<SignupProgress | null | undefined>;
  retrySignupLocation?: () => Promise<void>;
  saveStep: typeof saveSignupStep;
  locationActivated: boolean;
  activateLocation: () => Promise<void>;
  locationAccess: LocationAccess | null;
  trackingEligible: boolean;
  hasJobLocation: boolean;
  vendorId: string | null;
  vendorMobile: string | null;
  vendorName: string | null;
  termsAccepted: boolean;
  profileImageUrl: string | null;
  loadVendorHome: typeof fetchVendorHome;
  vendorLocation: string | null;
  signIn: (accessToken: string, refreshToken: string, vendorId: string, mobile: string, details: SignInDetails) => Promise<void>;
  completeSignup: (answers: OnboardingAnswers) => Promise<void>;
  saveJobLocation: (address: string, latitude: number, longitude: number) => Promise<void>;
  refreshLocationAccess: () => Promise<void>;
  signOut: () => Promise<void>;
  completeOnboarding: () => Promise<void>;
};

const AuthContext = createContext<AuthContextType>({
  isLoggedIn: false,
  isLoading: true,
  hasSeenOnboarding: false,
  needsSignup: false,
  signupProgress: null,
  restoreError: '',
  restoreWaiting: false,
  restoreSignup: async () => undefined,
  saveStep: saveSignupStep,
  locationActivated: false,
  activateLocation: async () => {},
  locationAccess: null,
  trackingEligible: false,
  hasJobLocation: false,
  vendorId: null,
  vendorMobile: null,
  vendorName: null,
  termsAccepted: false,
  profileImageUrl: null,
  loadVendorHome: fetchVendorHome,
  vendorLocation: null,
  signIn: async () => {},
  completeSignup: async () => {},
  saveJobLocation: async () => {},
  refreshLocationAccess: async () => {},
  signOut: async () => {},
  completeOnboarding: async () => {},
});

const STORAGE_KEYS = {
  VENDOR_ID: '@nannyapp_vendor_id',
  VENDOR_MOBILE: '@nannyapp_vendor_mobile',
  VENDOR_NAME: '@nannyapp_vendor_name',
  TERMS_ACCEPTED_BY: '@nannyapp_terms_accepted_by',
  LOCATION_ACTIVATED_BY: '@nannyapp_location_activated_by',
  VENDOR_LOCATION: '@nannyapp_vendor_location',
  HAS_LOCATION_PERMISSION: '@nannyapp_has_location_perm',
  HAS_JOB_LOCATION: '@nannyapp_has_job_location',
  ONBOARDING: '@nannyapp_onboarding_complete',
};

export function AuthProvider({children}: {children: React.ReactNode}) {
  const [isLoggedIn, setIsLoggedIn] = useState(false);
  const [isLoading, setIsLoading] = useState(true);
  const [hasSeenOnboarding, setHasSeenOnboarding] = useState(false);
  const [signupProgress, setSignupProgress] = useState<SignupProgress | null>(null);
  const [pendingLocation, setPendingLocation] = useState<SignupLocation | null>(null);
  const savingLocation = useRef<number | null>(null);
  const [restoreError, setRestoreError] = useState('');
  const {waiting: restoreWaiting, delayRetry} = useRetryDelay();
  const [locationActivated, setLocationActivated] = useState(false);
  const needsSignup = signupProgress !== null;
  const sessionVersion = useRef(0);
  const [vendorId, setVendorId] = useState<string | null>(null);
  const [vendorMobile, setVendorMobile] = useState<string | null>(null);
  const [vendorName, setVendorName] = useState<string | null>(null);
  const [termsAccepted, setTermsAccepted] = useState(false);
  const [profileImageUrl, setProfileImageUrl] = useState<string | null>(null);
  const photo = useRef<{source: string; expiresAt: number} | null>(null);
  const homeVersion = useRef(0);
  const [vendorLocation, setVendorLocation] = useState<string | null>(null);
  const [locationAccess, setLocationAccess] = useState<LocationAccess | null>(null);
  const permissionVersion = useRef(0);
  const [verifiedTrackingVendor, setVerifiedTrackingVendor] = useState<string | null>(null);
  const requiresStage = Platform.OS === 'android' && !__DEV__;
  const trackingEligible = !requiresStage || (!!vendorId && verifiedTrackingVendor === vendorId);

  // Removing the task destroys the React tree, not the signed-in session.
  const trackingDisabled = !isLoading && (!isLoggedIn || !vendorId || !trackingEligible || !locationActivated ||
    needsSignup || !!restoreError || !!pendingLocation ||
    (locationAccess !== null && locationAccess !== 'always'));
  useEffect(() => {
    if (Platform.OS !== 'android' || !trackingDisabled) return;
    const native: NativeLocationModule | undefined = NativeModules.NannyLocationModule;
    if (!native) return;
    native.stopForegroundService?.().catch(() => console.warn('[Location] Could not stop service'));
    native.removeAllGeofences().catch(() => console.warn('[Location] Could not remove shift fences'));
  }, [trackingDisabled]);

  const restoreSignup = useCallback(async (id: string) => {
    const version = sessionVersion.current;
    try {
      const progress = await fetchSignupProgress();
      const pending = progress ? null : await readPendingLocation(id);
      if (version !== sessionVersion.current) return;
      setPendingLocation(pending);
      setSignupProgress(progress);
      setRestoreError('');
      return progress;
    } catch (error) {
      if (version === sessionVersion.current) {
        delayRetry(error);
        setRestoreError(signupError(error, 'आपकी जानकारी लोड नहीं हुई। फिर कोशिश करें।'));
      }
    }
  }, [delayRetry]);

  const bootstrapAuth = useCallback(async () => {
    try {
      const stored = await AsyncStorage.multiGet([
        ACCESS_TOKEN_KEY, STORAGE_KEYS.ONBOARDING, STORAGE_KEYS.VENDOR_ID, STORAGE_KEYS.VENDOR_MOBILE,
        STORAGE_KEYS.VENDOR_NAME, STORAGE_KEYS.TERMS_ACCEPTED_BY, STORAGE_KEYS.LOCATION_ACTIVATED_BY,
      ]);
      const [accessToken, onboarding, storedVendorId, storedMobile, storedName, acceptedBy, activatedBy] =
        stored.map(([, value]) => value);
      if (accessToken && !storedVendorId?.trim()) {
        console.warn('[Auth] Missing vendor ID; verify the mobile number again');
        await AsyncStorage.multiRemove([ACCESS_TOKEN_KEY, REFRESH_TOKEN_KEY]);
        setHasSeenOnboarding(true);
        return;
      }
      setIsLoggedIn(!!accessToken);
      setVendorId(storedVendorId);
      setVendorMobile(storedMobile);
      setVendorName(storedName || null);
      setTermsAccepted(!!accessToken && !!storedVendorId && storedVendorId === acceptedBy);
      setLocationActivated(!!accessToken && !!storedVendorId && storedVendorId === activatedBy);
      setHasSeenOnboarding(onboarding === 'true' || !!accessToken);
      if (accessToken && onboarding !== 'true') {
        await AsyncStorage.setItem(STORAGE_KEYS.ONBOARDING, 'true');
      }
      if (accessToken && storedVendorId) await restoreSignup(storedVendorId);
    } finally {
      setIsLoading(false);
    }
  }, [restoreSignup]);

  useEffect(() => {
    bootstrapAuth();
  }, [bootstrapAuth]);

  const clearPhoto = useCallback(() => {
    homeVersion.current++;
    photo.current = null;
    setProfileImageUrl(null);
  }, []);

  const loadVendorHome = useCallback(async () => {
    const version = ++homeVersion.current;
    let home;
    try {
      home = await fetchVendorHome();
      if (home.vendor.id !== vendorId) throw new Error('Home vendor does not match the signed-in account');
    } catch (error) {
      if (version === homeVersion.current) {
        setVendorLocation(null);
        if (requiresStage) {
          setVerifiedTrackingVendor(null);
          console.warn('[Location] Unable to verify vendor stage; tracking disabled');
        }
      }
      throw error;
    }
    if (version !== homeVersion.current) return home;
    const savedLocation = home.primaryLocation?.isActive === true
      ? home.primaryLocation
      : home.secondaryLocations.find(location => location.isActive === true);
    setVendorLocation(savedLocation ? savedLocation.address : null);
    if (requiresStage) {
      const {stage} = home.vendor;
      if (typeof stage !== 'string' || !stage.trim()) {
        console.warn('[Location] Expected a non-empty vendor.stage from the Home API; tracking disabled');
      }
      setVerifiedTrackingVendor(TRACKING_STAGES.has(stage) ? vendorId : null);
    }
    const source = home.vendor.profileImage;
    if (source === null) {
      clearPhoto();
    } else if (typeof source !== 'string' || !source.trim()) {
      clearPhoto();
      console.warn('[Profile] Expected vendor.profileImage to be a non-empty string or null');
    } else if (photo.current?.source !== source || photo.current.expiresAt <= Date.now()) {
      // Share one in-flight lookup and its signed URL across all three screens.
      if (photo.current?.source !== source) setProfileImageUrl(null);
      const request = {source, expiresAt: Infinity};
      photo.current = request;
      resolveProfileImage(source).then(image => {
        if (photo.current !== request) return;
        request.expiresAt = image.expiresAt;
        setProfileImageUrl(image.uri);
      }).catch(() => {
        if (photo.current !== request) return;
        photo.current = null;
        setProfileImageUrl(null);
        console.warn('[Profile] Could not resolve vendor.profileImage');
      });
    }
    return home;
  }, [vendorId, clearPhoto, requiresStage]);

  async function signIn(accessToken: string, refreshToken: string, newVendorId: string, mobile: string, details: SignInDetails) {
    const pending = details.onboardingProgress ? null : await readPendingLocation(newVendorId);
    sessionVersion.current++;
    await AsyncStorage.multiSet([
      [ACCESS_TOKEN_KEY, accessToken],
      [REFRESH_TOKEN_KEY, refreshToken],
      [STORAGE_KEYS.VENDOR_ID, newVendorId],
      [STORAGE_KEYS.VENDOR_MOBILE, mobile],
      [STORAGE_KEYS.VENDOR_NAME, details.name ?? ''],
      [STORAGE_KEYS.TERMS_ACCEPTED_BY, details.termsAccepted ? newVendorId : ''],
      [STORAGE_KEYS.LOCATION_ACTIVATED_BY, ''],
      [STORAGE_KEYS.ONBOARDING, 'true'],
    ]);
    clearPhoto();
    setVerifiedTrackingVendor(null);
    setVendorId(newVendorId);
    setVendorMobile(mobile);
    setVendorName(details.name || null);
    setTermsAccepted(details.termsAccepted);
    setSignupProgress(details.onboardingProgress);
    setPendingLocation(pending);
    setRestoreError('');
    setLocationActivated(false);
    permissionVersion.current++;
    setLocationAccess(null);
    setVendorLocation(null);
    setHasSeenOnboarding(true);
    setIsLoggedIn(true);
  }

  const saveStep: typeof saveSignupStep = async update => {
    if (!vendorId || !needsSignup) throw new Error('No signup pending for this session');
    const version = sessionVersion.current;
    const progress = await saveSignupStep(update);
    if (version === sessionVersion.current) setSignupProgress(progress);
    return progress;
  };

  async function completeSignup(answers: OnboardingAnswers) {
    if (!vendorId || !needsSignup) throw new Error('No signup pending for this session');
    const version = sessionVersion.current;
    await saveOnboarding(answers);
    if (version !== sessionVersion.current) return;
    setVendorName(answers.fullName);
    await finishSignupLocation(answers.location, answers.fullName);
  }

  async function finishSignupLocation(location: SignupLocation, name?: string) {
    const version = sessionVersion.current;
    if (!vendorId || savingLocation.current === version) return;
    const key = pendingLocationKey(vendorId);
    savingLocation.current = version;
    try {
      if (name) {
        await AsyncStorage.multiSet([[STORAGE_KEYS.VENDOR_NAME, name], [key, JSON.stringify(location)]]);
      } else {
        await AsyncStorage.setItem(key, JSON.stringify(location));
      }
      if (version !== sessionVersion.current) return;
      const {address, latitude, longitude} = location;
      // A lost POST response may already have created this area.
      let confirmed = false;
      if (pendingLocation) {
        const home = await fetchVendorHome();
        if (version !== sessionVersion.current) return;
        if (home.vendor.id !== vendorId) throw new Error('Home vendor does not match the signed-in account');
        confirmed = [home.primaryLocation, ...home.secondaryLocations].some(area =>
          area?.isActive === true && area.locationType === 'HOME' && area.address === address &&
          area.latitude === latitude && area.longitude === longitude);
      }
      if (!confirmed) await saveJobLocation(address, latitude, longitude);
      if (version !== sessionVersion.current) return;
      await AsyncStorage.removeItem(key);
      if (version !== sessionVersion.current) return;
      if (confirmed) setVendorLocation(address);
      setPendingLocation(null);
    } catch (error) {
      if (version !== sessionVersion.current) return;
      delayRetry(error);
      setPendingLocation(location);
      console.warn('[JobLocation] Could not confirm signup job location');
    } finally {
      if (savingLocation.current === version) savingLocation.current = null;
      if (version === sessionVersion.current) setSignupProgress(null);
    }
  }

  async function saveJobLocation(address: string, latitude: number, longitude: number) {
    if (!vendorId || !address.trim() || !Number.isFinite(latitude) || Math.abs(latitude) > 90 ||
        !Number.isFinite(longitude) || Math.abs(longitude) > 180) {
      throw new Error('A signed-in vendor and valid job location are required');
    }
    const version = sessionVersion.current;
    const [saved] = await addJobLocation({vendorId, latitude, longitude, address, locationType: 'HOME'});
    if (sessionVersion.current !== version) return;
    // Some save responses acknowledge only the record ID.
    if (saved.isActive === undefined) {
      const home = await fetchVendorHome();
      if (sessionVersion.current !== version) return;
      const area = [home.primaryLocation, ...home.secondaryLocations].find(location => location?.id === saved._id);
      if (home.vendor.id !== vendorId || area?.isActive !== true) throw new Error('Could not confirm active job area');
    } else if (saved.isActive !== true) {
      throw new Error('Saved job area is not active');
    }
    homeVersion.current++;
    setVendorLocation(address);
  }

  const refreshLocationAccess = useCallback(async () => {
    // The permission dialog can trigger an app resume before its request resolves.
    const version = ++permissionVersion.current;
    try {
      const access = await checkLocationAccess();
      if (version === permissionVersion.current) setLocationAccess(access);
    } catch {
      console.warn('[Location] Cannot verify location permission');
      if (version === permissionVersion.current) setLocationAccess('none');
    }
  }, []);

  const activateLocation = useCallback(async () => {
    if (!vendorId || needsSignup || restoreError || pendingLocation) throw new Error('Location requires completed signup');
    const version = sessionVersion.current;
    await AsyncStorage.setItem(STORAGE_KEYS.LOCATION_ACTIVATED_BY, vendorId);
    if (version === sessionVersion.current) setLocationActivated(true);
  }, [vendorId, needsSignup, restoreError, pendingLocation]);

  async function signOut() {
    const refreshToken = await AsyncStorage.getItem(REFRESH_TOKEN_KEY);
    if (refreshToken) {
      await logoutVendor(refreshToken);
    }
    await clearLocalState();
  }

  const clearLocalState = useCallback(async () => {
    sessionVersion.current++;
    await AsyncStorage.multiRemove([
      ACCESS_TOKEN_KEY,
      REFRESH_TOKEN_KEY,
      STORAGE_KEYS.VENDOR_ID,
      STORAGE_KEYS.VENDOR_MOBILE,
      STORAGE_KEYS.VENDOR_NAME,
      STORAGE_KEYS.TERMS_ACCEPTED_BY,
      STORAGE_KEYS.LOCATION_ACTIVATED_BY,
      STORAGE_KEYS.VENDOR_LOCATION,
      STORAGE_KEYS.HAS_LOCATION_PERMISSION,
      STORAGE_KEYS.HAS_JOB_LOCATION,
    ]);
    clearPhoto();
    setVerifiedTrackingVendor(null);
    setVendorId(null);
    setVendorMobile(null);
    setVendorName(null);
    setTermsAccepted(false);
    setSignupProgress(null);
    setPendingLocation(null);
    setRestoreError('');
    setLocationActivated(false);
    setVendorLocation(null);
    permissionVersion.current++;
    setLocationAccess(null);
    setIsLoggedIn(false);
  }, [clearPhoto]);

  useEffect(() => {
    const sub = DeviceEventEmitter.addListener(FORCE_SIGN_OUT_EVENT, () => {
      void clearLocalState();
    });
    return () => sub.remove();
  }, [clearLocalState]);

  async function completeOnboarding() {
    await AsyncStorage.setItem(STORAGE_KEYS.ONBOARDING, 'true');
    setHasSeenOnboarding(true);
  }

  return (
    <AuthContext.Provider
      value={{
        isLoggedIn,
        isLoading,
        hasSeenOnboarding,
        needsSignup,
        signupProgress,
        restoreError,
        restoreWaiting,
        restoreSignup: () => {
          if (!vendorId) throw new Error('No signed-in vendor to restore');
          return restoreSignup(vendorId);
        },
        retrySignupLocation: pendingLocation ? () => finishSignupLocation(pendingLocation) : undefined,
        saveStep,
        locationActivated,
        activateLocation,
        locationAccess,
        trackingEligible,
        hasJobLocation: !!vendorLocation?.trim(),
        vendorId,
        vendorMobile,
        vendorName,
        termsAccepted,
        profileImageUrl,
        loadVendorHome,
        vendorLocation,
        signIn,
        completeSignup,
        saveJobLocation,
        refreshLocationAccess,
        signOut,
        completeOnboarding,
      }}>
      {children}
    </AuthContext.Provider>
  );
}

export function useAuth() {
  return useContext(AuthContext);
}
