import React from 'react';
import {ComingSoon} from '../../components/ComingSoon';
import CourseIcon from '../../assets/icons/courseTab.svg';

export function CourseScreen() {
  return (
    <ComingSoon
      Icon={CourseIcon}
      heading="नए कोर्स जल्द आ रहे हैं!"
      description="हम आपके लिए बेहतरीन स्किल ट्रेनिंग और सर्टिफिकेशन कोर्स तैयार कर रहे हैं। यहाँ आपको जल्द ही नए कोर्स देखने को मिलेंगे।"
    />
  );
}
