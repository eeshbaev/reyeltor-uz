import { useEffect, useState } from 'react';
import { useTranslation } from 'react-i18next';
import { KeyboardAvoidingView, Modal, Platform, Pressable, StyleSheet, View } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { AppText } from '@/components/ui/AppText';
import { Button } from '@/components/ui/Button';
import { TextField } from '@/components/ui/TextField';
import { radius } from '@/lib/design/radius';
import { spacing } from '@/lib/design/spacing';
import { useFormatPrice } from '@/lib/hooks/useFormatPrice';
import { useTheme } from '@/lib/theme';
import { parseAmountInput, parseDecimalInput } from '@/lib/tools/parseNumeric';
import type { PriceCurrency } from '@/types';
import type { ListingWithPhotos } from '@/types';

interface PriceUpdateModalProps {
  listing: ListingWithPhotos | null;
  saving?: boolean;
  onCancel: () => void;
  onSave: (amount: number, currency: PriceCurrency) => void;
}

function groupDigits(value: string): string {
  return value.replace(/\D/g, '').replace(/\B(?=(\d{3})+(?!\d))/g, ' ');
}

/** Edit a listing's price in the currency it was posted in. Saving also confirms the property is available. */
export function PriceUpdateModal({ listing, saving = false, onCancel, onSave }: PriceUpdateModalProps) {
  const { t } = useTranslation();
  const theme = useTheme();
  const insets = useSafeAreaInsets();
  const { formatPrice, uzsOf } = useFormatPrice();
  const currency: PriceCurrency = listing?.price_currency === 'USD' ? 'USD' : 'UZS';
  const [value, setValue] = useState('');

  useEffect(() => {
    if (!listing) return setValue('');
    setValue(currency === 'USD' ? String(listing.price_original ?? '') : groupDigits(String(listing.price)));
  }, [listing, currency]);

  const next = currency === 'USD' ? parseDecimalInput(value) : parseAmountInput(value);
  const unchanged = currency === 'USD' ? next === (listing?.price_original ?? 0) : next === listing?.price;
  const valid = Number.isFinite(next) && next > 0 && !unchanged;

  return (
    <Modal visible={listing !== null} transparent animationType="fade" onRequestClose={onCancel}>
      <KeyboardAvoidingView style={styles.flex} behavior={Platform.OS === 'ios' ? 'padding' : undefined}>
        <Pressable style={styles.backdrop} onPress={onCancel} accessibilityLabel={t('common.cancel')} />
        <View
          style={[
            styles.sheet,
            { backgroundColor: theme.colors.surfaceElevated, borderColor: theme.colors.border, paddingBottom: insets.bottom + spacing.md },
          ]}
        >
          <AppText variant="h3">{t('priceUpdate.title')}</AppText>
          {listing ? (
            <AppText variant="caption" color="secondary" style={styles.current}>
              {t('priceUpdate.current', { price: formatPrice(uzsOf(listing)) })} {currency === 'USD' ? '· USD' : ''}
            </AppText>
          ) : null}
          <TextField
            label={t('listing.price')}
            value={value}
            onChangeText={(text) => setValue(currency === 'USD' ? text.replace(/[^\d.,]/g, '') : groupDigits(text))}
            keyboardType={currency === 'USD' ? 'decimal-pad' : 'number-pad'}
            autoFocus
            helperText={t('priceUpdate.hint')}
          />
          <Button label={t('common.save')} onPress={() => onSave(next, currency)} disabled={!valid} loading={saving} />
          <Pressable style={styles.cancel} onPress={onCancel} disabled={saving}>
            <AppText variant="label" color="secondary">
              {t('common.cancel')}
            </AppText>
          </Pressable>
        </View>
      </KeyboardAvoidingView>
    </Modal>
  );
}

const styles = StyleSheet.create({
  flex: { flex: 1 },
  backdrop: { flex: 1, backgroundColor: 'rgba(0,0,0,0.45)' },
  sheet: {
    borderTopLeftRadius: radius.xl,
    borderTopRightRadius: radius.xl,
    borderWidth: StyleSheet.hairlineWidth,
    paddingHorizontal: spacing.md,
    paddingTop: spacing.lg,
    gap: spacing.sm,
  },
  current: { marginBottom: spacing.sm },
  cancel: { alignItems: 'center', paddingVertical: spacing.md },
});
