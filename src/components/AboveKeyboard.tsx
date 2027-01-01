import type { PropsWithChildren } from 'react';
import { KeyboardAvoidingView, Platform, StyleSheet } from 'react-native';

/**
 * Keeps what is in it above the keyboard. Android draws the keyboard over the app, so the room for a scrolling
 * part has to get smaller, and then it shows the field that is being typed in. On an iPhone the scrolling part
 * does this by itself, with `automaticallyAdjustKeyboardInsets`.
 */
export function AboveKeyboard({ children }: PropsWithChildren) {
  return (
    <KeyboardAvoidingView style={styles.all} behavior="padding" enabled={Platform.OS === 'android'}>
      {children}
    </KeyboardAvoidingView>
  );
}

const styles = StyleSheet.create({ all: { flex: 1 } });
