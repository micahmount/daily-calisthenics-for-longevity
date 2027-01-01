// The Feedback screen sends what someone writes to this app's owner, who reads it. It is the only thing the app ever sends.
// It is anonymous: the text and the app's version, nothing else. It shows only at the owner's address, so a copy of this
// app that runs somewhere else has none. To collect your own, put your address and server here.
const FEEDBACK = {
  url: location.hostname === 'dailycalisthenics.app' ? '/api/feedback' : '',
  // Returns nothing when it worked, or else what to tell the person.
  async send(text) {
    try {
      const r = await fetch(this.url, { method: 'POST', headers: { 'content-type': 'application/json' }, body: JSON.stringify({ text, version: document.querySelector('meta[name=version]').content }) });
      return r.ok ? '' : r.status === 429 ? 'Too many tries. Wait a minute, then try again.' : "That didn't work. Try again later.";
    } catch { return 'No connection. Try again when you are online.'; }
  }
};
