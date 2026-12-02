import { Platform, Share } from 'react-native';
import { PLAY_STORE_URL } from '@/lib/constants';

/** Public page that works for people without the app (until the App Store listing is live). */
const WEBSITE_URL = 'https://eeshbaev.github.io/reyeltor-uz/';

export function appShareUrl(): string {
  return Platform.OS === 'android' ? PLAY_STORE_URL : WEBSITE_URL;
}

/** System share sheet with the app link. Resolves false if it could not be opened. */
export async function shareApp(message: string): Promise<boolean> {
  try {
    await Share.share(Platform.OS === 'ios' ? { message, url: appShareUrl() } : { message: `${message}\n${appShareUrl()}` });
    return true;
  } catch {
    return false;
  }
}
