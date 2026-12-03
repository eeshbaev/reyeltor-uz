import { Stack } from 'expo-router';
import { useTranslation } from 'react-i18next';
import { Linking, Pressable, StyleSheet, View } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { StackScreenHeader } from '@/components/navigation/StackScreenHeader';
import { AppText } from '@/components/ui/AppText';
import { ScrollView } from '@/components/ui/GestureScrollView';
import { PRIVACY_CONTACT_EMAIL } from '@/lib/constants';
import { spacing } from '@/lib/design/spacing';
import { useContentColumn } from '@/lib/design/windowClass';
import { useTheme } from '@/lib/theme';

/** Section keys under `terms.*` in the translations (title + body each). Pending legal review. */
const SECTIONS = [
  'about',
  'accounts',
  'listings',
  'prohibited',
  'coins',
  'samples',
  'prices',
  'deals',
  'removal',
  'liability',
  'changes',
] as const;

export default function TermsOfServiceScreen() {
  const { t } = useTranslation();
  const theme = useTheme();
  const insets = useSafeAreaInsets();
  const column = useContentColumn();

  return (
    <View style={[styles.screen, { backgroundColor: theme.colors.background }]}>
      <Stack.Screen options={{ headerShown: false }} />
      <StackScreenHeader title={t('terms.title')} backHref="/profile/settings" />
      <ScrollView
        style={styles.container}
        contentContainerStyle={[{ padding: spacing.lg, paddingBottom: insets.bottom + spacing.xxl }, column]}
      >
        <AppText variant="body" color="secondary" style={styles.paragraph}>
          {t('terms.intro')}
        </AppText>
        {SECTIONS.map((key) => (
          <View key={key} style={styles.section}>
            <AppText variant="h3" style={styles.sectionTitle}>
              {t(`terms.${key}Title`)}
            </AppText>
            <AppText variant="body" color="secondary">
              {t(`terms.${key}Body`)}
            </AppText>
          </View>
        ))}
        <Pressable onPress={() => void Linking.openURL(`mailto:${PRIVACY_CONTACT_EMAIL}`)} accessibilityRole="link">
          <AppText variant="body" color="accent" style={styles.email}>
            {PRIVACY_CONTACT_EMAIL}
          </AppText>
        </Pressable>
      </ScrollView>
    </View>
  );
}

const styles = StyleSheet.create({
  screen: { flex: 1 },
  container: { flex: 1 },
  paragraph: { marginBottom: spacing.lg },
  section: { marginBottom: spacing.lg },
  sectionTitle: { marginBottom: spacing.sm },
  email: { fontWeight: '600', marginTop: spacing.xs },
});
