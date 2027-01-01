// Runs inside Maestro. Waits up to 15 seconds for the email, and puts its code in output.code.
const INBOX = 'http://127.0.0.1:54324/api/v1';
const read = (path) => json(http.get(`${INBOX}/${path}`).body);

const giveUp = Date.now() + 15000;
let code = null;
while (code === null) {
  if (Date.now() > giveUp) throw new Error(`No code came for ${EMAIL}.`);
  const [email] = read(`search?query=${encodeURIComponent(`to:${EMAIL}`)}`).messages;
  if (email) {
    const found = /\b\d{6}\b/.exec(read(`message/${email.ID}`).Text);
    if (!found) throw new Error('The email holds no code.');
    code = found[0];
  } else {
    const next = Date.now() + 250; // a script in Maestro has no timers
    while (Date.now() < next);
  }
}
output.code = code;
