import React from 'react';
import {Text} from 'react-native-web';
import glyphs from 'react-native-vector-icons/glyphmaps/Ionicons.json';
import fontUrl from 'react-native-vector-icons/Fonts/Ionicons.ttf?url';

const style = document.createElement('style');
style.textContent = `@font-face { font-family: Ionicons; src: url(${fontUrl}); }`;
document.head.appendChild(style);

export default function Ionicons({name, size = 12, color, style: extra}) {
  return (
    <Text style={[{fontFamily: 'Ionicons', fontSize: size, color}, extra]}>
      {String.fromCodePoint(glyphs[name])}
    </Text>
  );
}
