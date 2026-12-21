/**
 * Lightweight read-only REBOOT Script syntax tokenizer for My Journey code views.
 * Produces colored tokens matching rebootEditor.ts without mounting an editable terminal.
 */
import { IDENT_CONT_RE, IDENT_START_RE, normalizeArabic } from '../../script';
import { displayCode, type CodeLanguage } from '../i18n';
import { explainCodeLine } from '../ui/editors/codeExplainer';

export type SyntaxTokenKind =
  | 'plain'
  | 'keyword'
  | 'command'
  | 'number'
  | 'string'
  | 'comment'
  | 'atom'
  | 'variable'
  | 'operator';

export interface SyntaxToken {
  kind: SyntaxTokenKind;
  text: string;
}

export interface HighlightedCodeLine {
  lineNumber: number;
  rawEnglish: string;
  displayedText: string;
  tokens: SyntaxToken[];
  explanation: string;
}

const EN_KEYWORDS = new Set([
  'repeat',
  'times',
  'time',
  'forever',
  'while',
  'if',
  'else',
  'set',
  'to',
  'stop',
  'and',
  'or',
  'not',
  'is',
  'in',
  'full',
  'empty',
  'true',
  'false',
  'function',
  'return',
  'for',
  'each',
  'try',
  'on',
  'error',
  'when',
  'message',
  'returns',
  'is_night',
  'is_day',
  'battery_percent',
]);

const EN_COMMANDS = new Set([
  'go',
  'move',
  'drive',
  'travel',
  'head',
  'walk',
  'back',
  'pick',
  'up',
  'load',
  'take',
  'collect',
  'grab',
  'get',
  'drop',
  'off',
  'put',
  'down',
  'unload',
  'deliver',
  'all',
  'wait',
  'sleep',
  'seconds',
  'second',
  'say',
  'print',
  'show',
  'craft',
  'grow',
  'pump',
  'route',
  'output',
  'turn',
  'send',
  'explore',
  'next',
]);

const EN_ATOMS = new Set(['cargo', 'materials', 'supplies', 'food', 'repair', 'kits', 'kit']);

const AR_KEYWORDS = new Set(
  [
    'كرر',
    'مرات',
    'مره',
    'علي',
    'طول',
    'للابد',
    'دايما',
    'ما',
    'طالما',
    'لو',
    'اذا',
    'غير',
    'كده',
    'والا',
    'خلي',
    'يبقي',
    'تبقي',
    'يساوي',
    'تساوي',
    'اقف',
    'وقف',
    'توقف',
    'قف',
    'وكمان',
    'و',
    'او',
    'مش',
    'هو',
    'هي',
    'في',
    'مليان',
    'مليانه',
    'فاضي',
    'فاضيه',
    'صح',
    'غلط',
    'داله',
    'رجع',
    'لكل',
    'جرب',
    'حاول',
    'حصلت',
    'مشكله',
    'عند',
    'الخطا',
    'لما',
    'توصل',
    'رساله',
    'ترجع',
    'اكبر',
    'اقل',
    'اصغر',
    'من',
    'الدنيا',
    'ليل',
    'نهار',
    'نسبه',
    'البطاريه',
  ].map(normalizeArabic),
);

const AR_COMMANDS = new Set(
  [
    'روح',
    'الي',
    'ل',
    'اذهب',
    'اتحرك',
    'سوق',
    'ارجع',
    'شيل',
    'خد',
    'حمل',
    'اجمع',
    'نزل',
    'الكل',
    'كله',
    'فرغ',
    'استني',
    'انتظر',
    'ثانيه',
    'ثواني',
    'قول',
    'اكتب',
    'اعرض',
    'ابعت',
    'ارسل',
    'اصنع',
    'صنع',
    'ازرع',
    'ضخ',
    'انتج',
    'اعمل',
    'ودي',
    'وجه',
    'الانتاج',
    'شغل',
    'نور',
    'اطفي',
    'اقفل',
    'استكشف',
    'المكان',
    'الجاي',
  ].map(normalizeArabic),
);

