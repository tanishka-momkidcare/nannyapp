import React from 'react';
import {TextInput} from 'react-native-web';

export function GooglePlacesAutocomplete({placeholder}) {
  return (
    <TextInput
      editable={false}
      placeholder={`${placeholder ?? 'Search'} (phone app only)`}
      style={{height: 44, paddingHorizontal: 12, backgroundColor: '#fff', borderRadius: 8}}
    />
  );
}
