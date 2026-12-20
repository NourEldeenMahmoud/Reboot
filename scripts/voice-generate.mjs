/**
 * Generate HUB voice clips with Gemini TTS from src/game/content/voice/hubVoiceLines.json.
 *
 *   node scripts/voice-generate.mjs                 # every missing or changed clip
 *   node scripts/voice-generate.mjs --only 1.intro.1,nudge.idle_in_lesson
 *   node scripts/voice-generate.mjs --lang ar --force
 *   node scripts/voice-generate.mjs --dry-run       # list what would be generated
 *   node scripts/voice-generate.mjs --verify        # re-check existing clips, drop bad ones
 *   node scripts/voice-generate.mjs --retrim        # cut the end-of-clip crackle from existing clips
 *
 * Keys come from ai-server/.env (GEMINI_API_KEY, _2, _3, _4) and take turns. A key
 * that hits its quota is skipped. When every key is out, the run stops and keeps what
 * it made; run it again later and it continues. A clip is regenerated only when its
 * text, voice or model changes (tracked by a hash in the manifest).
 *
 * Every new clip is transcribed with a text model and rejected when it holds extra
 * speech or runs far too long.
 *
 * Output: public/audio/voice/hub/<lang>/<id>.mp3 and public/audio/voice/hub/manifest.json.
 * Needs ffmpeg and ffprobe on PATH.
 */
import { spawnSync } from 'node:child_process';
import { createHash } from 'node:crypto';
import { existsSync, mkdirSync, readFileSync, rmSync, writeFileSync } from 'node:fs';
import { dirname, resolve } from 'node:path';
import { fileURLToPath } from 'node:url';

const root = resolve(dirname(fileURLToPath(import.meta.url)), '..');
const catalogPath = resolve(root, 'src/game/content/voice/hubVoiceLines.json');
const outDir = resolve(root, 'public/audio/voice/hub');
const manifestPath = resolve(outDir, 'manifest.json');
const LANGS = ['en', 'ar'];
const SAMPLE_RATE = 24000;
const CHECK_MODEL = 'gemini-3.5-flash-lite';
const MAX_ATTEMPTS = 3;

function parseArgs(argv) {
  const args = { only: null, langs: LANGS, force: false, dryRun: false, verify: false, retrim: false };
  for (let i = 0; i < argv.length; i++) {
    const a = argv[i];
    if (a === '--only') args.only = new Set(argv[++i].split(',').map((s) => s.trim()));
    else if (a === '--lang') args.langs = argv[++i].split(',').map((s) => s.trim());
    else if (a === '--force') args.force = true;
    else if (a === '--dry-run') args.dryRun = true;
    else if (a === '--verify') args.verify = true;
    else if (a === '--retrim') args.retrim = true;
    else throw new Error(`Unknown argument: ${a}`);
  }
  for (const lang of args.langs) if (!LANGS.includes(lang)) throw new Error(`Unknown language: ${lang}`);
  return args;
}

function readEnvFile(path) {
  const values = {};
  if (!existsSync(path)) return values;
  for (const line of readFileSync(path, 'utf8').split(/\r?\n/)) {
    const trimmed = line.trim();
    if (!trimmed || trimmed.startsWith('#')) continue;
    const eq = trimmed.indexOf('=');
    if (eq < 0) continue;
    let value = trimmed.slice(eq + 1).trim();
    if ((value.startsWith('"') && value.endsWith('"')) || (value.startsWith("'") && value.endsWith("'"))) {
      value = value.slice(1, -1);
    }
    if (value) values[trimmed.slice(0, eq).trim()] = value;
  }
  return values;
}

function geminiKeys() {
  const env = { ...readEnvFile(resolve(root, 'ai-server/.env')), ...process.env };
  const keys = [];
  for (const name of ['GEMINI_API_KEY', 'GEMINI_API_KEY_2', 'GEMINI_API_KEY_3', 'GEMINI_API_KEY_4']) {
    const value = (env[name] ?? '').trim();
    if (value && !keys.includes(value)) keys.push(value);
  }
  return keys;
}

