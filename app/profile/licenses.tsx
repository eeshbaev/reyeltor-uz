import { Stack } from 'expo-router';
import { useTranslation } from 'react-i18next';
import { StyleSheet, View } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { StackScreenHeader } from '@/components/navigation/StackScreenHeader';
import { AppText } from '@/components/ui/AppText';
import { ScrollView } from '@/components/ui/GestureScrollView';
import { radius } from '@/lib/design/radius';
import { spacing } from '@/lib/design/spacing';
import { useContentColumn } from '@/lib/design/windowClass';
import licenses from '@/lib/legal/licenses.json';
import { getMapAttribution } from '@/lib/mapTiles';
import { useTheme } from '@/lib/theme';

interface LicenseRow {
  name: string;
  version: string;
  license: string;
}

/** Open-source acknowledgements: map data credit first, then every package the app ships. */
export default function LicensesScreen() {
  const { t } = useTranslation();
  const theme = useTheme();
  const insets = useSafeAreaInsets();
  const column = useContentColumn();

  return (
    <View style={[styles.screen, { backgroundColor: theme.colors.background }]}>
      <Stack.Screen options={{ headerShown: false }} />
      <StackScreenHeader title={t('about.licensesTitle')} backHref="/profile/about" />
      <ScrollView contentContainerStyle={[{ padding: spacing.lg, paddingBottom: insets.bottom + spacing.xxl, gap: spacing.md }, column]}>
        <AppText variant="body" color="secondary">
          {t('about.licensesIntro')}
        </AppText>
        <View style={[styles.card, { borderColor: theme.colors.border, backgroundColor: theme.colors.surface }]}>
          <AppText variant="label">{t('about.mapDataTitle')}</AppText>
          <AppText variant="body" color="secondary">
            {getMapAttribution()}
          </AppText>
          <AppText variant="caption" color="tertiary">
            {t('about.mapDataBody')}
          </AppText>
        </View>
        <View style={[styles.card, { borderColor: theme.colors.border, backgroundColor: theme.colors.surface }]}>
          {(licenses as LicenseRow[]).map((item) => (
            <View key={item.name} style={styles.row}>
              <AppText variant="body" style={styles.name} numberOfLines={1}>
                {item.name}
              </AppText>
              <AppText variant="caption" color="secondary">
                {item.version} · {item.license}
              </AppText>
            </View>
          ))}
        </View>
      </ScrollView>
    </View>
  );
}

const styles = StyleSheet.create({
  screen: { flex: 1 },
  card: { borderWidth: 1, borderRadius: radius.md, padding: spacing.md, gap: spacing.xs },
  row: { flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center', gap: spacing.sm, paddingVertical: 4 },
  name: { flex: 1 },
});
