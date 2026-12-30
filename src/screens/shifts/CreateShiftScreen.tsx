/**
 * CreateShiftScreen — Create a new shift with map-based client location.
 *
 * Features:
 *  - Google Places Autocomplete search
 *  - Current location button
 *  - Interactive map with draggable marker
 *  - Geofence radius visualization
 *  - Duration picker
 *  - Creates shift via POST /api/v1/location/shifts
 */

import React, {useCallback, useEffect, useRef, useState} from 'react';
import {
  Alert,
  Keyboard,
  Platform,
  StatusBar,
  StyleSheet,
  Text,
  TouchableOpacity,
  View,
} from 'react-native';
import {SafeAreaView} from 'react-native-safe-area-context';
import {useNavigation} from '@react-navigation/native';
import MapView, {Circle, Marker, PROVIDER_GOOGLE, Region} from 'react-native-maps';
import {GooglePlacesAutocomplete} from 'react-native-google-places-autocomplete';
import {getCurrentPosition} from '../../services/location/currentPosition';
import {isApproximateOnly} from '../../services/location/permissions';
import Svg, {Path} from 'react-native-svg';
import {useAuth, useTheme} from '../../context';
import {ScreenHeader} from '../../components/ScreenHeader';
import {Button} from '../../components/Button';
import {useLocationTrackingContext} from '../../context/LocationTrackingContext';
import {GOOGLE_MAPS_API_KEY, reverseGeocode, config1} from '../../constants/config';
import {FontSizes, Spacing, scaleLineHeight} from '../../constants';
import Axios from '../../services/Axios';
import {addJobLocation} from '../../services/jobLocationApi';

const DURATION_OPTIONS = [
  {label: '2 hrs', hours: 2},
  {label: '4 hrs', hours: 4},
  {label: '6 hrs', hours: 6},
  {label: '8 hrs', hours: 8},
  {label: '10 hrs', hours: 10},
  {label: '12 hrs', hours: 12},
];

const RADIUS_OPTIONS = [100, 150, 200, 300, 500];

// Icons
function LocateIcon({color}: {color: string}) {
  return (
    <Svg width={20} height={20} viewBox="0 0 24 24" fill="none">
      <Path d="M12 2v2m0 16v2M2 12h2m16 0h2" stroke={color} strokeWidth={2} strokeLinecap="round" />
      <Path d="M12 8a4 4 0 100 8 4 4 0 000-8z" stroke={color} strokeWidth={2} />
    </Svg>
  );
}

function SearchIcon({color}: {color: string}) {
  return (
    <Svg width={18} height={18} viewBox="0 0 24 24" fill="none">
      <Path d="M21 21l-4.35-4.35M11 19a8 8 0 100-16 8 8 0 000 16z" stroke={color} strokeWidth={2} strokeLinecap="round" />
    </Svg>
  );
}

