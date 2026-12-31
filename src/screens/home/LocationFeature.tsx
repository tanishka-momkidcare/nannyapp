import React, {useEffect, useState} from 'react';
import {ActivityIndicator, Platform, StyleSheet, Text, View} from 'react-native';
import {Button} from '../../components/Button';
import {ScreenHeader} from '../../components/ScreenHeader';
import {ScreenWrapper} from '../../components/ScreenWrapper';
import {useAuth, useTheme} from '../../context';
import {LocationPermissionScreen} from './LocationPermissionScreen';

export function LocationFeature({children, onBack}: {children: React.ReactNode; onBack?: () => void}) {
  const {locationActivated, locationAccess, activateLocation, refreshLocationAccess} = useAuth();
  const {colors} = useTheme();
  const [failed, setFailed] = useState(false);

  useEffect(() => {
    if (failed) return;
    if (!locationActivated) {
      activateLocation().catch(() => setFailed(true));
    } else if (Platform.OS !== 'android') {
      refreshLocationAccess();
    }
  }, [activateLocation, locationActivated, refreshLocationAccess, failed]);

  if (failed || !locationActivated || locationAccess === null) {
    return (
      <ScreenWrapper>
        <ScreenHeader title="लोकेशन" onBack={onBack} />
        <View style={styles.loading}>
          {failed ? (
            <>
              <Text accessibilityRole="alert" style={{color: colors.text}}>लोकेशन चालू नहीं हुई।</Text>
              <Button label="फिर कोशिश करें" onPress={() => setFailed(false)} />
            </>
          ) : <ActivityIndicator color={colors.primary} />}
        </View>
      </ScreenWrapper>
    );
  }
  if (locationAccess === 'none') return <LocationPermissionScreen onBack={onBack} />;
  return <>{children}</>;
}

const styles = StyleSheet.create({
  loading: {flex: 1, alignItems: 'center', justifyContent: 'center', gap: 16},
});
