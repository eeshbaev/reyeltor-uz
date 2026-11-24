import { useMemo } from 'react';
import { useTranslation } from 'react-i18next';
import { StyleSheet, View } from 'react-native';
import { AppText } from '@/components/ui/AppText';
import { Button } from '@/components/ui/Button';
import { FrostedView } from '@/components/ui/FrostedView';
import { radius } from '@/lib/design/radius';
import { spacing } from '@/lib/design/spacing';
import {
  getNoResultsReason,
  hasAreaSearch,
  hasSearchFiltersActive,
  type NoResultsReason,
} from '@/lib/filters';
import type { ListingFilters, ListingWithPhotos } from '@/types';

interface MapNoResultsOverlayProps {
  listings: ListingWithPhotos[];
  filters: ListingFilters;
  usdRate: number;
  bottomOffset: number;
  onResetFilters: () => void;
  onResetArea: () => void;
  /** Shown when the selected city has no listings yet. */
  onPostListing?: () => void;
}

export function MapNoResultsOverlay({
  listings,
  filters,
  usdRate,
  bottomOffset,
  onResetFilters,
  onResetArea,
  onPostListing,
}: MapNoResultsOverlayProps) {
  const { t } = useTranslation();

  const reason = useMemo(
    () => getNoResultsReason(listings, filters, usdRate),
    [listings, filters, usdRate],
  );

  if (reason === 'none') return null;

  const cityEmpty = reason === 'cityEmpty';
  const title = cityEmpty
    ? t('cities.emptyCity', { city: t(`cities.${filters.city}`) })
    : messageForReason(reason, t);
  const showResetFilters = !cityEmpty && hasSearchFiltersActive(filters);
  const showResetArea = !cityEmpty && hasAreaSearch(filters);

  return (
    <View style={[styles.wrap, { bottom: bottomOffset }]} pointerEvents="box-none">
      <FrostedView style={styles.card}>
        <AppText variant="body" color="secondary" style={styles.title}>
          {title}
        </AppText>
        {cityEmpty && onPostListing ? (
          <Button label={t('cities.postFirst')} onPress={onPostListing} style={styles.btn} />
        ) : null}
        {showResetFilters ? (
          <Button label={t('map.resetFilters')} onPress={onResetFilters} style={styles.btn} />
        ) : null}
        {showResetArea ? (
          <Button
            label={t('map.resetArea')}
            variant="secondary"
            onPress={onResetArea}
            style={styles.btnSecondary}
          />
        ) : null}
      </FrostedView>
    </View>
  );
}

function messageForReason(
  reason: NoResultsReason,
  t: (key: string) => string,
): string {
  switch (reason) {
    case 'area':
      return t('map.noResultsArea');
    case 'filters':
      return t('map.noResultsFilters');
    case 'both':
      return t('map.noResultsBoth');
    case 'empty':
      return t('map.noListingsHere');
    default:
      return t('map.noListings');
  }
}

const styles = StyleSheet.create({
  wrap: {
    position: 'absolute',
    left: spacing.md,
    right: spacing.md,
    zIndex: 14,
  },
  card: {
    padding: spacing.md,
    borderRadius: radius.md,
    alignItems: 'stretch',
  },
  title: {
    textAlign: 'center',
    marginBottom: spacing.md,
  },
  btn: { marginTop: 0 },
  btnSecondary: { marginTop: spacing.sm },
});
