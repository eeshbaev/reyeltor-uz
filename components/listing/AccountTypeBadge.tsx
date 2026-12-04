import { Ionicons } from '@expo/vector-icons';
import { useTranslation } from 'react-i18next';
import { StyleSheet, View } from 'react-native';
import { AppText } from '@/components/ui/AppText';
import { fixedColors } from '@/lib/design/colors';
import { radius } from '@/lib/design/radius';
import { useTheme } from '@/lib/theme';
import type { AccountType } from '@/types';

const ICONS: Record<AccountType, keyof typeof Ionicons.glyphMap> = {
  owner: 'home-outline',
  realtor: 'person-outline',
  investor: 'trending-up-outline',
};

interface AccountTypeBadgeProps {
  type: AccountType | null | undefined;
  /** White text for use over photos. */
  onImage?: boolean;
}

/** "Owner" / "Realtor" / "Investor" — the seller's self-declared account type. */
export function AccountTypeBadge({ type, onImage = false }: AccountTypeBadgeProps) {
  const { t } = useTranslation();
  const theme = useTheme();
  const kind: AccountType = type ?? 'owner';
  const color = onImage ? fixedColors.white : theme.colors.secondary;
  return (
    <View
      style={[
        styles.badge,
        { backgroundColor: onImage ? 'rgba(0,0,0,0.45)' : theme.colors.surface },
      ]}
      accessibilityLabel={t(`accountType.${kind}`)}
    >
      <Ionicons name={ICONS[kind]} size={11} color={color} />
      <AppText variant="micro" style={{ color }} numberOfLines={1}>
        {t(`accountType.${kind}`)}
      </AppText>
    </View>
  );
}

const styles = StyleSheet.create({
  badge: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 4,
    alignSelf: 'flex-start',
    paddingHorizontal: 8,
    paddingVertical: 3,
    borderRadius: radius.pill,
  },
});
