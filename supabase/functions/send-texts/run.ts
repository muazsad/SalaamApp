// One run of the sender of texts, from section 23 of docs/SPEC.md. Which texts may go is decided in the database, right
// before they go. The service is handed in, so that a test can stand in for it.
import type { SupabaseContext } from '@supabase/server';

import type { Database } from '../../../src/types/database.ts';
import { textOf, type TextKind } from '../_shared/texting.ts';
import type { Outcome, TextService } from './twilio.ts';

type Server = SupabaseContext<Database>['supabaseAdmin'];
export type Run = {
  server: Server;
  service: TextService;
  /** No text is begun after this moment, so that one run ends before the next begins. */
  until: number;
};

/** Few, because a STOP that comes in after they were handed out is too late for them. */
const AT_ONCE = 10;

/** The answer holds numbers and error codes only, never a name or a phone number. */
export async function sendTexts({ server, service, until }: Run): Promise<{ sent: number; failed: string[] }> {
  let sent = 0;
  const failed = new Set<string>();
  while (Date.now() < until) {
    const due = must(await server.rpc('claim_due_texts', { p_limit: AT_ONCE })) ?? [];
    const outcomes = await Promise.all(
      due.map(async ({ id, phone, kind, title, body, school_name, attempts, queued_at }) => {
        const text = { id, to: phone, body: textOf({ kind: kind as TextKind, title, body, school_name }) };
        const outcome = await sendOnce(service, text, attempts, new Date(queued_at));
        await note(server, id, outcome);
        return outcome;
      }),
    );
    for (const outcome of outcomes) {
      if (outcome.status === 'accepted') sent += 1;
      else {
        failed.add(outcome.why);
        console.error(`send-texts: not sent: ${outcome.why}`);
      }
    }
    if (due.length < AT_ONCE) break;
  }
  return { sent, failed: [...failed] };
}

/**
 * Twilio has no way to say "this is the same text again". So one that was tried before, and may have got through without
 * an answer, is first looked for in Twilio's own list. When that cannot be read either, it is left for later.
 */
async function sendOnce(service: TextService, text: Parameters<TextService['send']>[0], attempts: number, since: Date): Promise<Outcome> {
  if (attempts > 1) {
    const found = await service.find(text, since);
    if (found === 'unknown') return { status: 'unknown', why: 'cannot_look' };
    if (found) return { status: 'accepted', sid: found.sid };
  }
  return service.send(text);
}

/** Until this is saved, a crash means that the text is looked for next time. */
async function note(server: Server, id: number, outcome: Outcome): Promise<void> {
  const save = () =>
    outcome.status === 'accepted'
      ? server.rpc('text_accepted', { p_id: id, p_sid: outcome.sid })
      : server.rpc('text_refused', { p_id: id, p_why: outcome.why, p_final: outcome.status === 'refused' && outcome.final });
  const { error } = await save();
  if (!error) return;
  const again = await save(); // once more, because otherwise it stays open until the next try
  if (again.error) console.error('send-texts: not saved:', codeOf(again.error));
}

function must<T>({ data, error }: { data: T; error: unknown }): T {
  if (error) throw error;
  return data;
}

export const codeOf = (error: unknown): string => {
  const code = typeof error === 'object' && error !== null && 'code' in error ? error.code : undefined;
  return typeof code === 'string' && code !== '' ? code : 'unknown';
};
