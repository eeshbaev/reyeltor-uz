import AsyncStorage from '@react-native-async-storage/async-storage';
import { Image } from 'expo-image';
import { APPEARANCE_KEY, HAPTICS_KEY } from '@/lib/preferences';

/**
 * Settings that make the app feel the same after clearing: language, look, vibration, the
 * "onboarding done" flag, the device id and the notification permission note. The account
 * session is stored under a different (Supabase) key and is never touched here.
 */
const KEEP = new Set([
  '@reyeltor/language',
  '@reyeltor/onboarding_done',
  '@reyeltor/device_id',
  '@reyeltor/notif_permission',
  APPEARANCE_KEY,
  HAPTICS_KEY,
]);

/**
 * "Clear local data": drafts, saved filters, cached listings and rates, hints, favorites saved on
 * this device (guest) and cached photos. Nothing on the account or the server is deleted.
 */
export async function clearLocalData(): Promise<number> {
  const keys = (await AsyncStorage.getAllKeys()).filter((key) => key.startsWith('@reyeltor/') && !KEEP.has(key));
  if (keys.length) await AsyncStorage.multiRemove(keys);
  await Promise.all([Image.clearDiskCache().catch(() => false), Image.clearMemoryCache().catch(() => false)]);
  return keys.length;
}
