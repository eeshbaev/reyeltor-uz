import * as Haptics from 'expo-haptics';
import { Platform } from 'react-native';

let enabled = true;

/** Settings → Vibration feedback. Set at startup and when the person changes it. */
export function setHapticsEnabled(value: boolean): void {
  enabled = value;
}

function canUseHaptics(): boolean {
  return enabled && Platform.OS !== 'web';
}

export function hapticLight(): void {
  if (!canUseHaptics()) return;
  void Haptics.impactAsync(Haptics.ImpactFeedbackStyle.Light);
}

export function hapticMedium(): void {
  if (!canUseHaptics()) return;
  void Haptics.impactAsync(Haptics.ImpactFeedbackStyle.Medium);
}

export function hapticSuccess(): void {
  if (!canUseHaptics()) return;
  void Haptics.notificationAsync(Haptics.NotificationFeedbackType.Success);
}
