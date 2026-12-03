import { Ionicons } from '@expo/vector-icons';
import type { Href } from 'expo-router';
import { useTranslation } from 'react-i18next';
import { Alert, Pressable, StyleSheet, View } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { LanguageDropdown } from '@/components/i18n/LanguageDropdown';
import { BackButton } from '@/components/navigation/BackButton';
import type { SupportedLanguage } from '@/lib/constants';
import { fixedColors } from '@/lib/design/colors';
import { spacing } from '@/lib/design/spacing';
import { changeLanguage } from '@/lib/i18n';

interface LanguageTopBarProps {
  showBack?: boolean;
  backHref?: Href;
  backFallbackHref?: Href;
  /** Custom back action (onboarding steps); drawn light because the screen behind is dark. */
  onBack?: () => void;
}

export function LanguageTopBar({
  showBack = false,
  backHref,
  backFallbackHref = '/(tabs)/map',
  onBack,
}: LanguageTopBarProps) {
  const { t } = useTranslation();
  const insets = useSafeAreaInsets();

  const handleLanguageChange = async (lang: SupportedLanguage) => {
    const needsRestart = await changeLanguage(lang);
    if (needsRestart) Alert.alert(t('profile.language'), t('profile.restartRequired'));
  };

  return (
    <View style={[styles.bar, { paddingTop: insets.top + spacing.sm }]}>
      {onBack ? (
        <Pressable onPress={onBack} hitSlop={8} accessibilityRole="button" accessibilityLabel={t('common.back')}>
          <Ionicons name="chevron-back" size={26} color={fixedColors.white} />
        </Pressable>
      ) : null}
      {showBack ? <BackButton href={backHref} fallbackHref={backFallbackHref} /> : null}
      <View style={styles.spacer} />
      <LanguageDropdown onSelect={handleLanguageChange} />
    </View>
  );
}

const styles = StyleSheet.create({
  bar: {
    flexDirection: 'row',
    alignItems: 'center',
    paddingHorizontal: spacing.md,
    paddingBottom: spacing.sm,
  },
  spacer: { flex: 1 },
});
