import { Ionicons } from '@expo/vector-icons';
import { useTranslation } from 'react-i18next';
import { Pressable, StyleSheet, View, type StyleProp, type ViewStyle } from 'react-native';
import { AppText } from '@/components/ui/AppText';
import { FrostedView } from '@/components/ui/FrostedView';
import { radius } from '@/lib/design/radius';
import { spacing } from '@/lib/design/spacing';
import { useTheme } from '@/lib/theme';

/** Below this many real listings in a city, the map invites people to be among the first to post. */
export const FIRST_LISTER_THRESHOLD = 20;

interface FirstListerInviteProps {
  cityName: string;
  showSamples: boolean;
  onPost: () => void;
  onToggleSamples: () => void;
  onDismiss: () => void;
  style?: StyleProp<ViewStyle>;
}

/** "Few real listings here yet — be among the first." Samples stay on by default; this card can hide them. */
export function FirstListerInvite({ cityName, showSamples, onPost, onToggleSamples, onDismiss, style }: FirstListerInviteProps) {
  const { t } = useTranslation();
  const theme = useTheme();
  return (
    <View style={style} pointerEvents="box-none">
      <FrostedView style={styles.card}>
        <View style={styles.header}>
          <AppText variant="label" style={styles.title}>
            {t('samples.inviteTitle', { city: cityName })}
          </AppText>
          <Pressable onPress={onDismiss} hitSlop={12} accessibilityRole="button" accessibilityLabel={t('samples.dismiss')}>
            <Ionicons name="close" size={18} color={theme.colors.secondary} />
          </Pressable>
        </View>
        <AppText variant="caption" color="secondary">
          {t('samples.inviteBody')}
        </AppText>
        <View style={styles.actions}>
          <Pressable onPress={onToggleSamples} accessibilityRole="button" hitSlop={8}>
            <AppText variant="caption" color="secondary">
              {showSamples ? t('samples.hide') : t('samples.show')}
            </AppText>
          </Pressable>
          <Pressable
            onPress={onPost}
            accessibilityRole="button"
            style={[styles.post, { backgroundColor: theme.colors.accent }]}
          >
            <AppText variant="label" color="onAccent">
              {t('samples.post')}
            </AppText>
          </Pressable>
        </View>
      </FrostedView>
    </View>
  );
}

const styles = StyleSheet.create({
  card: { padding: spacing.md, borderRadius: radius.md, gap: spacing.xs },
  header: { flexDirection: 'row', alignItems: 'flex-start', justifyContent: 'space-between', gap: spacing.sm },
  title: { flex: 1 },
  actions: { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', marginTop: spacing.xs },
  post: { paddingHorizontal: spacing.md, paddingVertical: spacing.xs + 2, borderRadius: radius.pill },
});
