import { useCallback, useEffect, useState } from 'react';
import { Ionicons } from '@expo/vector-icons';
import { Stack, useFocusEffect, useRouter } from 'expo-router';
import { useTranslation } from 'react-i18next';
import { Alert, AppState, Linking, Platform, StyleSheet, Switch, View } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { StackScreenHeader } from '@/components/navigation/StackScreenHeader';
import { NotificationPreferencesSection } from '@/components/profile/NotificationPreferencesSection';
import { ProfileMenuRow } from '@/components/profile/ProfileMenuRow';
import { ActionMenu } from '@/components/ui/ActionMenu';
import { AppText } from '@/components/ui/AppText';
import { Chip } from '@/components/ui/Chip';
import { ScrollView } from '@/components/ui/GestureScrollView';
import { showToast } from '@/components/ui/Toast';
import { LANGUAGE_LABELS, SUPPORTED_LANGUAGES, type SupportedLanguage } from '@/lib/constants';
import { useAuth } from '@/lib/context/AuthContext';
import { useListingsCache } from '@/lib/context/ListingsContext';
import { radius } from '@/lib/design/radius';
import { spacing } from '@/lib/design/spacing';
import { useContentColumn } from '@/lib/design/windowClass';
import { showActionError } from '@/lib/error/actionError';
import { rateFromSettings } from '@/lib/growth/ratingPrompt';
import { changeLanguage } from '@/lib/i18n';
import { readPermissionStatus, type PermissionStatus } from '@/lib/permissions/status';
import { type AppearanceMode, readAppearance, readHaptics, saveAppearance, saveHaptics } from '@/lib/preferences';
import { exportMyData } from '@/lib/profile/exportData';
import { shareApp } from '@/lib/share/shareApp';
import { clearLocalData } from '@/lib/storage/clearLocalData';
import { appBuild, appVersion } from '@/lib/support/diagnostics';
import { useTheme } from '@/lib/theme';

function Group({ title, children }: { title: string; children: React.ReactNode }) {
  const theme = useTheme();
  return (
    <View style={styles.group}>
      <AppText variant="label" color="secondary" style={styles.groupTitle}>
        {title}
      </AppText>
      <View style={[styles.card, { backgroundColor: theme.colors.surfaceElevated, borderColor: theme.colors.border }]}>
        {children}
      </View>
    </View>
  );
}

function Value({ text }: { text: string }) {
  return (
    <AppText variant="caption" color="secondary">
      {text}
    </AppText>
  );
}

