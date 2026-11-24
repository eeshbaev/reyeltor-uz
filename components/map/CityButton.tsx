import { useState } from 'react';
import { Ionicons } from '@expo/vector-icons';
import { useTranslation } from 'react-i18next';
import { Pressable, StyleSheet } from 'react-native';
import { ActionMenu } from '@/components/ui/ActionMenu';
import { AppText } from '@/components/ui/AppText';
import { FrostedView } from '@/components/ui/FrostedView';
import { CITY_IDS, type CityId } from '@/lib/cities';
import { mapChromeBorder } from '@/lib/design/mapChrome';
import { radius } from '@/lib/design/radius';
import { spacing } from '@/lib/design/spacing';
import { hapticLight } from '@/lib/haptics';
import { useTheme } from '@/lib/theme';

interface CityButtonProps {
  city: CityId;
  onChange: (city: CityId) => void;
}

/** The selected city on the map; tap to switch to another covered city. */
export function CityButton({ city, onChange }: CityButtonProps) {
  const { t } = useTranslation();
  const theme = useTheme();
  const [open, setOpen] = useState(false);

  return (
    <>
      <Pressable
        accessibilityRole="button"
        accessibilityLabel={t('cities.change', { city: t(`cities.${city}`) })}
        onPress={() => {
          hapticLight();
          setOpen(true);
        }}
        hitSlop={6}
      >
        <FrostedView style={[styles.pill, mapChromeBorder(theme)]} intensity={72}>
          <Ionicons name="location" size={15} color={theme.colors.accent} />
          <AppText variant="label" style={styles.label} numberOfLines={1}>
            {t(`cities.${city}`)}
          </AppText>
          <Ionicons name="chevron-down" size={14} color={theme.colors.textSecondary} />
        </FrostedView>
      </Pressable>
      <ActionMenu
        visible={open}
        title={t('cities.title')}
        onClose={() => setOpen(false)}
        items={CITY_IDS.map((id) => ({
          key: id,
          label: t(`cities.${id}`),
          icon: id === city ? 'checkmark-circle' : 'location-outline',
          onPress: () => {
            if (id !== city) onChange(id);
          },
        }))}
      />
    </>
  );
}

const styles = StyleSheet.create({
  pill: {
    flexDirection: 'row',
    alignItems: 'center',
    alignSelf: 'flex-start',
    gap: spacing.xs,
    minHeight: 36,
    paddingHorizontal: spacing.smd,
    borderRadius: radius.pill,
  },
  label: { fontWeight: '600', maxWidth: 140 },
});
