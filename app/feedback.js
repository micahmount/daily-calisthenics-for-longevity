// The Feedback screen sends what someone writes to this app's owner, who reads it. It is the only thing the app ever sends.
// That is the text, the app's version and, only if they want a reply, the email address they typed. It shows only at the owner's address, so a copy of this
// app that runs somewhere else has none. To collect your own, put your address and server here.
const BAD_EMAIL = 'Check your email address, or leave it empty.';
const FEEDBACK = {
  url: location.hostname === 'dailycalisthenics.app' ? '/api/feedback' : '',
  // Returns nothing when it worked, or else what to tell the person.
  async send(text, email) {
    try {
      const r = await fetch(this.url, { method: 'POST', headers: { 'content-type': 'application/json' }, body: JSON.stringify({ text, ...(email && { email }), version: document.querySelector('meta[name=version]').content }) });
      return r.ok ? '' : { 400: BAD_EMAIL, 429: 'Too many tries. Wait a minute, then try again.' }[r.status] || "That didn't work. Try again later.";
    } catch { return 'No connection. Try again when you are online.'; }
  }
};
