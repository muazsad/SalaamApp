// Creates, changes and removes logins, for admins only. It uses the server's own rights, which no
// rule in the database holds back, so the first thing it does is look at who is asking.
import { type SupabaseContext, withSupabase } from '@supabase/server';

import type { Database } from '../../../src/types/database.ts';
import { type Details, isOnlyAdmin, LAST_ADMIN, type NewPerson, type PeopleProblem, SESSION_ENDED } from '../_shared/people.ts';
import { Input } from './input.ts';

type Server = SupabaseContext<Database>['supabaseAdmin'];
type Caller = SupabaseContext<Database>['supabase'];
type Result = { person_id: string } | { problem: PeopleProblem };

const STATUS: Record<PeopleProblem, number> = {
  not_admin: 403,
  invalid: 400,
  email_taken: 409,
  phone_taken: 409,
  email_needed: 409,
  last_admin: 409,
  not_found: 404,
  failed: 500,
};

export default {
  fetch: withSupabase<Database>({ auth: 'user', errors: { detailed: false } }, async (request, { supabase, supabaseAdmin, userClaims }) => {
    const answer = (result: Result) =>
      Response.json(result, { status: 'problem' in result ? STATUS[result.problem] : 200 });
    try {
      if (!userClaims || !(await isAdmin(supabase, userClaims.id))) return answer({ problem: 'not_admin' });
      const input = Input.safeParse(await request.json().catch(() => null)); // null when it is not JSON
      if (!input.success) return answer({ problem: 'invalid' });
      switch (input.data.action) {
        case 'add':
          return answer(await add(supabaseAdmin, input.data));
        case 'change':
          return answer(await change(supabaseAdmin, input.data.person_id, input.data.details));
        case 'remove':
          return answer(await remove(supabaseAdmin, input.data.person_id));
      }
    } catch (error) {
      console.error('manage-people:', codeOf(error)); // never the message, which can hold a name or an email
      return answer({ problem: 'failed' });
    }
  }),
};

/**
 * Asked of the database each time, because a login stays valid for a while after someone is made inactive. And asked
 * as the caller, because then the database also refuses a session that has ended.
 */
async function isAdmin(caller: Caller, personId: string): Promise<boolean> {
  const { data, error } = await caller.from('staff').select('is_admin, is_active').eq('profile_id', personId).maybeSingle();
  if (error?.code === SESSION_ENDED) return false;
  if (error) throw error;
  return data !== null && data.is_admin && data.is_active;
}

/** The login first, already confirmed, then its rows. If one of those fails, the login goes again. */
async function add(server: Server, { details, staff, child_ids }: NewPerson): Promise<Result> {
  const login = () =>
    server.auth.admin.createUser(
      details.email !== null ? { email: details.email, email_confirm: true } : { phone: details.phone ?? undefined, phone_confirm: true },
    );
  let created = await login();
  if (created.error?.code === 'email_exists' && details.email !== null && (await removeUnused(server, details.email))) {
    created = await login();
  }
  if (created.error) {
    if (created.error.code === 'email_exists') return { problem: 'email_taken' };
    if (created.error.code === 'phone_exists') return { problem: 'phone_taken' };
    throw created.error;
  }

  const { id } = created.data.user;
  try {
    must(await server.from('profiles').insert({ id, ...details }));
    if (staff) {
      const { class_ids, ...row } = staff;
      must(await server.from('staff').insert({ profile_id: id, ...row }));
      if (class_ids.length > 0) must(await server.from('class_teachers').insert(class_ids.map((class_id) => ({ class_id, teacher_id: id }))));
    }
    if (child_ids.length > 0) must(await server.from('guardians').insert(child_ids.map((student_id) => ({ profile_id: id, student_id }))));
  } catch (error) {
    // Deleting the login also deletes every row that was made for it.
    must(await server.auth.admin.deleteUser(id));
    const problem = rowProblem(error);
    if (problem) return { problem };
    throw error;
  }
  return { person_id: id };
}

