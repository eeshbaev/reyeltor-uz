import type React from 'react';
import { useEffect, useMemo, useRef, useState } from 'react';
import { Ionicons } from '@expo/vector-icons';
import { useTranslation } from 'react-i18next';
import { ActivityIndicator, FlatList, Modal, Pressable, StyleSheet, TextInput, View } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { AppText } from '@/components/ui/AppText';
import { FrostedView } from '@/components/ui/FrostedView';
import type { CityId } from '@/lib/cities';
import { mapChromeBorder } from '@/lib/design/mapChrome';
import { radius } from '@/lib/design/radius';
import { spacing } from '@/lib/design/spacing';
import { typeSize } from '@/lib/design/typography';
import { hapticLight } from '@/lib/haptics';
import { forwardGeocode } from '@/lib/map/forwardGeocode';
import { districtOfPlace, placesOfCity, searchPlaces, type Place, type PlaceKind } from '@/lib/search/placeIndex';
import { useTheme } from '@/lib/theme';

const ICON: Record<PlaceKind | 'address', keyof typeof Ionicons.glyphMap> = {
  city: 'business-outline',
  district: 'map-outline',
  area: 'home-outline',
  metro: 'subway-outline',
  landmark: 'flag-outline',
  school: 'school-outline',
  health: 'medkit-outline',
  market: 'cart-outline',
  park: 'leaf-outline',
  address: 'navigate-outline',
};

type Row =
  | { type: 'header'; key: string; title: string }
  | { type: 'place'; key: string; place: Place | AddressPlace };

interface AddressPlace extends Omit<Place, 'kind'> {
  kind: 'address';
}

interface PlaceSearchProps {
  city: CityId;
  onPick: (place: Place | AddressPlace) => void;
}

/** Map search for any place in any covered city: district, mahalla, kvartal, metro, landmark, street. */
export function PlaceSearchButton({ city, onPick }: PlaceSearchProps) {
  const { t } = useTranslation();
  const theme = useTheme();
  const [open, setOpen] = useState(false);

  return (
    <>
      <Pressable
        accessibilityRole="search"
        accessibilityLabel={t('placeSearch.open')}
        onPress={() => {
          hapticLight();
          setOpen(true);
        }}
        hitSlop={6}
      >
        <FrostedView style={[styles.pill, mapChromeBorder(theme)]} intensity={72}>
          <Ionicons name="search" size={17} color={theme.colors.primary} />
        </FrostedView>
      </Pressable>
      <PlaceSearchModal
        visible={open}
        city={city}
        onClose={() => setOpen(false)}
        onPick={(place) => {
          setOpen(false);
          onPick(place);
        }}
      />
    </>
  );
}

