import React from 'react';
import {View} from 'react-native-web';

export function BlurView({style, blurAmount = 10, children}) {
  return (
    <View style={[style, {backdropFilter: `blur(${blurAmount}px)`, borderRadius: 'inherit'}]}>
      {children}
    </View>
  );
}
