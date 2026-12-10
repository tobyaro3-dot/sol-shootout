// Name tags: first name + last initial only ("Marcus L."), shown just to people you play with.
// Letters only, so no numbers, links or handles; bad words are refused, including disguised ones.
const STRONG = ['fuck', 'fuk', 'shit', 'cunt', 'bitch', 'nigg', 'nigga', 'faggot', 'whore', 'slut', 'porn', 'pussy', 'penis', 'vagina', 'rape', 'nazi', 'hitler'];
const EXACT = ['ass', 'arse', 'butt', 'poop', 'pee', 'sex', 'sexy', 'boob', 'boobs', 'tit', 'tits', 'damn', 'hell', 'crap', 'piss', 'cock', 'fag', 'hoe', 'kkk', 'snap', 'snapchat', 'insta', 'instagram', 'tiktok', 'discord', 'admin', 'coach'];
const LEET = { 0: 'o', 1: 'i', 3: 'e', 4: 'a', 5: 's', 7: 't', 8: 'b', '@': 'a', $: 's', '!': 'i' };
const squash = s => s.toLowerCase().replace(/[013457 8@$!]/g, c => LEET[c] || '').replace(/[^a-z]/g, '').replace(/(.)\1+/g, '$1');

export function isRude(raw) {
  const s = squash(String(raw)), plain = String(raw).toLowerCase().replace(/[^a-z]/g, '');
  return STRONG.some(w => s.includes(w.replace(/(.)\1+/g, '$1')) || plain.includes(w)) || EXACT.includes(plain) || EXACT.includes(s);
}

/* returns "Marcus L." or null if it isn't a clean first name + one-letter initial */
export function cleanTag(first, initial) {
  if (typeof first !== 'string' || typeof initial !== 'string') return null;
  const f = first.trim(), i = initial.trim();
  if (!/^[A-Za-z][A-Za-z'-]{1,11}$/.test(f) || !/^[A-Za-z]$/.test(i)) {
    // let disguised rude words fall through to the same refusal
    return null;
  }
  if (isRude(f)) return null;
  const name = f.toLowerCase().replace(/(^|[-'])([a-z])/g, (_, a, b) => a + b.toUpperCase());
  return `${name} ${i.toUpperCase()}.`;
}
