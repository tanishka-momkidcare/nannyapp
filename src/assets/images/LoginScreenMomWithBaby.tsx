import React from 'react';
import {Image} from 'react-native';
import loginMomWithBaby from '../loginMomWithBaby.webp';

interface Props {
  width?: number;
  height?: number;
}

export function LoginScreenMomWithBaby({width = 200, height = 200}: Props) {
  return <Image source={loginMomWithBaby} resizeMode="contain" resizeMethod="resize" style={{width, height}} />;
}
