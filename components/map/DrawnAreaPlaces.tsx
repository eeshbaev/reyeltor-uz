import { useMemo } from 'react';
import { Ionicons } from '@expo/vector-icons';
import { useTranslation } from 'react-i18next';
import { Pressable, ScrollView, StyleSheet, View } from 'react-native';
import { AppText } from '@/components/ui/AppText';
import { FrostedView } from '@/components/ui/FrostedView';
import { radius } from '@/lib/design/radius';
import { spacing } from '@/lib/design/spacing';
import { placesInsideArea, type Place } from '@/lib/search/placeIndex';
import { useTheme } from '@/lib/theme';
import type { MapAreaPolygon } from '@/types';

interface DrawnAreaPlacesProps {
  area: MapAreaPolygon;
  onPick: (place: Place) => void;
  onClose: () => void;
}

/** After drawing with the pen: which districts, mahallas, kvartals, massivs and metro the shape covers. */
export function DrawnAreaPlaces({ area, onPick, onClose }: DrawnAreaPlacesProps) {
  const { t } = useTranslation();
  const theme = useTheme();
  const inside = useMemo(() => placesInsideArea(area), [area]);
  const chips = [...inside.metro, ...inside.areas];

  if (inside.districts.length === 0 && chips.length === 0) return null;

  return (
    <FrostedView style={[styles.card, { borderColor: theme.colors.border }]}>
      <View style={styles.head}>
        <View style={styles.headText}>
          <AppText variant="label" numberOfLines={2}>
            {inside.districts.length
              ? t('placeSearch.insideDistricts', { names: inside.districts.join(', ') })
              : t('placeSearch.insideTitle')}
          </AppText>
          {inside.areas.length ? (
            <AppText variant="caption" color="secondary">
              {t('placeSearch.insideAreas', { count: inside.areas.length })}
            </AppText>
          ) : null}
        </View>
        <Pressable accessibilityRole="button" accessibilityLabel={t('common.close', { defaultValue: 'Close' })} onPress={onClose} hitSlop={10}>
          <Ionicons name="close" size={18} color={theme.colors.secondary} />
        </Pressable>
      </View>
      {chips.length ? (
        <ScrollView horizontal showsHorizontalScrollIndicator={false} contentContainerStyle={styles.chips}>
          {chips.slice(0, 40).map((p) => (
            <Pressable
              key={p.id}
              accessibilityRole="button"
              onPress={() => onPick(p)}
              style={[styles.chip, { backgroundColor: theme.colors.surface, borderColor: theme.colors.border }]}
            >
              <Ionicons name={p.kind === 'metro' ? 'subway-outline' : 'home-outline'} size={13} color={theme.colors.accent} />
              <AppText variant="caption" numberOfLines={1} style={styles.chipText}>
                {p.name}
              </AppText>
            </Pressable>
          ))}
        </ScrollView>
      ) : null}
    </FrostedView>
  );
}

const styles = StyleSheet.create({
  card: { borderRadius: radius.md, borderWidth: StyleSheet.hairlineWidth, padding: spacing.smd, gap: spacing.sm, maxWidth: 520, alignSelf: 'center', width: '100%' },
  head: { flexDirection: 'row', alignItems: 'flex-start', gap: spacing.sm },
  headText: { flex: 1, minWidth: 0, gap: 2 },
  chips: { gap: spacing.xs, paddingRight: spacing.sm },
  chip: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 4,
    borderWidth: StyleSheet.hairlineWidth,
    borderRadius: radius.pill,
    paddingHorizontal: spacing.sm,
    paddingVertical: 6,
    maxWidth: 200,
  },
  chipText: { fontWeight: '600' },
});
