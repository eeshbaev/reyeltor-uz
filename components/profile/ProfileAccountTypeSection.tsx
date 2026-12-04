import { useEffect, useState } from 'react';
import { useTranslation } from 'react-i18next';
import { StyleSheet, View } from 'react-native';
import { Chip } from '@/components/ui/Chip';
import { ScreenSection } from '@/components/ui/ScreenSection';
import { spacing } from '@/lib/design/spacing';
import { showActionError } from '@/lib/error/actionError';
import { supabase } from '@/lib/supabase';
import { ACCOUNT_TYPES, type AccountType } from '@/types';

interface ProfileAccountTypeSectionProps {
  userId: string;
  accountType: AccountType | undefined;
  onSaved: () => Promise<void> | void;
}

/** Owner, realtor or investor: self-declared. Shown as a badge on the user's listings. */
export function ProfileAccountTypeSection({ userId, accountType, onSaved }: ProfileAccountTypeSectionProps) {
  const { t } = useTranslation();
  const [selected, setSelected] = useState<AccountType>(accountType ?? 'owner');

  useEffect(() => {
    setSelected(accountType ?? 'owner');
  }, [accountType]);

  const choose = async (next: AccountType) => {
    if (next === selected) return;
    const previous = selected;
    setSelected(next);
    // The database copies the type onto the user's listings (patch-trust-v1.sql).
    const { error } = await supabase.from('users').update({ account_type: next }).eq('id', userId);
    if (error) {
      setSelected(previous);
      showActionError(t, 'saveAccountType', error);
      return;
    }
    await onSaved();
  };

  return (
    <ScreenSection title={t('accountType.profileTitle')} subtitle={t('accountType.profileHint')}>
      <View style={styles.chips}>
        {ACCOUNT_TYPES.map((type) => (
          <Chip key={type} label={t(`accountType.${type}`)} selected={selected === type} onPress={() => void choose(type)} />
        ))}
      </View>
    </ScreenSection>
  );
}

const styles = StyleSheet.create({
  chips: { flexDirection: 'row', flexWrap: 'wrap', gap: spacing.sm },
});