/** The text sent to TTS: the speech override when the line has one, else the shown text. */
function spokenText(line, lang) {
  return line[`${lang}Speech`] ?? line[lang];
}

/**
 * The TTS prompt is the line alone. Any style note in the prompt (inline, in labelled
 * sections, or as a system instruction, which these models reject) was read aloud or
 * padded the clip with seconds of extra speech. Delivery per age is set at playback.
 */
function ttsPrompt(text) {
  return text;
}

function clipHash(voice, lang, text) {
  return createHash('sha256')
    .update(JSON.stringify([voice.model, voice.voiceName, lang, text]))
    .digest('hex')
    .slice(0, 16);
}

class QuotaExhausted extends Error {}

class KeyPool {
  constructor(keys, name) {
    this.name = name;
    this.keys = keys.map((key, index) => ({ key, label: `key ${index + 1}`, out: false }));
    this.turn = 0;
  }
  next() {
    for (let i = 0; i < this.keys.length; i++) {
      const k = this.keys[(this.turn + i) % this.keys.length];
      if (!k.out) {
        this.turn = (this.turn + i + 1) % this.keys.length;
        return k;
      }
    }
    return null;
  }
}

async function geminiCall(pool, model, payload) {
  const url = `https://generativelanguage.googleapis.com/v1beta/models/${model}:generateContent`;
  const body = JSON.stringify(payload);
  for (let attempt = 0; attempt < pool.keys.length * 2; attempt++) {
    const k = pool.next();
    if (!k) throw new QuotaExhausted(`Every Gemini key is out of ${pool.name} quota for today.`);
    let res;
    try {
      res = await fetch(url, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json', 'x-goog-api-key': k.key },
        body,
        signal: AbortSignal.timeout(120_000),
      });
    } catch (err) {
      console.warn(`  ${k.label}: ${err.name}; trying another key`);
      continue;
    }
    if (res.status === 429) {
      k.out = true;
      console.warn(`  ${k.label} is out of ${pool.name} quota`);
      continue;
    }
    if (!res.ok) {
      const text = await res.text();
      if (res.status >= 500) {
        console.warn(`  ${k.label}: HTTP ${res.status}; trying another key`);
        continue;
      }
      throw new Error(`HTTP ${res.status}: ${text.slice(0, 300)}`);
    }
    return res.json();
  }
  throw new Error('Gave up after repeated failures');
}

async function synthesize(pool, voice, prompt) {
  const data = await geminiCall(pool, voice.model, {
    contents: [{ parts: [{ text: prompt }] }],
    generationConfig: {
      responseModalities: ['AUDIO'],
      speechConfig: { voiceConfig: { prebuiltVoiceConfig: { voiceName: voice.voiceName } } },
    },
  });
  const part = data?.candidates?.[0]?.content?.parts?.find((p) => p.inlineData?.data);
  if (!part) throw new Error(`No audio in response: ${JSON.stringify(data).slice(0, 300)}`);
  return Buffer.from(part.inlineData.data, 'base64');
}

async function transcribe(pool, mp3) {
  const data = await geminiCall(pool, CHECK_MODEL, {
    contents: [
      {
        parts: [
          { inlineData: { mimeType: 'audio/mp3', data: mp3.toString('base64') } },
          { text: 'Transcribe exactly what is spoken, verbatim. Output only the words, nothing else.' },
        ],
      },
    ],
  });
  return (data?.candidates?.[0]?.content?.parts ?? [])
    .map((p) => p.text ?? '')
    .join(' ')
    .trim();
}

/** Lowercase, drop punctuation and Arabic diacritics, unify common letter variants. */
function words(text) {
  return text
    .toLowerCase()
    .replace(/[\u064B-\u0652\u0640]/g, '')
    .replace(/[أإآ]/g, 'ا')
    .replace(/ة/g, 'ه')
    .replace(/ى/g, 'ي')
    .replace(/[^\p{L}\p{N}\s]/gu, ' ')
    .split(/\s+/)
    .filter(Boolean);
}

