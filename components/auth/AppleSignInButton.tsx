import { useEffect, useState } from 'react';
import * as AppleAuthentication from 'expo-apple-authentication';
import { useTranslation } from 'react-i18next';
import { Platform, StyleSheet, View } from 'react-native';
import { Text } from '@/components/ui/Text';
import { APPLE_SIGN_IN_ENABLED, signInWithApple } from '@/lib/auth/appleAuth';
import { radius } from '@/lib/design/radius';
import { useTheme } from '@/lib/theme';

/** Sign in with Apple (App Store guideline 4.8). iOS only; renders nothing elsewhere. */
export function AppleSignInButton() {
  const { t } = useTranslation();
  const theme = useTheme();
  const [available, setAvailable] = useState(false);
  const [error, setError] = useState('');

  useEffect(() => {
    if (!APPLE_SIGN_IN_ENABLED || Platform.OS !== 'ios') return;
    void AppleAuthentication.isAvailableAsync().then(setAvailable).catch(() => setAvailable(false));
  }, []);

  if (!available) return null;

  return (
    <View style={styles.wrap}>
      <AppleAuthentication.AppleAuthenticationButton
        buttonType={AppleAuthentication.AppleAuthenticationButtonType.CONTINUE}
        buttonStyle={
          theme.isDark
            ? AppleAuthentication.AppleAuthenticationButtonStyle.WHITE
            : AppleAuthentication.AppleAuthenticationButtonStyle.BLACK
        }
        cornerRadius={radius.md}
        style={styles.button}
        onPress={() => {
          setError('');
          signInWithApple().catch(() => setError(t('telegramAuth.failed')));
        }}
      />
      {error ? <Text style={{ color: theme.colors.danger }}>{error}</Text> : null}
    </View>
  );
}

const styles = StyleSheet.create({
  wrap: { gap: 8 },
  button: { height: 52, width: '100%' },
});
