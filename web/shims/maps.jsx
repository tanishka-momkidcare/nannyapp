import React, {forwardRef, useImperativeHandle} from 'react';
import {Text, View} from 'react-native-web';

const MapView = forwardRef(function MapView({style}, ref) {
  useImperativeHandle(ref, () => ({animateToRegion: () => {}}));
  return (
    <View style={[style, {alignItems: 'center', justifyContent: 'center', backgroundColor: '#E8EFF9'}]}>
      <Text>Map is available on the phone app</Text>
    </View>
  );
});

export default MapView;
export const Marker = () => null;
export const Circle = () => null;
export const PROVIDER_GOOGLE = 'google';
