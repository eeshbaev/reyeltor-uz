import { useMemo } from 'react';
import { useTranslation } from 'react-i18next';
import { StyleSheet, View } from 'react-native';
import { AppText } from '@/components/ui/AppText';
import { radius } from '@/lib/design/radius';
import { spacing } from '@/lib/design/spacing';
import { useFormatPrice } from '@/lib/hooks/useFormatPrice';
import type { DistrictComparison } from '@/lib/market/districtComparison';
import { useTheme } from '@/lib/theme';

interface PriceBadgeProps {
  comparison: DistrictComparison | null;
  /** Rentals and leases are priced per month, so the per-m² line says so. */
  monthly?: boolean;
}

/**
 * Price per m² against the district median of comparable listings, with the sample size.
 * Hidden when there are too few comparable listings (see lib/market/districtComparison.ts).
 */
export function PriceBadge({ comparison, monthly = false }: PriceBadgeProps) {
  const { t } = useTranslation();
  const theme = useTheme();
  const { formatPrice } = useFormatPrice();
  const styles = useMemo(() => createStyles(theme), [theme]);

  if (!comparison) return null;

  const { diffPercent, count } = comparison;
  const percent = Math.abs(diffPercent);
  const near = percent < 3;
  const isBelow = diffPercent < 0;
  const label = near
    ? t('listing.nearMedian')
    : isBelow
      ? t('listing.belowMedian', { percent })
      : t('listing.aboveMedian', { percent });

  return (
    <View style={styles.wrap}>
      <View style={[styles.badge, near ? styles.neutral : isBelow ? styles.below : styles.above]}>
        <AppText
          variant="caption"
          style={[styles.text, near ? styles.neutralText : isBelow ? styles.belowText : styles.aboveText]}
        >
          {label}
        </AppText>
      </View>
      <AppText variant="micro" color="secondary">
        {t(monthly ? 'listing.pricePerM2Monthly' : 'listing.pricePerM2', { price: formatPrice(Math.round(comparison.listingPerM2)) })}
        {' · '}
        {t(comparison.scope === 'city' ? 'listing.cityMedianBasis' : comparison.scope === 'area' ? 'listing.areaMedianBasis' : 'listing.districtMedianBasis', { price: formatPrice(Math.round(comparison.medianPerM2)), count })}
      </AppText>
    </View>
  );
}

function createStyles(theme: ReturnType<typeof useTheme>) {
  return StyleSheet.create({
    wrap: { gap: spacing.xs, alignSelf: 'stretch', flexShrink: 1, minWidth: 0 },
    badge: {
      alignSelf: 'flex-start',
      maxWidth: '100%',
      paddingHorizontal: spacing.sm + 2,
      paddingVertical: spacing.xs + 2,
      borderRadius: radius.pill,
    },
    below: { backgroundColor: theme.colors.successSurface },
    above: { backgroundColor: theme.colors.warningSurface },
    neutral: { backgroundColor: theme.colors.surface },
    text: { fontWeight: '600' },
    belowText: { color: theme.colors.success },
    aboveText: { color: theme.colors.warning },
    neutralText: { color: theme.colors.secondary },
  });
}
