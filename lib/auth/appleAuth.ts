import * as AppleAuthentication from 'expo-apple-authentication';
import { supabase } from '@/lib/supabase';

/**
 * Off for the first App Store submission: accounts are the app's own (phone + password, Telegram
 * only verifies the phone). Turn on if App Review asks for it under guideline 4.8, and also
 * restore `"usesAppleSignIn": true` (ios) and the "expo-apple-authentication" plugin in app.json,
 * enable Sign in with Apple on the App ID, and enable the Apple provider in Supabase.
 */
export const APPLE_SIGN_IN_ENABLED = false;

/**
 * Native Sign in with Apple, exchanged for a Supabase session. Resolves quietly when the person
 * cancels; throws on any real failure. Apple only sends the name on the first sign-in, so it is
 * saved to the account then.
 */
export async function signInWithApple(): Promise<void> {
  let credential: AppleAuthentication.AppleAuthenticationCredential;
  try {
    credential = await AppleAuthentication.signInAsync({
      requestedScopes: [
        AppleAuthentication.AppleAuthenticationScope.FULL_NAME,
        AppleAuthentication.AppleAuthenticationScope.EMAIL,
      ],
    });
  } catch (error) {
    if ((error as { code?: string }).code === 'ERR_REQUEST_CANCELED') return;
    throw error;
  }
  if (!credential.identityToken) throw new Error('apple_no_token');

  const { error } = await supabase.auth.signInWithIdToken({ provider: 'apple', token: credential.identityToken });
  if (error) throw error;

  const fullName = [credential.fullName?.givenName, credential.fullName?.familyName].filter(Boolean).join(' ').trim();
  if (fullName) {
    await supabase.auth.updateUser({ data: { full_name: fullName } }).catch(() => undefined);
    const { data } = await supabase.auth.getUser();
    if (data.user?.id) {
      await supabase.from('users').update({ full_name: fullName }).eq('id', data.user.id).then(() => undefined, () => undefined);
    }
  }
}
