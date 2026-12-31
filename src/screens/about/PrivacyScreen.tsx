import React from 'react';
import {Text, View} from 'react-native';
import caregiver from '../../assets/about/about-caregiver.png';
import Person from '../../assets/icons/user-outline.svg';
import Shield from '../../assets/icons/shield-check.svg';
import Pin from '../../assets/icons/pin.svg';
import Heart from '../../assets/icons/heart.svg';
import {FontSizes} from '../../constants';
import policy from '../../content/privacyPolicy.json';
import {useReducedMotion} from '../../hooks/useReducedMotion';
import {InfoScreen, useMuted} from './blocks';
import {Banner, DetailPoint, Details, Heading, Help, Tiles, s, usePanelColors} from './InfoPanels';

const icons = [Person, Shield, Pin, Heart];
const summary = policy.summary.map((title, index) => ({title, Icon: icons[index]}));

export function PrivacyScreen() {
  const {tint, ink} = usePanelColors();
  const muted = useMuted();
  const reduceMotion = useReducedMotion();
  return (
    <InfoScreen title="प्राइवेसी पॉलिसी">
      <Banner title="आपकी जानकारी" text="हम कौन-सी जानकारी लेते हैं और क्यों, छोटे में।" image={caregiver} />
      <Heading>मुख्य बातें</Heading>
      <Tiles items={summary} />
      <Heading>पूरी जानकारी</Heading>
      <View style={[s.list, {backgroundColor: tint}]}>
        {policy.sections.map(({title, points}, index) => (
          <Details key={title} title={title} first={index === 0} reduceMotion={reduceMotion}>
            {points.map(({text, ref}) => (
              <DetailPoint key={text}>
                <Text style={[s.paragraph, {color: ink}]}>
                  {text} <Text style={{color: muted, fontSize: FontSizes.xs2}}>({ref})</Text>
                </Text>
              </DetailPoint>
            ))}
          </Details>
        ))}
      </View>
      <Text style={[s.note, {color: muted}]}>यह नीति आपके सेवा प्रदाता अनुबंध पर आधारित है।</Text>
      <Help />
    </InfoScreen>
  );
}
