// Runs once before each `npm run ...:test` that uses Jest here, so that none of them fails because of midnight.
const { execFileSync } = require('node:child_process');

const { isOld, waitForMidnight } = require('./school-day.ts');

const ADMIN = '00000000-0000-4000-8000-000000000001';

/** The logins of the made-up school are made when it is loaded, and nothing changes that moment later. */
async function loadedAt() {
  const response = await fetch(`${process.env.EXPO_PUBLIC_SUPABASE_URL}/auth/v1/admin/users/${ADMIN}`, { headers: { apikey: process.env.LOCAL_SECRET_KEY } });
  const { created_at } = await response.json();
  if (!created_at) throw new Error('The made-up school is not there. To load it: npx supabase db reset');
  return new Date(created_at);
}

module.exports = async () => {
  const wait = waitForMidnight(new Date());
  if (wait > 0) {
    console.log(`It is almost midnight at the made-up school. Waiting ${Math.ceil(wait / 1000)} seconds.`);
    await new Promise((resolve) => setTimeout(resolve, wait + 1000));
  }
  if (!isOld(await loadedAt(), new Date())) return;
  if (!process.env.CI) {
    // Someone may still want what they typed into it.
    console.warn('The made-up school was loaded on another day, so a check can fail. To load it again: npx supabase db reset');
    return;
  }
  console.log('The made-up school was loaded on another day. Loading it again.');
  execFileSync('npx', ['supabase', 'db', 'reset'], { stdio: 'inherit' });
};
