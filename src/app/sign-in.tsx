import { Screen } from '@/components/Screen';
import { SignInForm } from '@/features/auth/components/SignInForm';
import { testSite } from '@/features/test-site';

export default function SignIn() {
  return (
    <Screen>
      {testSite ? <testSite.TryAs /> : <SignInForm />}
    </Screen>
  );
}
