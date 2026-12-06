// Narration with the macOS "Samantha" voice: one clip per sentence, laid end to end with short
// pauses. Writes src/words.ts: CLIPS (audio placement), WORDS (caption timings), SCENES (start of each scene).
import { execFileSync } from 'node:child_process';
import { writeFileSync, mkdirSync } from 'node:fs';

const RATE = process.env.RATE || '185';
// [scene, caption text, spoken text (optional)]
const S = [
  ['hook', 'It is December. Your out-of-office says: back January fifth.'],
  ['hook', 'And your team spends two weeks guessing.'],
  ['title', 'This is Stand-In: an out-of-office that actually answers.', 'This is Stand in: an out of office that actually answers!'],
  ['create', 'Before you leave, empty your head into one box.'],
  ['create', 'Netlify AI Gateway turns it into a clean handoff, and strips anything that looks like a password.'],
  ['stress', 'Then it stress-tests the handoff: the questions your team will ask, graded covered, thin, or missing.', 'Then it stress tests the handoff: the questions your team will ask, graded covered, thin, or missing.'],
  ['stress', 'Patch the holes before you go.'],
  ['ask', 'While you are away, your team asks your stand-in. It answers only from your handoff.', 'While you are away, your team asks your stand in. It answers only from your handoff.'],
  ['ask', 'When it does not know, it says so, and saves the question in Netlify Database.'],
  ['learn', 'Reply once from your desk, and the stand-in learns it. The next person gets the answer.', 'Reply once from your desk, and the stand in learns it. The next person gets the answer.'],
  ['back', 'When you are back, one click reads the whole log: themes, open loops with names, and fixes for next time.'],
  ['close', 'Stand-In. Leave a stand-in, not a mess!', 'Stand in. Leave a stand in, not a mess!'],
];

mkdirSync('public/vo', { recursive: true });
const clips = [];
const words = [];
const scenes = {};
let t = 0.3;
let prevScene = null;
S.forEach(([scene, text, spoken], i) => {
  if (prevScene && scene !== prevScene) t += 0.55;
  if (!(scene in scenes)) scenes[scene] = Number(Math.max(0, t - 0.25).toFixed(3));
  prevScene = scene;
  const aiff = `/tmp/si_vo_${i}.aiff`;
  const wav = `public/vo/s${String(i).padStart(2, '0')}.wav`;
  execFileSync('say', ['-v', 'Samantha', '-r', RATE, '-o', aiff, spoken || text]);
  execFileSync('afconvert', ['-f', 'WAVE', '-d', 'LEI16@44100', aiff, wav]);
  const dur = Number(/estimated duration: ([\d.]+)/.exec(execFileSync('afinfo', [wav]).toString())[1]);
  clips.push({ src: wav.replace('public/', ''), at: Number(t.toFixed(3)), dur: Number(dur.toFixed(3)) });
  const ws = text.split(' ');
  const weight = ws.map((w) => w.replace(/[^A-Za-z0-9]/g, '').length + 2);
  const total = weight.reduce((a, b) => a + b, 0);
  const pad = Math.min(0.12, dur * 0.05);
  let x = t + pad;
  ws.forEach((w, k) => {
    const d = (weight[k] / total) * (dur - 2 * pad);
    words.push({ t: w, s: Number(x.toFixed(3)), e: Number((x + d * 0.9).toFixed(3)) });
    x += d;
  });
  t += dur + 0.3;
});
console.log('narration ends at', t.toFixed(2), scenes);
writeFileSync('src/words.ts', `// Narration: macOS "Samantha" voice, one clip per sentence (make-voice.mjs). Word times are spread over each clip.\nexport const CLIPS = ${JSON.stringify(clips)};\nexport const WORDS = ${JSON.stringify(words)};\nexport const SCENES: Record<string, number> = ${JSON.stringify(scenes)};\nexport const END = ${t.toFixed(3)};\n`);
