import React, {createContext, useCallback, useContext, useEffect, useRef, useState} from 'react';
import AsyncStorage from '@react-native-async-storage/async-storage';
import {DeviceEventEmitter, NativeModules, Platform} from 'react-native';
import {fetchVendorHome, logoutVendor} from '../services/authApi';
import {resolveProfileImage} from '../services/profileImage';
import type {NativeLocationModule} from '../services/location/types';
import {checkLocationAccess, type LocationAccess} from '../services/location/permissions';
import {addJobLocation} from '../services/jobLocationApi';
import {ACCESS_TOKEN_KEY, REFRESH_TOKEN_KEY, FORCE_SIGN_OUT_EVENT} from '../services/Axios';

type SignInDetails = {name?: string; location?: string; termsAccepted: boolean};
const TRACKING_STAGES = new Set(['Onboard', 'Not Available', 'Available', 'Engaged']);

type AuthContextType = {
  isLoggedIn: boolean;
  isLoading: boolean;
  hasSeenOnboarding: boolean;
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
  signIn: (accessToken: string, refreshToken: string, vendorId: string, mobile: string, details?: SignInDetails) => Promise<void>;
  updateVendorLocation: (location: string) => Promise<void>;
  saveJobLocation: (address: string, latitude: number, longitude: number) => Promise<void>;
  refreshLocationAccess: () => Promise<void>;
  setHasJobLocation: (val: boolean) => Promise<void>;
  signOut: () => Promise<void>;
  completeOnboarding: () => Promise<void>;
};

const AuthContext = createContext<AuthContextType>({
  isLoggedIn: false,
  isLoading: true,
  hasSeenOnboarding: false,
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
  updateVendorLocation: async () => {},
  saveJobLocation: async () => {},
  refreshLocationAccess: async () => {},
  setHasJobLocation: async () => {},
  signOut: async () => {},
  completeOnboarding: async () => {},
});

const STORAGE_KEYS = {
  VENDOR_ID: '@nannyapp_vendor_id',
  VENDOR_MOBILE: '@nannyapp_vendor_mobile',
  VENDOR_NAME: '@nannyapp_vendor_name',
  TERMS_ACCEPTED_BY: '@nannyapp_terms_accepted_by',
  VENDOR_LOCATION: '@nannyapp_vendor_location',
  HAS_LOCATION_PERMISSION: '@nannyapp_has_location_perm',
  HAS_JOB_LOCATION: '@nannyapp_has_job_location',
  ONBOARDING: '@nannyapp_onboarding_complete',
};

