import React from 'react';
import {ComingSoon} from '../../components/ComingSoon';
import JobsIcon from '../../assets/icons/jobsTab.svg';

export function JobsScreen() {
  return (
    <ComingSoon
      Icon={JobsIcon}
      heading="नई नौकरियां जल्द आ रही हैं!"
      description="जल्द ही आप यहाँ अपने इलाके में उपलब्ध नौकरियां देख सकेंगी और अपनी पसंद की जॉब के लिए आवेदन कर सकेंगी।"
    />
  );
}
