import React from 'react';
import {View} from 'react-native-web';

export default function LinearGradient({
  colors,
  locations,
  useAngle,
  angle = 45,
  start = {x: 0.5, y: 0},
  end = {x: 0.5, y: 1},
  style,
  ...props
}) {
  const direction = useAngle ? angle : (Math.atan2(end.x - start.x, start.y - end.y) * 180) / Math.PI;
  const stops = colors.map((color, i) => (locations ? `${color} ${locations[i] * 100}%` : color));
  return (
    <View {...props} style={[style, {backgroundImage: `linear-gradient(${direction}deg, ${stops.join(', ')})`}]} />
  );
}
