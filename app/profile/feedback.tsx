import { useMemo, useState } from 'react';
import * as Clipboard from 'expo-clipboard';
import { Stack, useLocalSearchParams } from 'expo-router';
import { useTranslation } from 'react-i18next';
import { StyleSheet, View } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { StackScreenHeader } from '@/components/navigation/StackScreenHeader';
import { AppText } from '@/components/ui/AppText';
import { Button } from '@/components/ui/Button';
import { ScrollView } from '@/components/ui/GestureScrollView';
import { TextField } from '@/components/ui/TextField';
import { showToast } from '@/components/ui/Toast';
import { SUPPORT_CONTACT_EMAIL } from '@/lib/constants';
import { openSupportEmail } from '@/lib/contact/supportEmail';
import { radius } from '@/lib/design/radius';
import { spacing } from '@/lib/design/spacing';
import { useContentColumn } from '@/lib/design/windowClass';
import { APP_NAME, appBuild, appVersion, diagnosticsLines } from '@/lib/support/diagnostics';
import { useTheme } from '@/lib/theme';

type Kind = 'problem' | 'suggestion' | 'contact';
const MAX_LENGTH = 2000;

function parseKind(value: string | string[] | undefined): Kind {
  const raw = Array.isArray(value) ? value[0] : value;
  return raw === 'suggestion' || raw === 'contact' ? raw : 'problem';
}

/**
 * One simple email composer for "Report a problem", "Suggest an improvement" and "Contact support".
 * It opens the person's email app with the text ready; if none can be opened, the same text can
 * be copied. Nothing is sent from here, so the screen never says that a report was sent.
 */
export default function FeedbackScreen() {
  const { t, i18n } = useTranslation();
  const theme = useTheme();
  const insets = useSafeAreaInsets();
  const column = useContentColumn();
  const kind = parseKind(useLocalSearchParams<{ kind?: string }>().kind);
  const [message, setMessage] = useState('');
  const [noMailApp, setNoMailApp] = useState(false);

  const subject = t(`support.${kind}Subject`, { app: APP_NAME });
  const info = useMemo(
    () => (kind === 'problem' ? diagnosticsLines(i18n.language) : [`App: ${APP_NAME} ${appVersion()} (build ${appBuild() || '?'})`]),
    [kind, i18n.language],
  );
  const body = `${message.trim()}\n\n—\n${info.join('\n')}`;
  const canSend = kind === 'contact' || message.trim().length >= 10;

  const openEmail = async () => {
    const opened = await openSupportEmail(subject, body);
    setNoMailApp(!opened);
  };

  const copyReport = async () => {
    try {
      await Clipboard.setStringAsync(`${SUPPORT_CONTACT_EMAIL}\n${subject}\n\n${body}`);
      showToast({ tone: 'success', message: t('support.copied') });
    } catch {
      showToast({ tone: 'error', message: t('support.copyFailed') });
    }
  };

  return (
    <View style={[styles.screen, { backgroundColor: theme.colors.background }]}>
      <Stack.Screen options={{ headerShown: false }} />
      <StackScreenHeader title={t(`support.${kind}Title`)} backHref="/profile/settings" />
      <ScrollView
        keyboardShouldPersistTaps="handled"
        contentContainerStyle={[{ padding: spacing.lg, paddingBottom: insets.bottom + spacing.xxl, gap: spacing.md }, column]}
      >
        <AppText variant="body" color="secondary">
          {t(`support.${kind}Intro`)}
        </AppText>
        <TextField
          value={message}
          onChangeText={(text) => setMessage(text.slice(0, MAX_LENGTH))}
          placeholder={t(`support.${kind}Placeholder`)}
          multiline
          textAlignVertical="top"
          style={styles.input}
          helperText={kind === 'contact' ? undefined : t('support.minLength')}
        />
        <View style={[styles.box, { borderColor: theme.colors.border, backgroundColor: theme.colors.surface }]}>
          <AppText variant="label">{t('support.includedTitle')}</AppText>
          {info.map((line) => (
            <AppText key={line} variant="caption" color="secondary">
              {line}
            </AppText>
          ))}
          <AppText variant="caption" color="tertiary" style={styles.note}>
            {t('support.privacyNote')}
          </AppText>
        </View>
        {noMailApp ? (
          <View style={[styles.box, { borderColor: theme.colors.danger, backgroundColor: theme.colors.surface }]}>
            <AppText variant="body">{t('support.noMailApp', { email: SUPPORT_CONTACT_EMAIL })}</AppText>
          </View>
        ) : null}
        <Button label={t('support.openEmail')} onPress={() => void openEmail()} disabled={!canSend} />
        <Button label={t('support.copy')} variant="secondary" onPress={() => void copyReport()} disabled={!canSend} />
        <AppText variant="caption" color="tertiary" style={styles.center}>
          {t('support.notSentYet')}
        </AppText>
        {kind === 'problem' ? (
          <AppText variant="caption" color="tertiary" style={styles.center}>
            {t('support.screenshotHint')}
          </AppText>
        ) : null}
      </ScrollView>
    </View>
  );
}

const styles = StyleSheet.create({
  screen: { flex: 1 },
  input: { minHeight: 140, textAlignVertical: 'top' },
  box: { borderWidth: 1, borderRadius: radius.md, padding: spacing.md, gap: 2 },
  note: { marginTop: spacing.xs },
  center: { textAlign: 'center' },
});