export function CreateShiftScreen() {
  const {colors, isDark} = useTheme();
  const {vendorId, locationAccess, trackingEligible} = useAuth();
  const {startShift} = useLocationTrackingContext();
  const navigation = useNavigation();
  const mapRef = useRef<MapView>(null);

  const [selectedLocation, setSelectedLocation] = useState<{
    latitude: number;
    longitude: number;
    address: string;
  } | null>(null);
  const [durationHours, setDurationHours] = useState(8);
  const [geofenceRadius, setGeofenceRadius] = useState(150);
  const [submitting, setSubmitting] = useState(false);
  const [initialRegion, setInitialRegion] = useState<Region>({
    latitude: 28.6139,
    longitude: 77.209,
    latitudeDelta: 0.02,
    longitudeDelta: 0.02,
  });

  // Get current location on mount
  useEffect(() => {
    getCurrentPosition().then(({coords}) => {
      const region = {
        latitude: coords.latitude,
        longitude: coords.longitude,
        latitudeDelta: 0.01,
        longitudeDelta: 0.01,
      };
      setInitialRegion(region);
    }).catch(() => console.warn('[Shift] Initial map position unavailable'));
  }, []);

  const goToCurrentLocation = useCallback(async () => {
    try {
      const {coords: {latitude, longitude}} = await getCurrentPosition(true);
      mapRef.current?.animateToRegion({
        latitude, longitude, latitudeDelta: 0.005, longitudeDelta: 0.005,
      }, 500);
      const address = await reverseGeocode(latitude, longitude);
      setSelectedLocation({latitude, longitude, address});
    } catch (error) {
      Alert.alert('Location Error', error instanceof Error ? error.message : 'Location unavailable');
    }
  }, []);

  const onMapPress = useCallback(async (e: {nativeEvent: {coordinate: {latitude: number; longitude: number}}}) => {
    const {latitude, longitude} = e.nativeEvent.coordinate;
    const address = await reverseGeocode(latitude, longitude);
    setSelectedLocation({latitude, longitude, address});
  }, []);

  const onMarkerDragEnd = useCallback(async (e: {nativeEvent: {coordinate: {latitude: number; longitude: number}}}) => {
    const {latitude, longitude} = e.nativeEvent.coordinate;
    const address = await reverseGeocode(latitude, longitude);
    setSelectedLocation({latitude, longitude, address});
  }, []);

  async function handleCreateShift() {
    if (!vendorId) {
      Alert.alert('Error', 'Please log in first');
      return;
    }
    if (!selectedLocation) {
      Alert.alert('Error', 'Please select a client location on the map');
      return;
    }
    if (!trackingEligible) {
      Alert.alert('शिफ्ट शुरू नहीं हो सकती', 'इस खाते के लिए अभी लोकेशन ट्रैकिंग उपलब्ध नहीं है।');
      return;
    }
    if (locationAccess !== 'always') {
      Alert.alert('शिफ्ट के लिए लोकेशन चालू करें', isApproximateOnly(locationAccess)
        ? 'फ़ोन की सेटिंग्स में Momkidcare खोलें। अनुमतियाँ → लोकेशन में “हमेशा अनुमति दें” चुनें और “Use precise location” का बटन चालू करें।'
        : 'होम पर लोकेशन के नीचे “हमेशा अनुमति दें” वाला संदेश दबाएँ और दिए गए कदम पूरे करें।');
      return;
    }

    setSubmitting(true);
    try {
      // Save job location record
      const [jobLocation] = await addJobLocation({
        vendorId,
        latitude: selectedLocation.latitude,
        longitude: selectedLocation.longitude,
        address: selectedLocation.address,
        locationType: 'HOME',
      });

      const {data} = await Axios.post(`${config1.API_HOST}/api/v1/location/shifts`, {
        nannyId: vendorId,
        clientLatitude: selectedLocation.latitude,
        clientLongitude: selectedLocation.longitude,
        clientAddress: selectedLocation.address,
        jobLocationId: jobLocation._id,
        geofenceRadius,
        durationHours,
      });

      if (!data.success) {
        throw new Error(data.message || 'Failed to create shift');
      }

      // Start tracking for this shift
      await startShift({
        shiftId: data.shift.shiftId,
        nannyId: data.shift.nannyId,
        clientId: data.shift.clientId,
        clientLocation: {
          latitude: selectedLocation.latitude,
          longitude: selectedLocation.longitude,
          address: selectedLocation.address,
        },
        geofenceRadius: data.shift.geofenceRadius,
        startTime: data.shift.startTime,
        endTime: data.shift.endTime,
      });

      Alert.alert(
        'Shift Created! ✓',
        `Location: ${selectedLocation.address}\nDuration: ${durationHours} hours\nGeofence: ${geofenceRadius}m\n\nTracking started automatically.`,
        [{text: 'OK', onPress: () => navigation.goBack()}],
      );
    } catch (err: any) {
      Alert.alert('Error', err.message);
    } finally {
      setSubmitting(false);
    }
  }

  const mapStyle = isDark
    ? [
        {elementType: 'geometry', stylers: [{color: '#242f3e'}]},
        {elementType: 'labels.text.stroke', stylers: [{color: '#242f3e'}]},
        {elementType: 'labels.text.fill', stylers: [{color: '#746855'}]},
        {featureType: 'road', elementType: 'geometry', stylers: [{color: '#38414e'}]},
        {featureType: 'water', elementType: 'geometry', stylers: [{color: '#17263c'}]},
      ]
    : undefined;

  return (
    <SafeAreaView style={[st.container, {backgroundColor: colors.background}]} edges={['top']}>
      <StatusBar barStyle={isDark ? 'light-content' : 'dark-content'} />

      {/* Header */}
      <ScreenHeader title="नई शिफ्ट बनाएं" />

      {/* Map */}
      <View style={st.mapContainer}>
        <MapView
          ref={mapRef}
          style={st.map}
          provider={PROVIDER_GOOGLE}
          initialRegion={initialRegion}
          onPress={onMapPress}
          showsUserLocation
          showsMyLocationButton={false}
          customMapStyle={mapStyle}>
          {selectedLocation && (
            <>
              <Marker
                coordinate={selectedLocation}
                draggable
                onDragEnd={onMarkerDragEnd}
                title="Client Location"
                description={selectedLocation.address}
              />
              <Circle
                center={selectedLocation}
                radius={geofenceRadius}
                fillColor="rgba(27,127,246,0.15)"
                strokeColor="rgba(27,127,246,0.5)"
                strokeWidth={2}
              />
            </>
          )}
        </MapView>

        {/* Search Bar Overlay */}
        <View style={st.searchOverlay}>
          <GooglePlacesAutocomplete
            placeholder="Search location..."
            onPress={(data, details) => {
              if (details?.geometry?.location) {
                const {lat, lng} = details.geometry.location;
                const address = data.description;
                setSelectedLocation({latitude: lat, longitude: lng, address});
                mapRef.current?.animateToRegion({
                  latitude: lat,
                  longitude: lng,
                  latitudeDelta: 0.005,
                  longitudeDelta: 0.005,
                }, 500);
                Keyboard.dismiss();
              }
            }}
            query={{key: GOOGLE_MAPS_API_KEY, language: 'hi', components: 'country:in'}}
            fetchDetails
            enablePoweredByContainer={false}
            debounce={300}
            minLength={2}
            nearbyPlacesAPI="GooglePlacesSearch"
            styles={{
              container: {flex: 0},
              textInputContainer: {
                backgroundColor: 'transparent',
              },
              textInput: {
                height: 44,
                borderRadius: 12,
                backgroundColor: colors.card,
                color: colors.text,
                fontSize: FontSizes.body,
                paddingLeft: 40,
                borderWidth: 1,
                borderColor: colors.border,
                ...Platform.select({
                  ios: {shadowColor: '#000', shadowOffset: {width: 0, height: 2}, shadowOpacity: 0.1, shadowRadius: 4},
                  android: {elevation: 4},
                }),
              },
              row: {
                backgroundColor: colors.card,
                padding: 12,
              },
              description: {color: colors.text, fontSize: FontSizes.sm2},
              separator: {backgroundColor: colors.border},
              listView: {
                backgroundColor: colors.card,
                borderRadius: 12,
                marginTop: 4,
                ...Platform.select({
                  ios: {shadowColor: '#000', shadowOffset: {width: 0, height: 2}, shadowOpacity: 0.15, shadowRadius: 6},
                  android: {elevation: 6},
                }),
              },
            }}
            renderLeftButton={() => (
              <View style={st.searchIconWrap}>
                <SearchIcon color={colors.textSecondary} />
              </View>
            )}
          />
        </View>

        {/* Current Location Button */}
        <TouchableOpacity
          style={[st.locateBtn, {backgroundColor: colors.card}]}
          onPress={goToCurrentLocation}
          activeOpacity={0.8}>
          <LocateIcon color={colors.iconBlue} />
        </TouchableOpacity>

        {/* Selected Location Info */}
        {selectedLocation && (
          <View style={[st.locationInfo, {backgroundColor: `${colors.card}EE`}]}>
            <Text style={[st.locationAddr, {color: colors.text}]} numberOfLines={2}>
              {selectedLocation.address}
            </Text>
            <Text style={[st.locationCoord, {color: colors.textSecondary}]}>
              {selectedLocation.latitude.toFixed(6)}, {selectedLocation.longitude.toFixed(6)}
            </Text>
          </View>
        )}
      </View>

      {/* Bottom Sheet — Settings */}
      <View style={[st.sheet, {backgroundColor: colors.background}]}>
        {/* Duration */}
        <Text style={[st.label, {color: colors.text}]}>Duration</Text>
        <View style={st.chipRow}>
          {DURATION_OPTIONS.map(opt => (
            <TouchableOpacity
              key={opt.hours}
              style={[
                st.chip,
                {
                  backgroundColor: durationHours === opt.hours ? colors.primary : (isDark ? colors.surface : colors.divider),
                  borderColor: durationHours === opt.hours ? colors.primary : colors.border,
                },
              ]}
              onPress={() => setDurationHours(opt.hours)}>
              <Text style={[st.chipText, {color: durationHours === opt.hours ? colors.textInverse : colors.text}]}>
                {opt.label}
              </Text>
            </TouchableOpacity>
          ))}
        </View>

        {/* Geofence Radius */}
        <Text style={[st.label, {color: colors.text}]}>Geofence Radius</Text>
        <View style={st.chipRow}>
          {RADIUS_OPTIONS.map(r => (
            <TouchableOpacity
              key={r}
              style={[
                st.chip,
                {
                  backgroundColor: geofenceRadius === r ? colors.primary : (isDark ? colors.surface : colors.divider),
                  borderColor: geofenceRadius === r ? colors.primary : colors.border,
                },
              ]}
              onPress={() => setGeofenceRadius(r)}>
              <Text style={[st.chipText, {color: geofenceRadius === r ? colors.textInverse : colors.text}]}>
                {r}m
              </Text>
            </TouchableOpacity>
          ))}
        </View>

        {/* Create Button */}
        <Button
          label={submitting ? 'Creating...' : 'शिफ्ट बनाएं और ट्रैकिंग शुरू करें'}
          block
          disabled={!selectedLocation || submitting}
          style={st.createBtn}
          onPress={handleCreateShift}
        />
      </View>
    </SafeAreaView>
  );
}

