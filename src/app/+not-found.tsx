import { Redirect } from 'expo-router';

/** An address that is not in the app leads to the sign-in or to the person's own view, like "/" does. */
export default function NotFound() {
  return <Redirect href="/" />;
}
