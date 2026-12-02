import { useState } from 'react';
import { Ionicons } from '@expo/vector-icons';
import { Stack } from 'expo-router';
import { useTranslation } from 'react-i18next';
import { Pressable, StyleSheet, View } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { StackScreenHeader } from '@/components/navigation/StackScreenHeader';
import { AppText } from '@/components/ui/AppText';
import { ScrollView } from '@/components/ui/GestureScrollView';
import { radius } from '@/lib/design/radius';
import { spacing } from '@/lib/design/spacing';
import { useContentColumn } from '@/lib/design/windowClass';
import { useTheme } from '@/lib/theme';

const ITEMS = ['free', 'demo', 'cities', 'alerts', 'contact', 'delete'] as const;

export default function FaqScreen() {
  const { t } = useTranslation();
  const theme = useTheme();
  const insets = useSafeAreaInsets();
  const column = useContentColumn();
  const [open, setOpen] = useState<string | null>(null);

  return (
    <View style={[styles.screen, { backgroundColor: theme.colors.background }]}>
      <Stack.Screen options={{ headerShown: false }} />
      <StackScreenHeader title={t('support.faqTitle')} backHref="/profile/settings" />
      <ScrollView
        contentContainerStyle={[{ padding: spacing.lg, paddingBottom: insets.bottom + spacing.xxl, gap: spacing.sm }, column]}
      >
        {ITEMS.map((key) => {
          const expanded = open === key;
          return (
            <Pressable
              key={key}
              accessibilityRole="button"
              accessibilityState={{ expanded }}
              onPress={() => setOpen(expanded ? null : key)}
              style={[styles.item, { borderColor: theme.colors.border, backgroundColor: theme.colors.surface }]}
            >
              <View style={styles.row}>
                <AppText variant="label" style={styles.question}>
                  {t(`support.faq.${key}.q`)}
                </AppText>
                <Ionicons name={expanded ? 'chevron-up' : 'chevron-down'} size={18} color={theme.colors.textSecondary} />
              </View>
              {expanded ? (
                <AppText variant="body" color="secondary" style={styles.answer}>
                  {t(`support.faq.${key}.a`)}
                </AppText>
              ) : null}
            </Pressable>
          );
        })}
      </ScrollView>
    </View>
  );
}

const styles = StyleSheet.create({
  screen: { flex: 1 },
  item: { borderWidth: 1, borderRadius: radius.md, padding: spacing.md },
  row: { flexDirection: 'row', alignItems: 'center', gap: spacing.sm },
  question: { flex: 1 },
  answer: { marginTop: spacing.sm },
});