// Words that only appear when the model speaks instructions instead of the line.
const STYLE_WORDS = new Set([
  'say',
  'calm',
  'concise',
  'voice',
  'robot',
  'assistant',
  'egyptian',
  'arabic',
  'transcript',
  'notes',
  'director',
]);

/** Reasons a clip is bad, or an empty list when it is fine. */
export function clipProblems(expected, heard, seconds, lang) {
  const problems = [];
  const want = words(expected);
  const got = words(heard);
  const wantSet = new Set(want);
  const leaked = got.filter((w) => STYLE_WORDS.has(w) && !wantSet.has(w));
  if (leaked.length) problems.push(`spoke the style notes ("${[...new Set(leaked)].join(', ')}")`);
  if (got.length > want.length * 1.35 + 3)
    problems.push(`${got.length} words heard, ${want.length} expected`);
  if (got.length < want.length * 0.6) problems.push(`only ${got.length} of ${want.length} words heard`);
  // Plain clips run about 15 (en) and 12 (ar) characters a second. Spoken notes add 4s or more,
  // and the transcriber often leaves them out, so length is the reliable signal.
  const charsPerSecond = lang === 'ar' ? 10 : 12;
  const longest = expected.length / charsPerSecond + 2;
  if (seconds > longest) problems.push(`${seconds.toFixed(1)}s long, expected under ${longest.toFixed(1)}s`);
  return problems;
}

/** Raw 16-bit mono PCM → MP3, with leading and trailing silence trimmed. */
const FRAME = SAMPLE_RATE / 50; // 20 ms

function frameDb(samples, start) {
  let sum = 0;
  for (let i = start; i < start + FRAME; i++) sum += samples[i] * samples[i];
  return 20 * Math.log10(Math.sqrt(sum / FRAME) / 32768 + 1e-12);
}

/**
 * The TTS model ends every clip with a loud ~0.16 s crackle after a short silence.
 * Cut it: find the final run of loud frames (short dips allowed), require a quiet frame
 * just before it so real speech is never cut, then fade out over 30 ms.
 * Returns the PCM unchanged when no such burst is found.
 */
export function trimTailBurst(pcm) {
  const samples = new Int16Array(pcm.buffer, pcm.byteOffset, Math.floor(pcm.length / 2));
  const frames = Math.floor(samples.length / FRAME);
  if (frames < 10) return pcm;
  const db = (f) => frameDb(samples, f * FRAME);
  const LOUD = -14;
  let f = frames - 1;
  if (db(f) <= LOUD) return pcm;
  let start = f;
  for (let dips = 0; f >= 0 && frames - f <= 25; f--) {
    if (db(f) > LOUD) {
      start = f;
      dips = 0;
    } else if (++dips > 2) break;
  }
  const burstFrames = frames - start;
  if (burstFrames < 2 || burstFrames > 20) return pcm;
  let quietBefore = false;
  for (let q = start - 1; q >= Math.max(0, start - 4); q--) if (db(q) < -30) quietBefore = true;
  if (!quietBefore) return pcm;
  const cut = Math.max(0, start - 1) * FRAME;
  const out = Int16Array.from(samples.subarray(0, cut));
  const fade = Math.min(out.length, Math.round(SAMPLE_RATE * 0.03));
  for (let i = 0; i < fade; i++)
    out[out.length - fade + i] = Math.round(out[out.length - fade + i] * (1 - i / fade));
  return Buffer.from(out.buffer);
}

function decodeMp3(path) {
  const result = spawnSync(
    'ffmpeg',
    ['-v', 'error', '-i', path, '-f', 's16le', '-ac', '1', '-ar', String(SAMPLE_RATE), '-'],
    {
      maxBuffer: 64 * 1024 * 1024,
    },
  );
  if (result.status !== 0) throw new Error(`ffmpeg could not decode ${path}`);
  return result.stdout;
}