/**
 * Removes a login that has this email but belongs to nobody at the school. It can only be left over
 * from an earlier try that was cut off halfway, and would keep the email from ever being added.
 */
async function removeUnused(server: Server, email: string): Promise<boolean> {
  // The only way to look a login up by its email. Nothing is sent.
  const { data, error } = await server.auth.admin.generateLink({ type: 'recovery', email });
  if (error) throw error;
  if (!data.user) return false;
  const { data: profile, error: notRead } = await server.from('profiles').select('id').eq('id', data.user.id).maybeSingle();
  if (notRead) throw notRead;
  if (profile) return false;
  must(await server.auth.admin.deleteUser(data.user.id));
  return true;
}

/** The profile first, because it says whose email or phone number it already is. Then the login. */
async function change(server: Server, id: string, details: Details): Promise<Result> {
  const { data: before, error } = await server.from('profiles').select('full_name, email, phone, sms_agreed_at').eq('id', id).maybeSingle();
  if (error) throw error;
  if (!before) return { problem: 'not_found' };
  // A login cannot lose its email again, so the person could still sign in with the old one.
  if (before.email !== null && details.email === null) return { problem: 'email_needed' };

  // Someone agreed to be texted on one number, not on every number they will ever have.
  const sms_agreed_at = details.phone === before.phone ? before.sms_agreed_at : null;
  const saved = await server.from('profiles').update({ ...details, sms_agreed_at }).eq('id', id);
  if (saved.error) {
    const problem = rowProblem(saved.error);
    if (problem) return { problem };
    throw saved.error;
  }
  try {
    if (details.email !== null && details.email !== before.email) {
      // The new password, which nobody knows, signs out whoever used the old address. Everyone signs
      // in with a code, so nobody misses it. Only the app stores' reviewers have a password.
      const password = crypto.randomUUID();
      must(await server.auth.admin.updateUserById(id, { email: details.email, email_confirm: true, password }));
    }
    // Only the login of someone without an email holds the phone number.
    if (before.email === null && details.phone !== null && details.phone !== before.phone) {
      must(await server.auth.admin.updateUserById(id, { phone: details.phone, phone_confirm: true }));
    }
  } catch (notChanged) {
    must(await server.from('profiles').update(before).eq('id', id));
    throw notChanged;
  }
  return { person_id: id };
}

/** Deletes the login and everything about the person. The students' records stay. */
async function remove(server: Server, id: string): Promise<Result> {
  const { data: admins, error } = await server.from('staff').select('profile_id').eq('is_admin', true).eq('is_active', true);
  if (error) throw error;
  if (isOnlyAdmin(id, admins)) return { problem: 'last_admin' };
  const removed = await server.auth.admin.deleteUser(id);
  // Not there any more is what was asked for.
  if (removed.error && removed.error.code !== 'user_not_found') throw removed.error;
  return { person_id: id };
}

/** Goes on only when the server did what was asked. */
function must({ error }: { error: unknown }): void {
  if (error) throw error;
}

const field = (error: unknown, name: string): string => {
  const value = typeof error === 'object' && error !== null && name in error ? (error as Record<string, unknown>)[name] : undefined;
  return typeof value === 'string' ? value : '';
};
const codeOf = (error: unknown) => field(error, 'code') || 'unknown';

/** What the database's own rules say about a row that was refused, or null when it is something else. */
function rowProblem(error: unknown): PeopleProblem | null {
  const code = codeOf(error);
  if (code === LAST_ADMIN) return 'last_admin';
  if (code === '23503') return 'not_found'; // a class or a child that was deleted meanwhile
  if (code !== '23505') return null;
  const message = field(error, 'message');
  if (message.includes('profiles_email_key')) return 'email_taken';
  if (message.includes('profiles_phone_key')) return 'phone_taken';
  return null;
}
