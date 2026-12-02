import Constants from 'expo-constants';
import * as Device from 'expo-device';
import { Platform } from 'react-native';

export const APP_NAME = 'Reyeltor-uz';

export function appVersion(): string {
  return Constants.expoConfig?.version ?? '';
}

/** Store build number: Android versionCode / iOS buildNumber from the app config. */
export function appBuild(): string {
  const config = Constants.expoConfig;
  const value = Platform.OS === 'ios' ? config?.ios?.buildNumber : config?.android?.versionCode;
  return value != null ? String(value) : '';
}

/**
 * Technical details added to a problem report. Only the app, the operating system and the device
 * model: never the account, listings, passwords, tokens or anything the person typed elsewhere.
 */
export function diagnosticsLines(language: string): string[] {
  return [
    `App: ${APP_NAME} ${appVersion()} (build ${appBuild() || '?'})`,
    `System: ${Platform.OS === 'ios' ? 'iOS' : Platform.OS === 'android' ? 'Android' : Platform.OS} ${String(Platform.Version)}`,
    `Device: ${[Device.manufacturer, Device.modelName].filter(Boolean).join(' ') || 'unknown'}`,
    `Language: ${language}`,
  ];
}
