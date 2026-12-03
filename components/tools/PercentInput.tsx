import { StyleSheet, TextInput, View, type TextInputProps, type ViewStyle } from 'react-native';
import { useNumericText } from '@/components/tools/useNumericText';
import { AppText } from '@/components/ui/AppText';
import { spacing } from '@/lib/design/spacing';
import { toolInputStyle } from '@/lib/design/toolChrome';
import { useTheme } from '@/lib/theme';
import { formatDecimalInput, parseDecimalInput } from '@/lib/tools/parseNumeric';

const parsePercent = (text: string) => parseDecimalInput(text);

interface PercentInputProps extends Omit<TextInputProps, 'value' | 'onChangeText' | 'keyboardType'> {
  value: number;
  onChangeValue: (value: number) => void;
  containerStyle?: ViewStyle;
  fractionDigits?: number;
}

export function PercentInput({
  value,
  onChangeValue,
  style,
  containerStyle,
  fractionDigits = 1,
  placeholder = '0',
  placeholderTextColor,
  ...rest
}: PercentInputProps) {
  const theme = useTheme();
  const { text, onChangeText, onBlur } = useNumericText(value, parsePercent, (v) => formatDecimalInput(v, fractionDigits), onChangeValue);

  return (
    <View style={[styles.row, containerStyle]}>
      <TextInput
        {...rest}
        style={[toolInputStyle(theme), { flex: 1 }, style]}
        value={text}
        onChangeText={onChangeText}
        onBlur={onBlur}
        keyboardType="decimal-pad"
        placeholder={placeholder}
        placeholderTextColor={placeholderTextColor ?? theme.colors.tertiary}
      />
      <AppText variant="caption" color="secondary" style={styles.suffix}>
        %
      </AppText>
    </View>
  );
}

const styles = StyleSheet.create({
  row: { flexDirection: 'row', alignItems: 'center', gap: spacing.sm },
  suffix: { minWidth: 16, fontWeight: '600' },
});