const AR_ATOMS = new Set(
  [
    'الحموله',
    'حموله',
    'المواد',
    'مواد',
    'الاكل',
    'اكل',
    'طعام',
    'الامدادات',
    'امدادات',
    'طقم',
    'اطقم',
    'تصليح',
    'التصليح',
  ].map(normalizeArabic),
);

export function tokenizeRebootLine(line: string, codeLang: CodeLanguage): SyntaxToken[] {
  const tokens: SyntaxToken[] = [];
  let i = 0;
  let lineStart = true;
  let firstWord = '';

  const push = (kind: SyntaxTokenKind, text: string) => {
    if (!text) return;
    const prev = tokens[tokens.length - 1];
    if (prev && prev.kind === kind) prev.text += text;
    else tokens.push({ kind, text });
  };

  while (i < line.length) {
    const ch = line[i];

    // Whitespace
    if (ch === ' ' || ch === '\t') {
      let j = i + 1;
      while (j < line.length && (line[j] === ' ' || line[j] === '\t')) j++;
      push('plain', line.slice(i, j));
      i = j;
      continue;
    }

    // Comment
    if (ch === '#') {
      push('comment', line.slice(i));
      break;
    }

    // Quoted string
    if (ch === '"' || ch === "'" || ch === '«') {
      const close = ch === '«' ? '»' : ch;
      let j = i + 1;
      while (j < line.length && line[j] !== close) j++;
      if (j < line.length) j++;
      push('string', line.slice(i, j));
      lineStart = false;
      i = j;
      continue;
    }

    // Number (ASCII or Arabic-Indic digits)
    if (/[0-9\u0660-\u0669]/.test(ch)) {
      let j = i + 1;
      while (j < line.length && /[0-9\u0660-\u0669.\u066B]/.test(line[j])) j++;
      push('number', line.slice(i, j));
      lineStart = false;
      i = j;
      continue;
    }

    // Identifier / keyword / command
    if (IDENT_START_RE.test(ch)) {
      let j = i + 1;
      while (
        j < line.length &&
        (IDENT_CONT_RE.test(line[j]) ||
          line[j] === '-' ||
          line[j] === '\u0640' ||
          (line[j] === '.' && j + 1 < line.length && IDENT_START_RE.test(line[j + 1])))
      ) {
        j++;
      }
      const raw = line.slice(i, j);
      const lower = raw.toLowerCase();
      const norm = normalizeArabic(raw);
      const isFirst = lineStart;
      lineStart = false;
      if (isFirst) firstWord = codeLang === 'ar' ? norm : lower;

      let kind: SyntaxTokenKind = 'variable';
      if (codeLang === 'ar') {
        if (AR_KEYWORDS.has(norm) || EN_KEYWORDS.has(lower)) kind = 'keyword';
        else if (
          (AR_COMMANDS.has(norm) && (isFirst || AR_COMMANDS.has(firstWord))) ||
          (EN_COMMANDS.has(lower) && (isFirst || EN_COMMANDS.has(firstWord)))
        ) {
          kind = 'command';
        } else if (AR_ATOMS.has(norm) || EN_ATOMS.has(lower)) {
          kind = 'atom';
        }
      } else {
        if (EN_KEYWORDS.has(lower)) kind = 'keyword';
        else if (EN_COMMANDS.has(lower) && (isFirst || EN_COMMANDS.has(firstWord))) kind = 'command';
        else if (EN_ATOMS.has(lower)) kind = 'atom';
      }
      push(kind, raw);
      i = j;
      continue;
    }

    // Operator / punctuation
    push('operator', ch);
    lineStart = false;
    i++;
  }

  return tokens;
}

/** Highlights canonical English REBOOT Script according to the active codeLanguage and pairs line explanations. */
export function highlightRebootSource(source: string, codeLang: CodeLanguage): HighlightedCodeLine[] {
  const enLines = source.replace(/\r\n/g, '\n').split('\n');
  const shownLines = displayCode(source, codeLang).replace(/\r\n/g, '\n').split('\n');
  return enLines.map((enLine, idx) => {
    const displayedText = shownLines[idx] ?? enLine;
    return {
      lineNumber: idx + 1,
      rawEnglish: enLine,
      displayedText,
      tokens: tokenizeRebootLine(displayedText, codeLang),
      explanation: explainCodeLine(enLine),
    };
  });
}
