// Whether Twilio really sent a request: https://www.twilio.com/docs/usage/webhooks/webhooks-security
//
// Twilio joins the whole address and every field, sorted by name, and signs that with the account's auth token
// (HMAC-SHA1). It advises against writing this oneself and offers a package of its own, which brings its whole API along.
// This is the one part that is needed, and the tests hold it against signatures from Twilio's documentation.

const encoder = new TextEncoder();

export async function signatureOf(authToken: string, url: string, fields: URLSearchParams): Promise<string> {
  const names = [...new Set(fields.keys())].sort();
  // A field that is there more than once counts with each of its values, once.
  const text = url + names.flatMap((name) => [...new Set(fields.getAll(name))].sort().map((value) => name + value)).join('');
  const key = await crypto.subtle.importKey('raw', encoder.encode(authToken), { name: 'HMAC', hash: 'SHA-1' }, false, ['sign']);
  const signed = await crypto.subtle.sign('HMAC', key, encoder.encode(text));
  return btoa(String.fromCharCode(...new Uint8Array(signed)));
}

/** Without an auth token nothing is right, so a server without its settings lets nobody in. */
export async function isSigned(authToken: string | undefined, url: string, fields: URLSearchParams, signature: string | null): Promise<boolean> {
  if (!authToken || !signature) return false;
  return sameText(await signatureOf(authToken, url, fields), signature);
}

/** Takes as long for a wrong one as for a right one, so that nobody can guess it letter by letter. */
function sameText(a: string, b: string): boolean {
  let different = a.length ^ b.length;
  for (let n = 0; n < a.length; n += 1) different |= a.charCodeAt(n) ^ b.charCodeAt(n);
  return different === 0;
}
