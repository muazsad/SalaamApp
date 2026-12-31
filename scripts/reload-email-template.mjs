import { spawnSync } from 'node:child_process';

/**
 * For the local stack only. After a start or a reset, its sign-in service cannot read our email
 * template for the first ten seconds or so, and sends Supabase's own email, which has no code in it.
 * Restarting the service makes it read the template now. The address is the local API's.
 */
export async function reloadEmailTemplate(address) {
  spawnSync('docker', ['restart', 'supabase_auth_controlpad'], { stdio: 'ignore' });
  for (let tries = 0; tries < 30; tries++) {
    await new Promise((resolve) => setTimeout(resolve, 1000));
    const response = await fetch(`${address}/auth/v1/health`).catch(() => null); // not back yet
    if (response?.ok) return;
  }
  throw new Error('The local sign-in service did not come back after a restart.');
}
