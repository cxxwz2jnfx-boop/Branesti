import fs from 'node:fs';
import path from 'node:path';

const ROOT = process.cwd();
// Strictly forbid cedilla s/t (U+015E, U+015F, U+0162, U+0163); only comma-below U+0218/0219/021A/021B are valid Romanian!
const CEDILLA_REGEX = /[\u015E\u015F\u0162\u0163]/g;
const PROPER_DIACRITIC_REGEX = /[\u0102\u0103\u00C2\u00E2\u00CE\u00EE\u0218\u0219\u021A\u021B]/g;
const EMOJI_REGEX = /[\u{1F300}-\u{1FAFF}\u26A1\u26A0\u2699]/gu;

// Obvious English UI phrases that should never leak into Romanian string values
const FORBIDDEN_ENGLISH_PHRASES = [
  /\bNew Game\b/,
  /\bContinue Game\b/,
  /\bMain Menu\b/,
  /\bGame Over\b/,
  /\bPress E to\b/i,
  /\bSave to Desktop\b/i,
  /\bBack to Game\b/i,
  /\bResume Game\b/i,
  /\bQuit to Desktop\b/i,
  /\bPhoto Gallery\b/i,
  /\bNight Vision\b/,
  /\bSafe House\b/,
  /\bYou Died\b/i,
  /\bClick to continue\b/i,
  /\bLoading\.\.\./,
];

const REQUIRED_RO_TERMS = [
  'Brănești',
  'Supraviețuire',
  'Setări',
  'Poliție',
  'Sănătate',
  'Zile Supraviețuite',
];

const SCAN_DIRS = ['src', 'electron'];
const SCAN_FILES = ['index.html'];
const EXTENSIONS = new Set(['.ts', '.js', '.cjs', '.mjs', '.html', '.css']);

function walk(dir, results = []) {
  if (!fs.existsSync(dir)) return results;
  for (const entry of fs.readdirSync(dir, { withFileTypes: true })) {
    const full = path.join(dir, entry.name);
    if (entry.isDirectory()) {
      if (entry.name === 'data' || entry.name === 'node_modules' || entry.name === 'dist') continue;
      walk(full, results);
    } else if (EXTENSIONS.has(path.extname(entry.name))) {
      results.push(full);
    }
  }
  return results;
}

const files = [
  ...SCAN_FILES.map((f) => path.join(ROOT, f)).filter((f) => fs.existsSync(f)),
  ...SCAN_DIRS.flatMap((d) => walk(path.join(ROOT, d))),
];

const errors = [];
let totalProperDiacritics = 0;

for (const file of files) {
  const rel = path.relative(ROOT, file).replace(/\\/g, '/');
  const content = fs.readFileSync(file, 'utf8');
  const lines = content.split(/\r?\n/);

  const properMatches = content.match(PROPER_DIACRITIC_REGEX);
  if (properMatches) totalProperDiacritics += properMatches.length;

  lines.forEach((line, idx) => {
    const cedillas = line.match(CEDILLA_REGEX);
    if (cedillas) {
      errors.push(
        `${rel}:${idx + 1} — Found forbidden cedilla character(s) (${cedillas.join(', ')}). Use comma-below ș/ț (U+0219/U+021B).`
      );
    }
    if (rel.startsWith('src/') && rel.endsWith('.ts')) {
      const emojis = line.match(EMOJI_REGEX);
      if (emojis) {
        errors.push(`${rel}:${idx + 1} — Found UI emoji (${emojis.join(' ')}). Use UiIcons SVG instead.`);
      }
    }
  });

  if (rel === 'src/config/Strings_RO.ts' || rel === 'index.html') {
    lines.forEach((line, idx) => {
      const trimmed = line.trim();
      if (trimmed.startsWith('//') || trimmed.startsWith('*')) return;
      for (const re of FORBIDDEN_ENGLISH_PHRASES) {
        if (re.test(line)) {
          errors.push(`${rel}:${idx + 1} — Obvious English UI leftover matched ${re}: ${trimmed}`);
        }
      }
    });
  }
}

const stringsRoPath = path.join(ROOT, 'src/config/Strings_RO.ts');
if (fs.existsSync(stringsRoPath)) {
  const roContent = fs.readFileSync(stringsRoPath, 'utf8');
  for (const term of REQUIRED_RO_TERMS) {
    if (!roContent.includes(term)) {
      errors.push(`src/config/Strings_RO.ts — Missing required Romanian diacritic term: "${term}"`);
    }
  }
}

if (totalProperDiacritics < 200) {
  errors.push(`Expected rich Romanian diacritics across UI, found only ${totalProperDiacritics} occurrences.`);
}

if (errors.length > 0) {
  console.error('check-strings FAILED:\n' + errors.map((e) => '  - ' + e).join('\n'));
  process.exit(1);
}

console.log(
  `check-strings OK (${files.length} files verified, ${totalProperDiacritics} proper comma-below diacritics, 0 cedillas, 0 UI emojis, 0 English leaks).`
);
