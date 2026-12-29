import axios from 'axios';
import {config2} from '../constants/config';
import {OFFICE} from '../content/about';

type ProfileImage = {uri: string; expiresAt: number};

export async function resolveProfileImage(source: string): Promise<ProfileImage> {
  const path = source.trim();
  if (!path) throw new Error('Expected a non-empty vendor.profileImage or null');

  const blob = path.match(/^https?:\/\/[^/]+\.blob\.core\.windows\.net\/[^/]+\/([^?#]+)/i);
  if (!blob && /^https?:\/\//i.test(path)) {
    return {uri: path, expiresAt: Infinity};
  }
  const media = path.match(/^\/?(?:public\/)?(img\/media\/[^?#]+)/);
  if (media) return {uri: `${OFFICE.web}/${media[1]}`, expiresAt: Infinity};
  if (!blob && /^(?:[a-z][\w+.-]*:|\/\/)/i.test(path)) {
    throw new Error('Unsupported vendor.profileImage format');
  }

  // VMS signs the decoded blob key, not its container or a previous SAS query.
  // Use the plain client so the mobile bearer token stays on the mobile API.
  const {data} = await axios.get<{url?: {url?: string; expiresAt?: string}}>(
    `${config2.VMS_API_HOST}/api/media/signed-url`,
    {params: {path: blob ? decodeURIComponent(blob[1]) : path}, timeout: 10_000},
  );
  const signed = data?.url;
  const expiresAt = typeof signed?.expiresAt === 'string' ? Date.parse(signed.expiresAt) : NaN;
  if (typeof signed?.url !== 'string' || !/^https:\/\//i.test(signed.url) ||
      !Number.isFinite(expiresAt) || expiresAt <= Date.now()) {
    throw new Error('Invalid or expired VMS profile image response');
  }
  return {uri: signed.url, expiresAt: expiresAt - 30_000};
}
