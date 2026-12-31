import { Redirect } from 'expo-router';

// Until there is a sign-in, the app opens where a teacher would land.
export default function Index() {
  return <Redirect href="/staff/record" />;
}
