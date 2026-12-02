import * as Location from 'expo-location';
import * as Notifications from 'expo-notifications';

export interface PermissionStatus {
  notifications: boolean;
  location: boolean;
}

/** What the operating system says right now (not what the app last stored). */
export async function readPermissionStatus(): Promise<PermissionStatus> {
  const [notifications, location] = await Promise.all([
    Notifications.getPermissionsAsync().then((r) => r.granted).catch(() => false),
    Location.getForegroundPermissionsAsync().then((r) => r.granted).catch(() => false),
  ]);
  return { notifications, location };
}
