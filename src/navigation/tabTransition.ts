import {Easing} from 'react-native';
import type {BottomTabNavigationOptions} from '@react-navigation/bottom-tabs';

/**
 * The new tab fades in over the old one, with no movement. The old one stays solid
 * underneath, so the background never shows through (the built-in fade flashes).
 */
export const tabTransition: Pick<BottomTabNavigationOptions, 'transitionSpec' | 'sceneStyleInterpolator'> = {
  transitionSpec: {animation: 'timing', config: {duration: 150, easing: Easing.out(Easing.cubic)}},
  sceneStyleInterpolator: ({current}) => ({
    sceneStyle: {
      opacity: current.progress.interpolate({
        inputRange: [-1, -0.75, -0.5, 0, 0.5, 0.75, 1],
        outputRange: [0, 0.7, 0.94, 1, 0.94, 0.7, 0],
      }),
    },
  }),
};