function PlaceSearchModal({
  visible,
  city,
  onClose,
  onPick,
}: PlaceSearchProps & { visible: boolean; onClose: () => void }) {
  const { t, i18n } = useTranslation();
  const theme = useTheme();
  const insets = useSafeAreaInsets();
  const [query, setQuery] = useState('');
  const [addresses, setAddresses] = useState<AddressPlace[]>([]);
  const [loadingAddresses, setLoadingAddresses] = useState(false);
  const inputRef = useRef<React.ElementRef<typeof TextInput>>(null);

  useEffect(() => {
    if (!visible) {
      setQuery('');
      setAddresses([]);
    }
  }, [visible]);

  const places = useMemo(() => (query.trim() ? searchPlaces(query, city, 30) : []), [query, city]);

  // Streets and house numbers come from the map's geocoder, a moment after typing stops.
  useEffect(() => {
    const trimmed = query.trim();
    if (trimmed.length < 3) {
      setAddresses([]);
      setLoadingAddresses(false);
      return;
    }
    let cancelled = false;
    setLoadingAddresses(true);
    const timer = setTimeout(() => {
      void forwardGeocode(trimmed, i18n.language, city)
        .then((found) => {
          if (cancelled) return;
          setAddresses(
            found
              .filter((a) => a.kind === 'address')
              .slice(0, 5)
              .map((a) => ({ id: `addr-${a.id}`, kind: 'address' as const, name: a.label, city, lat: a.lat, lng: a.lng })),
          );
        })
        .finally(() => {
          if (!cancelled) setLoadingAddresses(false);
        });
    }, 400);
    return () => {
      cancelled = true;
      clearTimeout(timer);
    };
  }, [query, city, i18n.language]);

  const browse = useMemo(() => placesOfCity(city), [city]);

  const rows: Row[] = useMemo(() => {
    if (!query.trim()) {
      const out: Row[] = [];
      if (browse.districts.length) {
        out.push({ type: 'header', key: 'h-d', title: t('placeSearch.districts') });
        for (const p of browse.districts) out.push({ type: 'place', key: p.id, place: p });
      }
      if (browse.areas.length) {
        out.push({ type: 'header', key: 'h-a', title: t('placeSearch.areas', { count: browse.areas.length }) });
        for (const p of browse.areas) out.push({ type: 'place', key: p.id, place: p });
      }
      return out;
    }
    const out: Row[] = places.map((p) => ({ type: 'place' as const, key: p.id, place: p }));
    if (addresses.length) {
      out.push({ type: 'header', key: 'h-s', title: t('placeSearch.streets') });
      for (const a of addresses) out.push({ type: 'place', key: a.id, place: a });
    }
    return out;
  }, [query, places, addresses, browse, t]);

  const subtitle = (place: Place | AddressPlace): string => {
    const parts: string[] = [t(`placeSearch.kind.${place.kind}`)];
    if (place.kind !== 'address') {
      const district = districtOfPlace(place as Place);
      if (district) parts.push(district);
      if (place.kind !== 'city') parts.push(t(`cities.${place.city}`));
      if ((place as Place).altName) parts.push((place as Place).altName as string);
    }
    return parts.join(' · ');
  };

  const nothingFound = query.trim().length > 0 && rows.length === 0 && !loadingAddresses;

  return (
    <Modal visible={visible} animationType="slide" onRequestClose={onClose} onShow={() => inputRef.current?.focus()}>
      <View style={[styles.screen, { backgroundColor: theme.colors.background, paddingTop: insets.top + spacing.sm }]}>
        <View style={styles.header}>
          <Pressable accessibilityRole="button" accessibilityLabel={t('common.back')} onPress={onClose} hitSlop={10} style={styles.back}>
            <Ionicons name="chevron-back" size={24} color={theme.colors.primary} />
          </Pressable>
          <View style={[styles.inputWrap, { backgroundColor: theme.colors.surface, borderColor: theme.colors.border }]}>
            <Ionicons name="search" size={17} color={theme.colors.secondary} />
            <TextInput
              ref={inputRef}
              value={query}
              onChangeText={setQuery}
              placeholder={t('placeSearch.placeholder')}
              placeholderTextColor={theme.colors.tertiary}
              style={[styles.input, { color: theme.colors.primary }]}
              autoCorrect={false}
              autoCapitalize="none"
              returnKeyType="search"
              accessibilityLabel={t('placeSearch.open')}
            />
            {loadingAddresses ? <ActivityIndicator size="small" color={theme.colors.secondary} /> : null}
            {query ? (
              <Pressable accessibilityRole="button" accessibilityLabel={t('common.clear')} onPress={() => setQuery('')} hitSlop={8}>
                <Ionicons name="close-circle" size={18} color={theme.colors.tertiary} />
              </Pressable>
            ) : null}
          </View>
        </View>

        {!query.trim() ? (
          <AppText variant="caption" color="secondary" style={styles.hint}>
            {t('placeSearch.hint', { city: t(`cities.${city}`) })}
          </AppText>
        ) : null}

        {nothingFound ? (
          <AppText variant="body" color="secondary" style={styles.hint}>
            {t('placeSearch.nothing')}
          </AppText>
        ) : null}

        <FlatList
          data={rows}
          keyExtractor={(row) => row.key}
          keyboardShouldPersistTaps="handled"
          initialNumToRender={20}
          contentContainerStyle={{ paddingBottom: insets.bottom + spacing.xl }}
          renderItem={({ item }) =>
            item.type === 'header' ? (
              <AppText variant="micro" color="secondary" style={styles.sectionTitle}>
                {item.title.toUpperCase()}
              </AppText>
            ) : (
              <Pressable
                accessibilityRole="button"
                onPress={() => onPick(item.place)}
                style={({ pressed }) => [styles.row, pressed && { backgroundColor: theme.colors.surface }]}
              >
                <View style={[styles.icon, { backgroundColor: theme.colors.surface }]}>
                  <Ionicons name={ICON[item.place.kind]} size={18} color={theme.colors.accent} />
                </View>
                <View style={styles.rowText}>
                  <AppText variant="body" numberOfLines={2} style={styles.rowTitle}>
                    {item.place.name}
                  </AppText>
                  <AppText variant="caption" color="secondary" numberOfLines={1}>
                    {subtitle(item.place)}
                  </AppText>
                </View>
              </Pressable>
            )
          }
        />
      </View>
    </Modal>
  );
}

export type { AddressPlace };

const styles = StyleSheet.create({
  pill: {
    width: 36,
    height: 36,
    borderRadius: radius.pill,
    alignItems: 'center',
    justifyContent: 'center',
  },
  screen: { flex: 1 },
  header: { flexDirection: 'row', alignItems: 'center', gap: spacing.sm, paddingHorizontal: spacing.md },
  back: { padding: spacing.xs },
  inputWrap: {
    flex: 1,
    flexDirection: 'row',
    alignItems: 'center',
    gap: spacing.sm,
    borderWidth: StyleSheet.hairlineWidth,
    borderRadius: radius.md,
    paddingHorizontal: spacing.smd,
    minHeight: 46,
  },
  input: { flex: 1, fontSize: typeSize.input, paddingVertical: spacing.sm },
  hint: { paddingHorizontal: spacing.lg, paddingTop: spacing.md },
  sectionTitle: { paddingHorizontal: spacing.lg, paddingTop: spacing.lg, paddingBottom: spacing.xs, letterSpacing: 0.6 },
  row: { flexDirection: 'row', alignItems: 'center', gap: spacing.smd, paddingHorizontal: spacing.lg, paddingVertical: spacing.smd },
  icon: { width: 36, height: 36, borderRadius: radius.pill, alignItems: 'center', justifyContent: 'center' },
  rowText: { flex: 1, minWidth: 0 },
  rowTitle: { fontWeight: '600' },
});
