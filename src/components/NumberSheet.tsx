import { useRef, useState, type ComponentRef } from 'react';
import { StyleSheet, type TextInput } from 'react-native';

import { AppText } from '@/components/AppText';
import { Button } from '@/components/Button';
import { Sheet } from '@/components/Sheet';
import { readNumber, type Range } from '@/components/step';
import { TextField } from '@/components/TextField';
import { colors, display } from '@/theme';

type Props = Range & { label: string; value: number | null; onChange: (value: number) => void; onClose: () => void };

/** Types a number that is too far away for plus and minus. */
export function NumberSheet({ label, value, min, max, onChange, onClose }: Props) {
  const field = useRef<ComponentRef<typeof TextInput>>(null);
  const [text, setText] = useState(value === null ? '' : String(value));
  const typed = readNumber(text, { min, max });
  const done = () => {
    if (typed === null) return;
    onChange(typed);
    onClose();
  };
  return (
    // Android only opens the keypad once the sheet is there.
    <Sheet title={label} onClose={onClose} onShow={() => field.current?.focus()}>
      <TextField
        ref={field}
        accessibilityLabel={label}
        value={text}
        onChangeText={setText}
        onSubmitEditing={done}
        keyboardType="number-pad"
        selectTextOnFocus
        style={styles.number}
      />
      <Button label="Done" disabled={typed === null} onPress={done} />
      {text !== '' && typed === null && (
        <AppText color={colors.quiet} accessibilityLiveRegion="polite">
          {`Type a number from ${min} to ${max}.`}
        </AppText>
      )}
    </Sheet>
  );
}

const styles = StyleSheet.create({ number: { fontFamily: display.portion.font, fontSize: display.portion.size, textAlign: 'center' } });
