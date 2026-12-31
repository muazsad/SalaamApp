import type { ComponentProps } from 'react';

import { Field } from './Field';

export function EmailField(props: Omit<ComponentProps<typeof Field>, 'label'>) {
  return (
    <Field
      label="Email"
      autoCapitalize="none"
      autoComplete="email"
      autoCorrect={false}
      inputMode="email"
      {...props}
    />
  );
}
