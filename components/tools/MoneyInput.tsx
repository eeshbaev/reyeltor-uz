import { StyleSheet, TextInput, View, type TextInputProps, type ViewStyle } from 'react-native';
import { useNumericText } from '@/components/tools/useNumericText';
import { AppText } from '@/components/ui/AppText';
import { spacing } from '@/lib/design/spacing';
import { toolInputStyle } from '@/lib/design/toolChrome';
import { useTheme } from '@/lib/theme';
import { formatDecimalInput, formatIntegerInput, parseAmountInput, parseDecimalInput } from '@/lib/tools/parseNumeric';

interface MoneyInputProps extends Omit<TextInputProps, 'value' | 'onChangeText' | 'keyboardType'> {
  value: number;
  onChangeValue: (value: number) => void;
  containerStyle?: ViewStyle;
  suffix?: string;
  /** 0 = whole numbers, 2 = cents for USD */
  decimals?: number;
}

export function MoneyInput({
  value,
  onChangeValue,
  style,
  containerStyle,
  suffix = 'UZS',
  decimals = 0,
  placeholder = '0',
  placeholderTextColor,
  ...rest
}: MoneyInputProps) {
  const theme = useTheme();
  const parse = decimals > 0 ? parseDecimalInput : parseAmountInput;
  const format = (v: number) => (decimals > 0 ? formatDecimalInput(v, decimals) : formatIntegerInput(v));
  const { text, onChangeText, onBlur } = useNumericText(value, parse, format, onChangeValue);

  return (
    <View style={[styles.row, containerStyle]}>
      <TextInput
        {...rest}
        style={[
          toolInputStyle(theme),
          { flex: 1 },
          style,
        ]}
        value={text}
        onChangeText={onChangeText}
        onBlur={onBlur}
        keyboardType={decimals > 0 ? 'decimal-pad' : 'numeric'}
        placeholder={placeholder}
        placeholderTextColor={placeholderTextColor ?? theme.colors.tertiary}
      />
      {suffix ? (
        <AppText variant="caption" color="secondary" style={styles.suffix}>
          {suffix}
        </AppText>
      ) : null}
    </View>
  );
}

const styles = StyleSheet.create({
  row: { flexDirection: 'row', alignItems: 'center', gap: spacing.sm },
  suffix: { minWidth: 32, fontWeight: '600' },
});