/** Everything the person can change or find, in one place. Works signed in or as a guest. */
export default function SettingsScreen() {
  const { t, i18n } = useTranslation();
  const theme = useTheme();
  const router = useRouter();
  const insets = useSafeAreaInsets();
  const column = useContentColumn();
  const { session, deleteAllUserData } = useAuth();
  const [langOpen, setLangOpen] = useState(false);
  const [appearance, setAppearance] = useState<AppearanceMode>('system');
  const [haptics, setHaptics] = useState(true);
  const { showSamples, setShowSamples } = useListingsCache();
  const [permissions, setPermissions] = useState<PermissionStatus | null>(null);
  const [exporting, setExporting] = useState(false);
  const [deleting, setDeleting] = useState(false);

  useEffect(() => {
    void readAppearance().then(setAppearance);
    void readHaptics().then(setHaptics);
  }, []);

  const refreshPermissions = useCallback(() => {
    void readPermissionStatus().then(setPermissions);
  }, []);
  useFocusEffect(refreshPermissions);
  useEffect(() => {
    const sub = AppState.addEventListener('change', (state) => {
      if (state === 'active') refreshPermissions();
    });
    return () => sub.remove();
  }, [refreshPermissions]);

  const language = (SUPPORTED_LANGUAGES.find((l) => l === i18n.language.split('-')[0]) ?? 'en') as SupportedLanguage;

  const openSystemSettings = () => {
    Linking.openSettings().catch(() => showToast({ tone: 'error', message: t('settings.openSettingsFailed') }));
  };

  const handleExport = async () => {
    if (!session?.user?.id || exporting) return;
    setExporting(true);
    try {
      const result = await exportMyData(session.user.id);
      if (result === 'unavailable') showToast({ tone: 'error', message: t('profile.exportUnavailable') });
    } catch (error) {
      showActionError(t, 'exportData', error);
    } finally {
      setExporting(false);
    }
  };

  const handleClearLocal = () => {
    Alert.alert(t('settings.clearLocalTitle'), t('settings.clearLocalBody'), [
      { text: t('common.cancel'), style: 'cancel' },
      {
        text: t('settings.clearLocalConfirm'),
        style: 'destructive',
        onPress: () => {
          clearLocalData()
            .then(() => Alert.alert(t('settings.clearLocalDone'), t('settings.clearLocalDoneBody')))
            .catch(() => Alert.alert(t('common.error'), t('settings.clearLocalFailed')));
        },
      },
    ]);
  };

  const handleDelete = () => {
    Alert.alert(t('profile.deleteDataTitle'), t('profile.deleteDataWarning'), [
      { text: t('common.cancel'), style: 'cancel' },
      {
        text: t('profile.deleteDataConfirm'),
        style: 'destructive',
        onPress: async () => {
          setDeleting(true);
          try {
            await deleteAllUserData();
            Alert.alert(t('profile.deleteDataSuccess'), t('profile.deleteDataSuccessMessage'));
            router.replace('/auth/welcome');
          } catch {
            setDeleting(false);
            Alert.alert(t('common.error'), t('profile.deleteDataError'));
          }
        },
      },
    ]);
  };

  const handleShare = async () => {
    const ok = await shareApp(t('settings.shareMessage'));
    if (!ok) showToast({ tone: 'error', message: t('settings.shareFailed') });
  };

  const pickAppearance = (mode: AppearanceMode) => {
    setAppearance(mode);
    void saveAppearance(mode).catch(() => showToast({ tone: 'error', message: t('settings.saveFailed') }));
  };

  const toggleHaptics = (value: boolean) => {
    setHaptics(value);
    void saveHaptics(value).catch(() => showToast({ tone: 'error', message: t('settings.saveFailed') }));
  };

  const yesNo = (granted: boolean | undefined) => (granted == null ? '…' : granted ? t('settings.allowed') : t('settings.notAllowed'));

  return (
    <View style={[styles.screen, { backgroundColor: theme.colors.background }]}>
      <Stack.Screen options={{ headerShown: false }} />
      <StackScreenHeader title={t('settings.title')} backHref="/(tabs)/profile" />
      <ScrollView contentContainerStyle={[{ padding: spacing.lg, paddingBottom: insets.bottom + spacing.xxl }, column]}>
        <Group title={t('settings.preferences')}>
          <ProfileMenuRow
            icon="language-outline"
            label={t('profile.language')}
            trailing={<Value text={LANGUAGE_LABELS[language]} />}
            onPress={() => setLangOpen(true)}
          />
          <View style={styles.appearance}>
            <View style={styles.appearanceLabel}>
              <Ionicons name="contrast-outline" size={20} color={theme.colors.primary} style={styles.icon} />
              <AppText variant="body">{t('settings.appearance')}</AppText>
            </View>
            <View style={styles.chips}>
              {(['system', 'light', 'dark'] as const).map((mode) => (
                <Chip key={mode} compact label={t(`settings.appearance_${mode}`)} selected={appearance === mode} onPress={() => pickAppearance(mode)} />
              ))}
            </View>
          </View>
          <ProfileMenuRow
            icon="phone-portrait-outline"
            label={t('settings.haptics')}
            trailing={<Switch value={haptics} onValueChange={toggleHaptics} accessibilityLabel={t('settings.haptics')} />}
          />
          <ProfileMenuRow
            icon="images-outline"
            label={t('settings.sampleListings')}
            trailing={
              <Switch value={showSamples} onValueChange={setShowSamples} accessibilityLabel={t('settings.sampleListings')} />
            }
          />
        </Group>

        {session?.user?.id ? <NotificationPreferencesSection userId={session.user.id} /> : null}

        <Group title={t('settings.permissions')}>
          <ProfileMenuRow
            icon="notifications-outline"
            label={t('settings.permNotifications')}
            trailing={<Value text={yesNo(permissions?.notifications)} />}
            onPress={openSystemSettings}
          />
          <ProfileMenuRow
            icon="location-outline"
            label={t('settings.permLocation')}
            trailing={<Value text={yesNo(permissions?.location)} />}
            onPress={openSystemSettings}
          />
          <AppText variant="caption" color="tertiary" style={styles.hint}>
            {t('settings.permissionsHint')}
          </AppText>
        </Group>

        <Group title={t('settings.help')}>
          <ProfileMenuRow icon="bug-outline" label={t('support.problemTitle')} onPress={() => router.push('/profile/feedback?kind=problem')} />
          <ProfileMenuRow icon="bulb-outline" label={t('support.suggestionTitle')} onPress={() => router.push('/profile/feedback?kind=suggestion')} />
          <ProfileMenuRow icon="mail-outline" label={t('support.contactTitle')} onPress={() => router.push('/profile/feedback?kind=contact')} />
          <ProfileMenuRow icon="help-circle-outline" label={t('support.faqTitle')} onPress={() => router.push('/profile/faq')} />
        </Group>

        <Group title={t('settings.privacyData')}>
          <ProfileMenuRow icon="shield-checkmark-outline" label={t('profile.privacyPolicy')} onPress={() => router.push('/profile/privacy')} />
          <ProfileMenuRow icon="document-text-outline" label={t('profile.termsOfService')} onPress={() => router.push('/profile/terms')} />
          {session?.user?.id ? (
            <ProfileMenuRow
              icon="download-outline"
              label={exporting ? t('profile.exporting') : t('profile.exportData')}
              onPress={() => void handleExport()}
            />
          ) : null}
          <ProfileMenuRow icon="trash-bin-outline" label={t('settings.clearLocal')} onPress={handleClearLocal} />
          {session?.user?.id ? (
            <ProfileMenuRow
              icon="warning-outline"
              label={deleting ? t('settings.deleting') : t('profile.deleteAllData')}
              isDanger
              onPress={deleting ? undefined : handleDelete}
            />
          ) : null}
        </Group>

        <Group title={t('settings.about')}>
          <ProfileMenuRow icon="information-circle-outline" label={t('access.aboutTitle')} onPress={() => router.push('/profile/about')} />
          <ProfileMenuRow icon="document-text-outline" label={t('about.licensesTitle')} onPress={() => router.push('/profile/licenses')} />
          {/* The App Store rating page needs the store ID, which exists only after the iOS listing is created. */}
          {Platform.OS === 'android' ? (
            <ProfileMenuRow icon="star-outline" label={t('settings.rate')} onPress={() => void rateFromSettings()} />
          ) : null}
          <ProfileMenuRow icon="share-social-outline" label={t('settings.share')} onPress={() => void handleShare()} />
        </Group>

        <AppText variant="caption" color="tertiary" style={styles.footer}>
          Reyeltor-uz {appVersion()}{appBuild() ? ` (${appBuild()})` : ''}
        </AppText>
      </ScrollView>

      <ActionMenu
        visible={langOpen}
        title={t('profile.language')}
        onClose={() => setLangOpen(false)}
        items={SUPPORTED_LANGUAGES.map((code) => ({
          key: code,
          label: LANGUAGE_LABELS[code],
          icon: code === language ? 'checkmark-circle' : 'ellipse-outline',
          onPress: () => {
            void changeLanguage(code);
          },
        }))}
      />
    </View>
  );
}

const styles = StyleSheet.create({
  screen: { flex: 1 },
  group: { marginBottom: spacing.lg },
  groupTitle: { marginBottom: spacing.xs, marginLeft: spacing.xs },
  card: { borderWidth: 1, borderRadius: radius.md, paddingVertical: spacing.xs },
  appearance: { paddingHorizontal: spacing.md, paddingVertical: spacing.sm, gap: spacing.sm },
  appearanceLabel: { flexDirection: 'row', alignItems: 'center', gap: spacing.sm },
  icon: { width: 24 },
  chips: { flexDirection: 'row', gap: spacing.xs, flexWrap: 'wrap' },
  hint: { paddingHorizontal: spacing.md, paddingBottom: spacing.sm },
  footer: { textAlign: 'center', marginTop: spacing.sm },
});