const st = StyleSheet.create({
  container: {flex: 1},
  mapContainer: {flex: 1, position: 'relative'},
  map: {...StyleSheet.absoluteFillObject},
  searchOverlay: {
    position: 'absolute',
    top: 12,
    left: Spacing.lg,
    right: Spacing.lg,
    zIndex: 5,
  },
  searchIconWrap: {
    position: 'absolute',
    left: 12,
    top: 13,
    zIndex: 2,
  },
  locateBtn: {
    position: 'absolute',
    right: Spacing.lg,
    bottom: 12,
    width: 44,
    height: 44,
    borderRadius: 22,
    alignItems: 'center',
    justifyContent: 'center',
    ...Platform.select({
      ios: {shadowColor: '#000', shadowOffset: {width: 0, height: 2}, shadowOpacity: 0.2, shadowRadius: 4},
      android: {elevation: 4},
    }),
  },
  locationInfo: {
    position: 'absolute',
    bottom: 12,
    left: Spacing.lg,
    right: Spacing.lg + 52,
    padding: 10,
    borderRadius: 10,
    ...Platform.select({
      ios: {shadowColor: '#000', shadowOffset: {width: 0, height: 1}, shadowOpacity: 0.1, shadowRadius: 3},
      android: {elevation: 3},
    }),
  },
  locationAddr: {fontSize: FontSizes.sm2, fontWeight: '600', lineHeight: scaleLineHeight(18)},
  locationCoord: {fontSize: FontSizes.xs, marginTop: 2, fontFamily: Platform.OS === 'ios' ? 'Menlo' : 'monospace'},
  sheet: {
    paddingHorizontal: Spacing.lg,
    paddingTop: 14,
    paddingBottom: Platform.OS === 'ios' ? 24 : 16,
    borderTopLeftRadius: 20,
    borderTopRightRadius: 20,
    ...Platform.select({
      ios: {shadowColor: '#000', shadowOffset: {width: 0, height: -3}, shadowOpacity: 0.1, shadowRadius: 6},
      android: {elevation: 8},
    }),
  },
  label: {fontSize: FontSizes.sm2, fontWeight: '700', marginBottom: 8},
  chipRow: {flexDirection: 'row', flexWrap: 'wrap', gap: 8, marginBottom: 14},
  chip: {
    paddingHorizontal: 14,
    paddingVertical: 8,
    borderRadius: 20,
    borderWidth: 1,
  },
  chipText: {fontSize: FontSizes.sm2, fontWeight: '600'},
  createBtn: {
    marginTop: 4,
  },
});
