import React, {useState} from 'react';
import {Image, StyleSheet} from 'react-native';
import {useAuth} from '../context';
import {BorderRadius} from '../constants';

export function ProfilePhoto({children}: {children: React.ReactNode}) {
  const {profileImageUrl} = useAuth();
  const [failedUrl, setFailedUrl] = useState<string | null>(null);
  if (!profileImageUrl || failedUrl === profileImageUrl) return <>{children}</>;

  return (
    <Image
      key={profileImageUrl}
      source={{uri: profileImageUrl}}
      accessibilityLabel="प्रोफाइल फोटो"
      resizeMode="cover"
      style={styles.image}
      onError={() => {
        setFailedUrl(profileImageUrl);
        console.warn('[Profile] Could not display the profile photo');
      }}
    />
  );
}

const styles = StyleSheet.create({
  image: {width: '100%', height: '100%', borderRadius: BorderRadius.pill},
});