/** Cut the end-of-clip crackle from clips already on disk, without calling the API. */
function retrimExisting(args, manifest) {
  let fixed = 0;
  for (const [key, clip] of Object.entries(manifest.clips)) {
    const [lang, id] = key.split(/:(.*)/s);
    if (args.only && !args.only.has(id)) continue;
    if (!args.langs.includes(lang)) continue;
    const path = resolve(outDir, clip.file);
    if (!existsSync(path)) continue;
    const pcm = decodeMp3(path);
    const trimmed = trimTailBurst(pcm);
    if (trimmed.length === pcm.length) {
      console.log(`  = ${key}: no crackle found`);
      continue;
    }
    const tmpPath = `${path}.tmp.mp3`;
    encodeMp3(trimmed, tmpPath);
    rmSync(path);
    writeFileSync(path, readFileSync(tmpPath));
    rmSync(tmpPath);
    const before = pcm.length / (SAMPLE_RATE * 2);
    clip.seconds = Number(durationOf(path).toFixed(2));
    console.log(`  ✓ ${key}: ${before.toFixed(2)}s → ${clip.seconds.toFixed(2)}s`);
    fixed++;
  }
  writeManifest(manifest);
  console.log(`\nTrimmed ${fixed} clip(s).`);
}

function encodeMp3(pcm, outPath) {
  const trim = 'silenceremove=start_periods=1:start_threshold=-50dB:start_silence=0.05';
  const result = spawnSync(
    'ffmpeg',
    [
      '-hide_banner',
      '-loglevel',
      'error',
      '-y',
      '-f',
      's16le',
      '-ar',
      String(SAMPLE_RATE),
      '-ac',
      '1',
      '-i',
      'pipe:0',
      '-af',
      `${trim},areverse,${trim},areverse`,
      '-codec:a',
      'libmp3lame',
      '-b:a',
      '64k',
      outPath,
    ],
    { input: pcm },
  );
  if (result.error) throw new Error(`ffmpeg failed to start: ${result.error.message}`);
  if (result.status !== 0) throw new Error(`ffmpeg failed: ${result.stderr.toString()}`);
}

function durationOf(path) {
  const result = spawnSync('ffprobe', [
    '-v',
    'error',
    '-show_entries',
    'format=duration',
    '-of',
    'csv=p=0',
    path,
  ]);
  if (result.status !== 0) throw new Error(`ffprobe failed on ${path}`);
  return Number.parseFloat(result.stdout.toString());
}

function readManifest() {
  if (!existsSync(manifestPath)) return { clips: {} };
  return JSON.parse(readFileSync(manifestPath, 'utf8'));
}

function writeManifest(manifest) {
  const sorted = Object.fromEntries(Object.entries(manifest.clips).sort(([a], [b]) => a.localeCompare(b)));
  writeFileSync(manifestPath, `${JSON.stringify({ ...manifest, clips: sorted }, null, 2)}\n`);
}

/** Transcribe a written clip and return its problems. */
async function check(checkPool, path, text, lang) {
  const seconds = durationOf(path);
  const heard = await transcribe(checkPool, readFileSync(path));
  return { seconds, heard, problems: clipProblems(text, heard, seconds, lang) };
}

async function verifyExisting(args, catalog, manifest, checkPool) {
  let dropped = 0;
  for (const line of catalog.lines) {
    if (args.only && !args.only.has(line.id)) continue;
    for (const lang of args.langs) {
      const key = `${lang}:${line.id}`;
      const clip = manifest.clips[key];
      const path = clip && resolve(outDir, clip.file);
      if (!clip || !existsSync(path)) continue;
      const result = await check(checkPool, path, spokenText(line, lang), lang);
      if (result.problems.length) {
        console.log(`  ✗ ${key}: ${result.problems.join('; ')}\n      heard: ${result.heard}`);
        rmSync(path);
        delete manifest.clips[key];
        dropped++;
      } else {
        console.log(`  ✓ ${key} (${result.seconds.toFixed(1)}s)`);
      }
    }
  }
  writeManifest(manifest);
  console.log(`\nDropped ${dropped} bad clip(s). Run without --verify to regenerate them.`);
}

