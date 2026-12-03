import AsyncStorage from '@react-native-async-storage/async-storage';
import { Appearance, Platform } from 'react-native';
import { setHapticsEnabled } from '@/lib/haptics';

export type AppearanceMode = 'system' | 'light' | 'dark';

export const APPEARANCE_KEY = '@reyeltor/appearance';
export const HAPTICS_KEY = '@reyeltor/haptics';
export const SAMPLE_LISTINGS_KEY = '@reyeltor/sample-listings';

function isAppearance(value: string | null): value is AppearanceMode {
  return value === 'system' || value === 'light' || value === 'dark';
}

/** Applies the choice to the whole app (every screen follows the system colour scheme hook). */
export function applyAppearance(mode: AppearanceMode): void {
  // Native only: the web build follows the browser's own colour scheme.
  if (Platform.OS === 'web' || typeof Appearance.setColorScheme !== 'function') return;
  try {
    Appearance.setColorScheme(mode === 'system' ? 'unspecified' : mode);
  } catch {
    // Keep the saved choice even if the system refuses the override.
  }
}

export async function readAppearance(): Promise<AppearanceMode> {
  const stored = await AsyncStorage.getItem(APPEARANCE_KEY).catch(() => null);
  return isAppearance(stored) ? stored : 'system';
}

export async function saveAppearance(mode: AppearanceMode): Promise<void> {
  applyAppearance(mode);
  await AsyncStorage.setItem(APPEARANCE_KEY, mode);
}

export async function readHaptics(): Promise<boolean> {
  return (await AsyncStorage.getItem(HAPTICS_KEY).catch(() => null)) !== 'off';
}

export async function saveHaptics(enabled: boolean): Promise<void> {
  setHapticsEnabled(enabled);
  await AsyncStorage.setItem(HAPTICS_KEY, enabled ? 'on' : 'off');
}

/** Sample ("Namuna") listings show how listings look until real ones fill the map. On unless turned off. */
export async function readSampleListings(): Promise<boolean> {
  return (await AsyncStorage.getItem(SAMPLE_LISTINGS_KEY).catch(() => null)) !== 'off';
}

export async function saveSampleListings(enabled: boolean): Promise<void> {
  await AsyncStorage.setItem(SAMPLE_LISTINGS_KEY, enabled ? 'on' : 'off');
}

/** Startup: restore the saved appearance and haptics choice. */
export async function initPreferences(): Promise<void> {
  applyAppearance(await readAppearance());
  setHapticsEnabled(await readHaptics());
}
