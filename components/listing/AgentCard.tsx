import { useRouter } from 'expo-router';
import { useTranslation } from 'react-i18next';
import { Pressable, StyleSheet, View } from 'react-native';
import { AccountTypeBadge } from '@/components/listing/AccountTypeBadge';
import { Avatar } from '@/components/ui/Avatar';
import { Text } from '@/components/ui/Text';
import { radius } from '@/lib/design/radius';
import { formatDate } from '@/lib/format';
import { resolveAvatarSource } from '@/lib/profile/avatar';
import { colors, fontSize, spacing } from '@/lib/theme';
import type { AccountType, User } from '@/types';

interface AgentCardProps {
  agent: Pick<
    User,
    | 'id'
    | 'full_name'
    | 'avatar_url'
    | 'created_at'
    | 'close_rate'
    | 'total_posted'
    | 'total_rented'
    | 'total_sold'
    | 'total_expired'
    | 'avg_days_on_market'
  >;
  activeCount?: number;
  /** The seller's self-declared account type (from the listing). */
  accountType?: AccountType;
}

export function AgentCard({ agent, activeCount = 0, accountType }: AgentCardProps) {
  const { t, i18n } = useTranslation();
  const router = useRouter();

  return (
    <Pressable style={styles.card} onPress={() => router.push(`/agent/${agent.id}`)}>
      <Avatar name={agent.full_name} size={56} source={resolveAvatarSource(agent.avatar_url)} />
      <View style={styles.info}>
        <Text style={styles.name}>{agent.full_name}</Text>
        <AccountTypeBadge type={accountType} />
        <Text style={styles.meta}>
          {t('common.memberSince')} {formatDate(agent.created_at, i18n.language)}
        </Text>
        <View style={styles.stats}>
          <Text style={styles.stat}>{t('agent.closeRate')}: {agent.close_rate ?? 0}%</Text>
          <Text style={styles.stat}>{t('agent.totalPosted')}: {Math.max(agent.total_posted, activeCount)}</Text>
          <Text style={styles.stat}>{t('agent.currentlyActive')}: {activeCount}</Text>
        </View>
      </View>
    </Pressable>
  );
}

const styles = StyleSheet.create({
  card: {
    flexDirection: 'row',
    gap: spacing.md,
    padding: spacing.md,
    backgroundColor: colors.surface,
    borderRadius: radius.md,
    borderWidth: 1,
    borderColor: colors.border,
  },
  info: { flex: 1 },
  name: { fontSize: fontSize.md, fontWeight: '700', color: colors.text },
  meta: { fontSize: fontSize.sm, color: colors.textSecondary, marginTop: spacing.xs },
  stats: { marginTop: spacing.sm, gap: 2 },
  stat: { fontSize: fontSize.xs, color: colors.textSecondary },
});
