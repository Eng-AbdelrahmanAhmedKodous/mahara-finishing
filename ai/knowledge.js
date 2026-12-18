// بحث في قاعدة معرفة الشركة (BM25). الأسئلة بتتعدل من لوحة التحكم وبتتقرا كل مرة من قاعدة البيانات.
import { all } from '../backend/db.js';
import { normalize } from './nlp.js';

const STOP = new Set('في من علي عن الي ايه اي ده دي هو هي انا انت انتو احنا لو ولا او ما مش عايز عاوز عايزه محتاج ممكن بتاع بتاعي بتاعت كام ازاي هل يا لي عندي عندكم فيه كل بعد قبل مع التشطيب تشطيب شقه الشقه شقتي'.split(' '));
const stem = (w) => {
  let s = w.replace(/^(وال|بال|فال|لل|ال)(?=.{3})/, '').replace(/^[وبهل](?=.{4})/, '');
  return s.replace(/(ات|ين|ها|كم|ه|ي)$/, (x) => (s.length - x.length >= 3 ? '' : x));
};
const tokens = (s) => normalize(s).split(' ').filter((w) => w.length > 1 && !STOP.has(w)).map(stem);

export function search(query, limit = 3) {
  const docs = all('SELECT question,answer,keywords FROM faqs').map((f) => {
    const head = tokens(`${f.question} ${f.keywords}`);
    return { f, words: [...head, ...head, ...tokens(f.answer)] }; // السؤال والكلمات وزنهم أعلى
  });
  const avg = docs.reduce((s, d) => s + d.words.length, 0) / (docs.length || 1);
  const q = [...new Set(tokens(query))];
  return docs.map(({ f, words }) => {
    let score = 0;
    for (const w of q) {
      const tf = words.filter((x) => x === w).length;
      if (!tf) continue;
      const df = docs.filter((d) => d.words.includes(w)).length;
      score += Math.log(1 + (docs.length - df + 0.5) / (df + 0.5)) * (tf * 2.2) / (tf + 1.2 * (0.25 + 0.75 * words.length / avg));
    }
    return { question: f.question, answer: f.answer, score };
  }).filter((r) => r.score > 0).sort((a, b) => b.score - a.score).slice(0, limit);
}
