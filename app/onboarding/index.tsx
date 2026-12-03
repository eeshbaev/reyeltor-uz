import { useCallback, useEffect, useState } from 'react';
import AsyncStorage from '@react-native-async-storage/async-storage';
import { useRouter } from 'expo-router';
import { BackHandler, StyleSheet, View } from 'react-native';
import { LanguageTopBar } from '@/components/i18n/LanguageTopBar';
import { CityPicker } from '@/components/onboarding/CityPicker';
import { OnboardingBackdrop } from '@/components/onboarding/OnboardingBackdrop';
import { OnboardingPromise } from '@/components/onboarding/OnboardingPromise';
import { PurposePicker } from '@/components/onboarding/PurposePicker';
import { AppSystemBars } from '@/components/ui/AppSystemBars';
import { useAuth } from '@/lib/context/AuthContext';
import { useListingsCache } from '@/lib/context/ListingsContext';
import { fixedColors } from '@/lib/design/colors';
import { markOnboardingDone } from '@/lib/onboarding/storage';
import { filtersForPurposes, SAVE_SEARCH_HINT_KEY, saveUserPurposes, storePendingPurposes } from '@/lib/purposes';
import type { ListingFilters, UserPurpose } from '@/types';

export default function OnboardingScreen() {
  const router = useRouter();
  const { session, refreshProfile } = useAuth();
  const { setFilters, setCity } = useListingsCache();
  // One promise screen, then the city, then one goal question, then the map.
  const [step, setStep] = useState<'promise' | 'city' | 'goal'>('promise');

  // Back goes to the previous question, not out of onboarding.
  useEffect(() => {
    if (step === 'promise') return undefined;
    const sub = BackHandler.addEventListener('hardwareBackPress', () => {
      setStep(step === 'goal' ? 'city' : 'promise');
      return true;
    });
    return () => sub.remove();
  }, [step]);

  const handlePurposes = useCallback(
    async (purposes: UserPurpose[], chosen: ListingFilters | null) => {
      if (purposes.length > 0) {
        // Remembered locally; synced to the profile once the user signs in (PurposesSync).
        await storePendingPurposes(purposes);
        if (session?.user?.id && (await saveUserPurposes(session.user.id, purposes))) {
          await refreshProfile();
        }
      }

      const firstSearch = chosen ?? filtersForPurposes(purposes);
      if (firstSearch) {
        setFilters(firstSearch);
        await AsyncStorage.setItem(SAVE_SEARCH_HINT_KEY, '1');
      }

      await markOnboardingDone();
      router.replace({ pathname: '/(tabs)/map', params: { welcomeGoal: purposes[0] ?? 'browse' } });
    },
    [refreshProfile, router, session?.user?.id, setFilters],
  );

  return (
    <View style={styles.container}>
      <AppSystemBars style="light" />
      <OnboardingBackdrop dim={step !== 'promise'} />
      {step === 'promise' ? (
        <OnboardingPromise
          onStart={() => setStep('city')}
          onSignIn={() => {
            void markOnboardingDone().then(() => router.replace('/(tabs)/profile/login'));
          }}
        />
      ) : step === 'city' ? (
        <CityPicker
          onPick={(city) => {
            setCity(city);
            setStep('goal');
          }}
        />
      ) : (
        <PurposePicker onDone={(purposes, filters) => void handlePurposes(purposes, filters)} />
      )}
      <View style={styles.languageBar} pointerEvents="box-none">
        <LanguageTopBar onBack={step === 'promise' ? undefined : () => setStep(step === 'goal' ? 'city' : 'promise')} />
      </View>
    </View>
  );
}

const styles = StyleSheet.create({
  container: { flex: 1, backgroundColor: fixedColors.ink },
  languageBar: {
    position: 'absolute',
    top: 0,
    left: 0,
    right: 0,
    zIndex: 10,
  },
});