export function AuthProvider({children}: {children: React.ReactNode}) {
  const [isLoggedIn, setIsLoggedIn] = useState(false);
  const [isLoading, setIsLoading] = useState(true);
  const [hasSeenOnboarding, setHasSeenOnboarding] = useState(false);
  const [vendorId, setVendorId] = useState<string | null>(null);
  const [vendorMobile, setVendorMobile] = useState<string | null>(null);
  const [vendorName, setVendorName] = useState<string | null>(null);
  const [termsAccepted, setTermsAccepted] = useState(false);
  const [profileImageUrl, setProfileImageUrl] = useState<string | null>(null);
  const photo = useRef<{source: string; expiresAt: number} | null>(null);
  const homeVersion = useRef(0);
  const [vendorLocation, setVendorLocation] = useState<string | null>(null);
  const [hasJobLocation, setHasJobLocationState] = useState(false);
  const [locationAccess, setLocationAccess] = useState<LocationAccess | null>(null);
  const permissionVersion = useRef(0);
  const [verifiedTrackingVendor, setVerifiedTrackingVendor] = useState<string | null>(null);
  const requiresStage = Platform.OS === 'android' && !__DEV__;
  const trackingEligible = !requiresStage || (!!vendorId && verifiedTrackingVendor === vendorId);

  useEffect(() => {
    bootstrapAuth();
  }, []);

  // Removing the task destroys the React tree, not the signed-in session.
  const trackingDisabled = !isLoading && (!isLoggedIn || !vendorId || !trackingEligible ||
    (locationAccess !== null && locationAccess !== 'always'));
  useEffect(() => {
    if (Platform.OS !== 'android' || !trackingDisabled) return;
    const native: NativeLocationModule | undefined = NativeModules.NannyLocationModule;
    if (!native) return;
    native.stopForegroundService?.().catch(() => console.warn('[Location] Could not stop service'));
    native.removeAllGeofences().catch(() => console.warn('[Location] Could not remove shift fences'));
  }, [trackingDisabled]);

  async function bootstrapAuth() {
    try {
      const [accessToken, onboarding, storedVendorId, storedMobile, storedName, storedLocation, storedHasJobLoc, acceptedBy] = await Promise.all([
        AsyncStorage.getItem(ACCESS_TOKEN_KEY),
        AsyncStorage.getItem(STORAGE_KEYS.ONBOARDING),
        AsyncStorage.getItem(STORAGE_KEYS.VENDOR_ID),
        AsyncStorage.getItem(STORAGE_KEYS.VENDOR_MOBILE),
        AsyncStorage.getItem(STORAGE_KEYS.VENDOR_NAME),
        AsyncStorage.getItem(STORAGE_KEYS.VENDOR_LOCATION),
        AsyncStorage.getItem(STORAGE_KEYS.HAS_JOB_LOCATION),
        AsyncStorage.getItem(STORAGE_KEYS.TERMS_ACCEPTED_BY),
      ]);
      setIsLoggedIn(!!accessToken);
      setVendorId(storedVendorId);
      setVendorMobile(storedMobile);
      setVendorName(storedName || null);
      setTermsAccepted(!!accessToken && !!storedVendorId && storedVendorId === acceptedBy);
      setVendorLocation(storedLocation);
      setHasJobLocationState(storedHasJobLoc === 'true');
      setHasSeenOnboarding(onboarding === 'true' || !!accessToken);
      if (accessToken && onboarding !== 'true') {
        await AsyncStorage.setItem(STORAGE_KEYS.ONBOARDING, 'true');
      }
    } finally {
      setIsLoading(false);
    }
  }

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
      if (requiresStage && version === homeVersion.current) {
        setVerifiedTrackingVendor(null);
        console.warn('[Location] Unable to verify vendor stage; tracking disabled');
      }
      throw error;
    }
    if (version !== homeVersion.current) return home;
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

  async function signIn(accessToken: string, refreshToken: string, newVendorId: string, mobile: string, details?: SignInDetails) {
    const pairs: [string, string][] = [
      [ACCESS_TOKEN_KEY, accessToken],
      [REFRESH_TOKEN_KEY, refreshToken],
      [STORAGE_KEYS.VENDOR_ID, newVendorId],
      [STORAGE_KEYS.VENDOR_MOBILE, mobile],
      [STORAGE_KEYS.VENDOR_NAME, details?.name ?? ''],
      [STORAGE_KEYS.TERMS_ACCEPTED_BY, details?.termsAccepted ? newVendorId : ''],
      [STORAGE_KEYS.ONBOARDING, 'true'],
    ];
    if (details?.location) pairs.push([STORAGE_KEYS.VENDOR_LOCATION, details.location]);
    await AsyncStorage.multiSet(pairs);
    clearPhoto();
    setVerifiedTrackingVendor(null);
    setVendorId(newVendorId);
    setVendorMobile(mobile);
    setVendorName(details?.name || null);
    setTermsAccepted(details?.termsAccepted === true);
    setVendorLocation(details?.location || null);
    setHasSeenOnboarding(true);
    setIsLoggedIn(true);
  }

  const updateVendorLocation = useCallback(async (location: string) => {
    await AsyncStorage.setItem(STORAGE_KEYS.VENDOR_LOCATION, location);
    setVendorLocation(location);
  }, []);

  async function saveJobLocation(address: string, latitude: number, longitude: number) {
    if (!vendorId || !address.trim() || !Number.isFinite(latitude) || Math.abs(latitude) > 90 ||
        !Number.isFinite(longitude) || Math.abs(longitude) > 180) {
      throw new Error('A signed-in vendor and valid job location are required');
    }
    await addJobLocation({vendorId, latitude, longitude, address, locationType: 'HOME'});
    await AsyncStorage.multiSet([
      [STORAGE_KEYS.VENDOR_LOCATION, address],
      [STORAGE_KEYS.HAS_JOB_LOCATION, 'true'],
    ]);
    setVendorLocation(address);
    setHasJobLocationState(true);
  }

  const setHasJobLocation = useCallback(async (val: boolean) => {
    await AsyncStorage.setItem(STORAGE_KEYS.HAS_JOB_LOCATION, val ? 'true' : 'false');
    setHasJobLocationState(val);
  }, []);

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

  async function signOut() {
    const refreshToken = await AsyncStorage.getItem(REFRESH_TOKEN_KEY);
    if (refreshToken) {
      await logoutVendor(refreshToken);
    }
    await clearLocalState();
  }

  const clearLocalState = useCallback(async () => {
    await AsyncStorage.multiRemove([
      ACCESS_TOKEN_KEY,
      REFRESH_TOKEN_KEY,
      STORAGE_KEYS.VENDOR_ID,
      STORAGE_KEYS.VENDOR_MOBILE,
      STORAGE_KEYS.VENDOR_NAME,
      STORAGE_KEYS.TERMS_ACCEPTED_BY,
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
    setVendorLocation(null);
    setHasJobLocationState(false);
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
        locationAccess,
        trackingEligible,
        hasJobLocation,
        vendorId,
        vendorMobile,
        vendorName,
        termsAccepted,
        profileImageUrl,
        loadVendorHome,
        vendorLocation,
        signIn,
        updateVendorLocation,
        saveJobLocation,
        refreshLocationAccess,
        setHasJobLocation,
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
