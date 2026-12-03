import { useCallback, useEffect, useState } from 'react';

/**
 * Keeps the text the user is typing separately from the number it stands for.
 * While typing, the text is never rewritten (so "12." or "12," survive until the next digit).
 * The text is only re-formatted when the number changes from outside, or on blur.
 */
export function useNumericText(
  value: number,
  parse: (text: string) => number,
  format: (value: number) => string,
  onChangeValue: (value: number) => void,
) {
  const [text, setText] = useState(() => (value > 0 ? format(value) : ''));

  useEffect(() => {
    if (parse(text) !== value) {
      setText(value > 0 ? format(value) : '');
    }
  }, [value, text, parse, format]);

  const onChangeText = useCallback(
    (next: string) => {
      setText(next);
      onChangeValue(parse(next));
    },
    [onChangeValue, parse],
  );

  const onBlur = useCallback(() => {
    setText(value > 0 ? format(value) : '');
  }, [format, value]);

  return { text, onChangeText, onBlur };
}