async function main() {
  const args = parseArgs(process.argv.slice(2));
  const catalog = JSON.parse(readFileSync(catalogPath, 'utf8'));
  const { voice } = catalog;
  const manifest = readManifest();
  manifest.voice = { model: voice.model, voiceName: voice.voiceName };

  const keys = geminiKeys();
  const needKeys = () => {
    if (!keys.length) throw new Error('No GEMINI_API_KEY found in ai-server/.env or the environment');
  };

  if (args.retrim) {
    retrimExisting(args, manifest);
    return;
  }

  if (args.verify) {
    needKeys();
    await verifyExisting(args, catalog, manifest, new KeyPool(keys, CHECK_MODEL));
    return;
  }

  const jobs = [];
  for (const line of catalog.lines) {
    if (args.only && !args.only.has(line.id)) continue;
    for (const lang of args.langs) {
      const text = spokenText(line, lang);
      if (!text) throw new Error(`${line.id} has no ${lang} text`);
      const hash = clipHash(voice, lang, text);
      const file = `${lang}/${line.id}.mp3`;
      const key = `${lang}:${line.id}`;
      const current = manifest.clips[key];
      const upToDate = current?.hash === hash && existsSync(resolve(outDir, file));
      if (upToDate && !args.force) continue;
      jobs.push({ line, lang, text, hash, file, key });
    }
  }

  const total = catalog.lines.length * args.langs.length;
  console.log(`${jobs.length} clip(s) to generate, ${total - jobs.length} already up to date.`);
  if (args.dryRun) {
    for (const j of jobs) console.log(`  ${j.key}: ${j.text}`);
    return;
  }
  if (!jobs.length) return;

  needKeys();
  const ttsPool = new KeyPool(keys, voice.model);
  const checkPool = new KeyPool(keys, CHECK_MODEL);
  console.log(`Using ${voice.model} / ${voice.voiceName} with ${keys.length} key(s).`);

  let made = 0;
  const failed = [];
  try {
    for (const job of jobs) {
      const outPath = resolve(outDir, job.file);
      mkdirSync(dirname(outPath), { recursive: true });
      let ok = false;
      for (let attempt = 1; attempt <= MAX_ATTEMPTS && !ok; attempt++) {
        const pcm = await synthesize(ttsPool, voice, ttsPrompt(job.text));
        const tmpPath = `${outPath}.tmp.mp3`;
        encodeMp3(trimTailBurst(pcm), tmpPath);
        const result = await check(checkPool, tmpPath, job.text, job.lang);
        if (result.problems.length) {
          rmSync(tmpPath);
          console.warn(
            `  ✗ ${job.key} try ${attempt}: ${result.problems.join('; ')}\n      heard: ${result.heard}`,
          );
          continue;
        }
        rmSync(outPath, { force: true });
        writeFileSync(outPath, readFileSync(tmpPath));
        rmSync(tmpPath);
        manifest.clips[job.key] = {
          file: job.file,
          hash: job.hash,
          seconds: Number(result.seconds.toFixed(2)),
        };
        writeManifest(manifest);
        made++;
        ok = true;
        console.log(`  ✓ ${job.key} (${result.seconds.toFixed(1)}s)`);
      }
      if (!ok) failed.push(job.key);
    }
  } catch (err) {
    if (!(err instanceof QuotaExhausted)) throw err;
    console.warn(`\n${err.message} Made ${made} of ${jobs.length}; run again later to continue.`);
    process.exitCode = 2;
  }
  if (failed.length) {
    console.warn(`\nStill failing after ${MAX_ATTEMPTS} tries: ${failed.join(', ')}`);
    process.exitCode = process.exitCode || 3;
  }
  if (!process.exitCode) console.log(`\nDone: ${made} clip(s). Manifest: ${manifestPath}`);
}

main().catch((err) => {
  console.error(err.message ?? err);
  process.exit(1);
});
