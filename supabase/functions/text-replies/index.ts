// Twilio calls this when a parent replies to a text, and when it knows what became of one (section 23 of docs/SPEC.md).
// Everyone on the internet can reach it, so it does nothing before it has seen Twilio's signature. It works also while
// texting is switched off, because a STOP always counts. Nothing of a reply is kept or logged.
import { withSupabase } from '@supabase/server';

import type { Database } from '../../../src/types/database.ts';
import { repliesUrl } from '../_shared/text-settings.ts';
import { help, readReply, stopped, twilioKnows, type Word } from '../_shared/texting.ts';
import { isSigned } from './signature.ts';

// All that is used of Deno, so that `npm run check` can read this file without Deno's own types.
declare const Deno: { env: { get(name: string): string | undefined } };

const MOST_BYTES = 20_000; // a text has at most 1,600 letters
const OPTED_OUT = '21610';

const databaseUrl = Deno.env.get('SUPABASE_URL') ?? '';

/** What Twilio sends on to the phone. Without words it sends nothing. */
const answer = (words?: string) =>
  new Response(`<?xml version="1.0" encoding="UTF-8"?><Response>${words ? `<Message>${escape(words)}</Message>` : ''}</Response>`, {
    headers: { 'content-type': 'text/xml; charset=utf-8' },
  });
const escape = (text: string) => text.replace(/[&<>]/g, (letter) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;' })[letter] ?? '');

export default {
  fetch: withSupabase<Database>({ auth: 'none', errors: { detailed: false } }, async (request, { supabaseAdmin }) => {
    if (request.method !== 'POST') return new Response(null, { status: 405 });
    const address = repliesUrl((name) => Deno.env.get(name), databaseUrl);
    const text = await bodyOf(request);
    if (text === null) return new Response(null, { status: 413 });
    const fields = new URLSearchParams(text);
    const { search, searchParams } = new URL(request.url);
    // The address is the one that Twilio was given, and not the one that the request claims.
    if (address === null || !(await isSigned(Deno.env.get('TWILIO_AUTH_TOKEN'), address + search, fields, request.headers.get('x-twilio-signature')))) {
      return new Response(null, { status: 403 });
    }

    /** A STOP must not get lost because the database was busy for a moment, and Twilio does not ask again. */
    const save = async <T>(ask: () => PromiseLike<{ data: T; error: unknown }>): Promise<T> => {
      for (let tries = 1; ; tries += 1) {
        const { data, error } = await ask();
        if (!error) return data;
        if (tries === 3) throw error;
        await new Promise((resolve) => setTimeout(resolve, tries * 300));
      }
    };

    try {
      const status = fields.get('MessageStatus');
      const sid = fields.get('MessageSid') ?? '';
      if (status !== null) {
        const id = Number(searchParams.get('text'));
        const arrived = status === 'delivered';
        if (!Number.isSafeInteger(id) || id < 1 || sid === '' || !(arrived || status === 'undelivered' || status === 'failed')) return answer();
        const code = fields.get('ErrorCode') ?? '';
        const why = code === OPTED_OUT ? 'opted_out' : /^\d{1,6}$/.test(code) ? `twilio_${code}` : 'not_delivered';
        await save(() => supabaseAdmin.rpc('text_outcome', { p_id: id, p_sid: sid, p_arrived: arrived, p_why: why }));
        return answer();
      }

      const reply = fields.get('Body') ?? '';
      // With Advanced Opt-Out, Twilio says here what it has understood. It has then answered already.
      const understood = { STOP: 'stop', START: 'start', HELP: 'help' }[fields.get('OptOutType') ?? ''] as Word | undefined;
      // A STOP that either of us understands is one.
      const own = readReply(reply);
      const word = own === 'stop' ? own : (understood ?? own);
      const phone = fields.get('From') ?? '';
      if (word === null) return answer();
      const [school] = (await save(() => supabaseAdmin.rpc('text_reply', { p_phone: phone, p_word: word }))) ?? [];
      if (understood || !school || (word !== 'help' && twilioKnows(reply))) return answer();
      if (word === 'help') return answer(help(school.school_name, school.contact));
      return word === 'stop' ? answer(stopped(school.school_name)) : answer();
    } catch (error) {
      console.error('text-replies:', typeof error === 'object' && error !== null && 'code' in error ? String(error.code) : 'unknown');
      return new Response(null, { status: 500 });
    }
  }),
};

/** The body as text, or null when it is longer than anything that Twilio sends. */
async function bodyOf(request: Request): Promise<string | null> {
  if (Number(request.headers.get('content-length') ?? 0) > MOST_BYTES) return null;
  const text = await request.text();
  return text.length > MOST_BYTES ? null : text;
}
