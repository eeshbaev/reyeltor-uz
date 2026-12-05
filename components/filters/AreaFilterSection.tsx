import { useMemo, useState } from 'react';
import { useTranslation } from 'react-i18next';
import { StyleSheet, TextInput, View } from 'react-native';
import { FilterChip } from '@/components/filters/FilterChip';
import { FilterSection } from '@/components/filters/FilterSection';
import { areasForCity } from '@/lib/cities/areas';
import { radius } from '@/lib/design/radius';
import { typeSize } from '@/lib/design/typography';
import { matchScore, prepareName } from '@/lib/search/placeMatch';
import { spacing, useTheme } from '@/lib/theme';
import type { ListingFilters } from '@/types';

const MAX_SUGGESTIONS = 8;

interface AreaFilterSectionProps {
  filters: ListingFilters;
  onChange: (filters: ListingFilters) => void;
  activeColor?: string;
  activeTextColor?: string;
}

/** Pick mahallas / neighbourhoods of a regional city: type a name, tap to add. Hidden where a city has no areas. */
export function AreaFilterSection({ filters, onChange, activeColor, activeTextColor }: AreaFilterSectionProps) {
  const { t } = useTranslation();
  const theme = useTheme();
  const [query, setQuery] = useState('');
  const all = useMemo(() => areasForCity(filters.city), [filters.city]);
  const selected = filters.areas ?? [];

  const matches = useMemo(() => {
    const q = prepareName(query);
    if (q.tokens.length === 0) return all.slice(0, MAX_SUGGESTIONS);
    return all
      .map((a) => ({ a, score: matchScore(q, prepareName(a.name)) }))
      .filter((x) => x.score > 0)
      .sort((x, y) => y.score - x.score)
      .map((x) => x.a)
      .slice(0, MAX_SUGGESTIONS);
  }, [all, query]);

  if (all.length < 2) return null;

  const toggle = (name: string) =>
    onChange({
      ...filters,
      areas: selected.includes(name) ? selected.filter((n) => n !== name) : [...selected, name],
    });

  return (
    <FilterSection title={t('filters.areas')} hint={t('filters.areasHint')}>
      {selected.length > 0 ? (
        <View style={styles.row}>
          {selected.map((name) => (
            <FilterChip
              key={`area-on-${name}`}
              label={name}
              active
              onPress={() => toggle(name)}
              activeColor={activeColor}
              activeTextColor={activeTextColor}
            />
          ))}
        </View>
      ) : null}
      <TextInput
        value={query}
        onChangeText={setQuery}
        placeholder={t('filters.areasSearch')}
        placeholderTextColor={theme.colors.tertiary}
        accessibilityLabel={t('filters.areas')}
        autoCapitalize="none"
        autoCorrect={false}
        style={[
          styles.input,
          { borderColor: theme.colors.border, backgroundColor: theme.colors.surface, color: theme.colors.primary },
        ]}
      />
      <View style={styles.row}>
        {matches
          .filter((a) => !selected.includes(a.name))
          .map((a) => (
            <FilterChip key={`area-${a.name}`} label={a.name} onPress={() => toggle(a.name)} />
          ))}
      </View>
    </FilterSection>
  );
}

const styles = StyleSheet.create({
  row: { flexDirection: 'row', flexWrap: 'wrap', gap: spacing.sm },
  input: {
    borderWidth: StyleSheet.hairlineWidth,
    borderRadius: radius.md,
    paddingHorizontal: spacing.md,
    paddingVertical: spacing.sm + 2,
    fontSize: typeSize.input,
  },
});
