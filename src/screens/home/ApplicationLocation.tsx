import React, {useState} from 'react';
import {Modal} from 'react-native';
import {EditLocationScreen} from '../profile/EditLocationScreen';
import {JobLocationSetupScreen} from './JobLocationSetupScreen';
import {LocationFeature} from './LocationFeature';

export function ApplicationLocation({onClose}: {onClose: () => void}) {
  const [searching, setSearching] = useState(false);
  const back = () => setSearching(false);
  return (
    <Modal visible onRequestClose={searching ? back : onClose}>
      <LocationFeature onBack={onClose}>
        {searching
          ? <EditLocationScreen onBack={back} />
          : <JobLocationSetupScreen onBack={onClose} onSearch={() => setSearching(true)} />}
      </LocationFeature>
    </Modal>
  );
}
