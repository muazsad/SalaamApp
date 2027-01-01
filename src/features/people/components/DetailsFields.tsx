import { AppText } from '@/components/AppText';
import { Field } from '@/components/Field';
import { EmailField } from '@/features/auth/components/EmailField';
import { testSite } from '@/features/test-site';
import { colors } from '@/theme';

import { type DetailsDraft, type DetailsProblems, MAX_NAME } from '../form';

type Props = {
  draft: DetailsDraft;
  onChange: (changes: Partial<DetailsDraft>) => void;
  problems: DetailsProblems;
  /** Phone numbers are only for texting parents, so a teacher is not asked for one. */
  withPhone: boolean;
};

/** Who someone is and how to reach them. */
export function DetailsFields({ draft, onChange, problems, withPhone }: Props) {
  return (
    <>
      <Field label="Full name" value={draft.name} onChangeText={(name) => onChange({ name })} problem={problems.name} maxLength={MAX_NAME} autoCorrect={false} />
      <EmailField value={draft.email} onChangeText={(email) => onChange({ email })} problem={problems.email} autoComplete="off" />
      {withPhone && (
        <>
          <Field label="Phone number, for texts" value={draft.phone} onChangeText={(phone) => onChange({ phone })} problem={problems.phone} inputMode="tel" autoComplete="off" />
          <AppText variant="label" color={colors.quiet}>
            They sign in with the email. With only a phone number they cannot sign in. Texts need an agreement too, which is recorded on their page.
          </AppText>
        </>
      )}
      {testSite && <testSite.MadeUpOnly />}
    </>
  );
}
