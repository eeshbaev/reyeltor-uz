import { Linking } from 'react-native';
import { SUPPORT_CONTACT_EMAIL } from '@/lib/constants';

/**
 * Opens the email app with a draft to support. Resolves false when no email app could be opened
 * (callers show the copy fallback). True only means the draft opened: nothing is sent until the
 * person presses send in their email app.
 */
export async function openSupportEmail(subject: string, body: string): Promise<boolean> {
  const url = `mailto:${SUPPORT_CONTACT_EMAIL}?subject=${encodeURIComponent(subject)}&body=${encodeURIComponent(body)}`;
  try {
    await Linking.openURL(url);
    return true;
  } catch {
    return false;
  }
}
