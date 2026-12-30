// Requests for new exercises. The text is checked here before it goes to GitHub, and again on GitHub by
// scripts/check-request.mjs, because anyone can get around a check that only runs on their own phone.
const Wish = {
  max: 500,
  // Tidies the text and says what is wrong with it: { text } or { error }.
  check(raw) {
    const text = String(raw).normalize('NFC').replace(/\s+/g, ' ').replace(/[\p{Default_Ignorable_Code_Point}\p{Cc}]/gu, '').trim();
    if (text.length < 10 || !/\p{L}{3}/u.test(text)) return { error: 'Say a little more, so we know which exercise you mean.' };
    if (text.length > Wish.max) return { error: `Keep it under ${Wish.max} characters. It is ${text.length} now.` };
    if (/:\/\/|\bwww\.|[\p{L}\p{N}-]\.\p{L}{2,}|\d+(\.\d+){3}/iu.test(text)) return { error: 'Leave out links and web addresses. If there are none, put a space after each period.' };
    // Only letters, numbers and everyday punctuation. This keeps out code, HTML, @mentions and Markdown.
    const odd = [...new Set(text.match(/[^\p{L}\p{M}\p{N} .,:!?'"()/&%+°×‘’“”–—…-]/gu))];
    if (odd.length) return { error: `Use only words, numbers and simple punctuation. Take out: ${odd.slice(0, 8).join(' ')}` };
    return { text };
  },
  // Opens the form in .github/ISSUE_TEMPLATE/exercise-request.yml with the text filled in.
  link: text => 'https://github.com/micahmount/daily-calisthenics-for-longevity/issues/new?' + new URLSearchParams({ template: 'exercise-request.yml', exercise: text })
};
