// Finds places however people spell them: "St Sophia", "ayasofya", "bucoleon", "walls theodosian", "Αγία Σοφία".
const SAINT = new Set('st sts saint saints hagia hagios hagioi haghia agia aghia agios agioi aya ayia ayios ayii santa san holy αγια αγιος αγιοι αγιων'.split(' '))
const SKIP = new Set('the of and a an in on at to by'.split(' '))
/** Lower case without accents, apostrophes or punctuation. */
const plain = (t) => (t ?? '').normalize('NFD').replace(/[\u0300-\u036f]/g, '').toLowerCase().replaceAll('ı', 'i').replaceAll('ς', 'σ').replace(/[’'`´]/g, '').replace(/[^\p{L}\p{N}]+/gu, ' ').trim()
/** Greek, Latin, Turkish and English spellings of one word end up the same. */
function sound(w) {
  if (SAINT.has(w)) return 'saint'
  if (/^[α-ω]/.test(w)) return w.replace(/(ος|οσ|ον|ου|ησ|ασ)$/, '')
  let s = w.replace(/(ch|sh|x|s)es$/, '$1').replace(/([^suoi])s$/, '$1')
  s = s.replace(/our\b/, 'or').replaceAll('ph', 'f').replaceAll('th', 't').replace(/ch|kh|ck|qu|c|q/g, 'k').replaceAll('ou', 'u').replace(/ae|ai|oe/g, 'e').replaceAll('ei', 'i').replaceAll('y', 'i').replaceAll('w', 'v').replace(/(.)\1/g, '$1')
  return s.length > 5 ? s.replace(/(os|us|on|um|ios|ius|ion|ium)$/, '') : s
}
const words = (t) => plain(t).split(' ').filter((w) => w && !SKIP.has(w)).map(sound)

/** Number of typing errors between a and b, counted up to `max`. */
function errors(a, b, max) {
  if (Math.abs(a.length - b.length) > max) return max + 1
  let row = Array.from({ length: b.length + 1 }, (_, i) => i)
  for (let i = 1; i <= a.length; i++) {
    const next = [i]
    for (let j = 1; j <= b.length; j++) next[j] = Math.min(row[j] + 1, next[j - 1] + 1, row[j - 1] + (a[i - 1] === b[j - 1] ? 0 : 1))
    row = next
  }
  return row[b.length]
}
const fits = (q, w) => (q === w ? 1 : w.startsWith(q) ? 0.8 : w.length > 4 && q.startsWith(w) && q.length - w.length < 3 ? 0.6 : q.length > 3 && w.includes(q) ? 0.4 : 0)
const nearly = (q, w) => {
  const max = q.length > 7 ? 2 : q.length > 3 ? 1 : 0
  return max && errors(q, w.slice(0, Math.max(q.length, w.length - 1)), max) <= max ? 0.3 : 0
}

/** items: [{ fields: [[text, weight], …], text, … }]. find(query) gives [{ item, score }], best first. */
export class Search {
  constructor(items) {
    this.items = items.map((item) => ({ item, fields: item.fields.filter(([t]) => t).map(([t, k]) => ({ k, w: words(t) })), text: null }))
  }
  find(query) {
    const q = words(query)
    if (!q.length) return []
    const rate = (e, how) => {
      let sum = 0
      for (const t of q) {
        let best = 0
        for (const f of e.fields) for (const w of f.w) best = Math.max(best, how(t, w) * f.k)
        if (!best) return 0
        sum += best
      }
      // The whole name, and nothing else.
      const whole = Math.max(0, ...e.fields.map((f) => (f.w.length === q.length && q.every((t) => f.w.some((w) => how(t, w) === 1)) ? f.k : 0)))
      return sum / q.length + whole * 0.3
    }
    const run = (score) => this.items.map((e) => ({ item: e.item, score: score(e) })).filter((r) => r.score > 0).sort((a, b) => b.score - a.score)
    let out = run((e) => rate(e, fits))
    if (!out.length) out = run((e) => rate(e, nearly) || rate(e, (a, b) => fits(a, b) || nearly(a, b)))
    // Last: a word from the notes.
    if (!out.length) out = run((e) => ((e.text ??= words(e.item.text)), q.every((t) => e.text.some((w) => fits(t, w) >= 0.8)) ? 0.1 : 0))
    return out
  }
}
