import { useTranslation } from 'react-i18next';
import { ScrollView, StyleSheet, View, useWindowDimensions } from 'react-native';
import Animated, { FadeIn, FadeInDown } from 'react-native-reanimated';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { onboardingStyles, Row } from '@/components/onboarding/PurposePicker';
import { AppText } from '@/components/ui/AppText';
import { CITY_IDS, type CityId } from '@/lib/cities';
import { spacing } from '@/lib/design/spacing';
import { hapticLight } from '@/lib/haptics';
import { useReduceMotion } from '@/lib/hooks/useReduceMotion';

interface CityPickerProps {
  onPick: (city: CityId) => void;
}

/** One question, one tap: which city. The map opens there; it can be changed any time on the map. */
export function CityPicker({ onPick }: CityPickerProps) {
  const { t } = useTranslation();
  const insets = useSafeAreaInsets();
  const { width } = useWindowDimensions();
  const reduceMotion = useReduceMotion();
  const enter = (delay: number) => (reduceMotion ? FadeIn.duration(150) : FadeInDown.duration(260).delay(delay));

  return (
    <ScrollView
      style={styles.flex}
      contentContainerStyle={[
        styles.content,
        width >= 600 && styles.contentWide,
        { paddingTop: insets.top + spacing.xxl, paddingBottom: insets.bottom + spacing.lg },
      ]}
      bounces={false}
    >
      <View style={styles.stack}>
        <Animated.View entering={enter(0)}>
          <AppText variant="h1" style={onboardingStyles.title}>
            {t('cities.question')}
          </AppText>
        </Animated.View>
        {CITY_IDS.map((id, index) => (
          <Animated.View key={id} entering={enter(40 + index * 35)}>
            <Row
              icon="location-outline"
              label={t(`cities.${id}`)}
              onPress={() => {
                hapticLight();
                onPick(id);
              }}
            />
          </Animated.View>
        ))}
      </View>
    </ScrollView>
  );
}

const styles = StyleSheet.create({
  flex: { flex: 1 },
  content: { flexGrow: 1, justifyContent: 'flex-end', paddingHorizontal: spacing.lg },
  contentWide: { maxWidth: 520, width: '100%', alignSelf: 'center' },
  stack: { gap: spacing.smd },
});
