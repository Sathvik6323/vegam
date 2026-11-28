#!/usr/bin/env node
// Deterministic course-cartridge quality linter for Vyuha plugin repositories.
// Zero dependencies. Structural issues are errors; coaching issues are warnings.
//
// Usage:
//   node scripts/validate-plugins.mjs [plugin-dir] [--strict]
//
// Default plugin dir is the repository's ./plugins (resolved relative to this file).
// --strict turns warnings into a non-zero exit.

import { readFileSync, readdirSync, statSync } from 'fs';
import { join, dirname, resolve } from 'path';
import { fileURLToPath } from 'url';

const __dirname = dirname(fileURLToPath(import.meta.url));

// ---------- Schema constants (mirrors engine/src/schema.rs) ----------
const MAX_PROMPT = 2000;
const MAX_CODE = 10000;
const MAX_EXPLANATION = 3000;
const MAX_SCENARIO = 2000;
const MAX_REPO_ID = 128;
const MAX_CHAPTERS = 100;
const MAX_EXERCISES = 100;
const MAX_LINES = 30;
const MAX_OPTIONS = 8;
const MAX_ARRAY_ITEMS = 50;

const ALLOWED_LANGUAGES = new Set([
  'text', 'python', 'rust', 'javascript', 'typescript', 'sql', 'go', 'java',
  'c', 'cpp', 'csharp', 'bash', 'html', 'css', 'json', 'yaml', 'markdown',
  'kotlin', 'swift',
]);

const PATTERNS = new Set([
  'parsons_order', 'spot_the_bug', 'output_blitz', 'fill_blank',
  'architecture_tradeoff',
]);

// Rust structs with #[serde(deny_unknown_fields)].
const CHAPTER_KEYS = new Set(['meta', 'lesson', 'exercises']);
const LESSON_KEYS = new Set(['title', 'objective', 'concepts']);
const CONCEPT_KEYS = new Set(['title', 'body', 'example']);
const EXERCISE_COMMON_KEYS = ['id', 'pattern', 'tags', 'concept_tag', 'attribution'];
const EXERCISE_KEYS = {
  parsons_order: new Set([
    ...EXERCISE_COMMON_KEYS,
    'prompt', 'language', 'lines', 'distractors', 'time_limit_sec', 'elo', 'explanation',
  ]),
  spot_the_bug: new Set([
    ...EXERCISE_COMMON_KEYS,
    'prompt', 'language', 'code', 'buggy_line_numbers', 'time_limit_sec', 'elo', 'explanation',
  ]),
  output_blitz: new Set([
    ...EXERCISE_COMMON_KEYS,
    'prompt', 'language', 'code', 'options', 'correct_index', 'time_limit_sec', 'elo', 'explanation',
  ]),
  fill_blank: new Set([
    ...EXERCISE_COMMON_KEYS,
    'prompt', 'language', 'template', 'blanks', 'decoys', 'time_limit_sec', 'elo', 'explanation',
  ]),
  architecture_tradeoff: new Set([
    ...EXERCISE_COMMON_KEYS,
    'scenario', 'constraints', 'options', 'correct_index', 'time_limit_sec', 'elo', 'explanation',
  ]),
};

// Quality bands.
const RECOMMENDED_EXERCISES = { min: 12, max: 20 };
const RECOMMENDED_CONCEPTS = { min: 3, max: 5 };
const MIN_EXPLANATION = 80;
const MIN_OPTION_DETAIL = 20;
const MIN_CONCEPT_REUSE = 3;
const ELO_BANDS = [
  { from: 1, to: 4, min: 900, max: 1100 },
  { from: 5, to: 10, min: 1150, max: 1400 },
  { from: 11, to: Infinity, min: 1450, max: 1800 },
];

// Attribution bounds.
const ATTRIBUTION_KEYS = new Set(['title', 'authors', 'source_url', 'license']);
const MAX_ATTRIBUTION_TITLE = 200;
const MAX_ATTRIBUTION_AUTHORS = 20;
const MAX_AUTHOR_NAME = 100;
const MAX_URL = 500;
const MAX_LICENSE = 100;
const MAX_ADAPTED_FROM = 20;

// ---------- Small helpers ----------
const isObject = (v) => v !== null && typeof v === 'object' && !Array.isArray(v);
const isString = (v) => typeof v === 'string';
const isNonEmptyString = (v) => isString(v) && v.trim().length > 0;
const isInteger = (v) => Number.isInteger(v);
const charLen = (s) => [...s].length;
const canon = (s) => s.replace(/\s+/g, ' ').trim().toLowerCase();
const label = (i) => `ex[${i + 1}]`;

class Report {
  constructor() {
    this.errors = [];
    this.warnings = [];
  }
  error(tag, where, message) {
    this.errors.push({ tag, where, message });
  }
  warn(tag, where, message) {
    this.warnings.push({ tag, where, message });
  }
  counts() {
    return { errors: this.errors.length, warnings: this.warnings.length };
  }
}

function parseArgs(argv) {
  const options = { dir: null, strict: false, help: false };
  for (const arg of argv) {
    if (arg === '--strict') options.strict = true;
    else if (arg === '--help' || arg === '-h') options.help = true;
    else if (arg.startsWith('-')) throw new Error(`unknown option: ${arg}`);
    else if (options.dir === null) options.dir = arg;
    else throw new Error(`unexpected extra argument: ${arg}`);
  }
  return options;
}

function usage() {
  return [
    'Usage: node scripts/validate-plugins.mjs [plugin-dir] [--strict]',
    '',
    '  plugin-dir   Directory containing index.json and/or *-index.json manifests.',
    '               Defaults to the repository ./plugins directory.',
    '  --strict     Exit 1 when warnings are present.',
  ].join('\n');
}

function readJson(file) {
  const raw = readFileSync(file, 'utf8');
  return JSON.parse(raw);
}

function lineCount(code) {
  const lines = code.split(/\r?\n/);
  if (lines.length > 1 && lines[lines.length - 1] === '') lines.pop();
  return lines.length;
}

function placeholderIndices(template) {
  const found = [];
  const re = /\{\{\s*(\d+)\s*\}\}/g;
  let match;
  while ((match = re.exec(template)) !== null) found.push(Number(match[1]));
  return found;
}

function describeList(values) {
  const arr = [...values].sort((a, b) => a - b);
  return arr.length ? arr.map((n) => `{{${n}}}`).join(', ') : '(none)';
}

function checkUnknownFields(object, allowed, where, tag, report) {
  for (const key of Object.keys(object)) {
    if (!allowed.has(key)) {
      report.error(tag, where, `unknown field "${key}"`);
    }
  }
}

// ---------- Attribution validation ----------
function validateAuthors(value, where, report, tagPrefix) {
  if (!Array.isArray(value)) {
    report.error(`${tagPrefix}:invalid-authors`, where, '"authors" must be an array');
    return;
  }
  if (value.length > MAX_ATTRIBUTION_AUTHORS) {
    report.error(
      `${tagPrefix}:too-many-authors`,
      where,
      `"authors" has ${value.length} entries (max ${MAX_ATTRIBUTION_AUTHORS})`,
    );
  }
  value.forEach((author, i) => {
    if (!isNonEmptyString(author)) {
      report.error(
        `${tagPrefix}:invalid-author`,
        where,
        `authors[${i}] must be a non-empty string`,
      );
    } else if (charLen(author) > MAX_AUTHOR_NAME) {
      report.error(
        `${tagPrefix}:too-long`,
        where,
        `authors[${i}] exceeds ${MAX_AUTHOR_NAME} characters`,
      );
    }
  });
}

function validateHttpsUrl(value, where, report, tagPrefix, field) {
  if (!isString(value)) {
    report.error(`${tagPrefix}:invalid-url`, where, `"${field}" must be an HTTPS URL string`);
    return;
  }
  if (charLen(value) > MAX_URL) {
    report.error(`${tagPrefix}:too-long`, where, `"${field}" exceeds ${MAX_URL} characters`);
    return;
  }
  let parsed;
  try {
    parsed = new URL(value);
  } catch {
    report.error(`${tagPrefix}:invalid-url`, where, `"${field}" is not a valid URL`);
    return;
  }
  if (parsed.protocol !== 'https:') {
    report.error(`${tagPrefix}:invalid-url`, where, `"${field}" must use HTTPS, found "${parsed.protocol}"`);
  }
}

function validateLicense(value, where, report, tagPrefix) {
  if (!isNonEmptyString(value)) {
    report.error(`${tagPrefix}:invalid-license`, where, '"license" must be a non-empty string');
  } else if (charLen(value) > MAX_LICENSE) {
    report.error(`${tagPrefix}:too-long`, where, `"license" exceeds ${MAX_LICENSE} characters`);
  }
}

function validateAttribution(attribution, where, report) {
  if (!isObject(attribution)) {
    report.error('attribution:invalid', where, 'attribution must be an object');
    return;
  }
  if (Object.keys(attribution).length === 0) {
    report.warn('attribution:empty', where, 'attribution object is present but empty');
  }
  checkUnknownFields(attribution, ATTRIBUTION_KEYS, where, 'attribution:unknown-field', report);

  if (attribution.title !== undefined) {
    if (!isString(attribution.title)) {
      report.error('attribution:invalid-field', where, '"title" must be a string');
    } else if (charLen(attribution.title) > MAX_ATTRIBUTION_TITLE) {
      report.error(
        'attribution:too-long',
        where,
        `"title" exceeds ${MAX_ATTRIBUTION_TITLE} characters`,
      );
    }
  }
  if (attribution.authors !== undefined) {
    validateAuthors(attribution.authors, where, report, 'attribution');
  }
  if (attribution.source_url !== undefined) {
    validateHttpsUrl(attribution.source_url, where, report, 'attribution', 'source_url');
  }
  if (attribution.license !== undefined) {
    validateLicense(attribution.license, where, report, 'attribution');
  }
  if (isNonEmptyString(attribution.source_url) && !isNonEmptyString(attribution.license)) {
    report.warn(
      'attribution:missing-license',
      where,
      'attribution has "source_url" but no "license"',
    );
  }
}

function discoverManifests(dir) {
  let entries;
  try {
    entries = readdirSync(dir);
  } catch (err) {
    throw new Error(`cannot read plugin directory '${dir}': ${err.message}`);
  }
  const manifests = entries
    .filter((name) => name === 'index.json' || name.endsWith('-index.json'))
    .filter((name) => {
      try {
        return statSync(join(dir, name)).isFile();
      } catch {
        return false;
      }
    })
    .sort((a, b) => {
      if (a === 'index.json') return -1;
      if (b === 'index.json') return 1;
      return a < b ? -1 : a > b ? 1 : 0;
    });
  return manifests;
}

// ---------- Manifest validation ----------
function validateManifestShape(manifest, file, report) {
  if (!isObject(manifest)) {
    report.error('manifest:invalid', file, 'manifest must be a JSON object');
    return false;
  }
  if (!isNonEmptyString(manifest.repo_id)) {
    report.error('manifest:missing-field', file, 'missing or invalid required field "repo_id"');
  } else if (charLen(manifest.repo_id) > MAX_REPO_ID) {
    report.error('manifest:too-long', file, `"repo_id" exceeds ${MAX_REPO_ID} characters`);
  }
  if (!isNonEmptyString(manifest.name)) {
    report.error('manifest:missing-field', file, 'missing or invalid required field "name"');
  } else if (charLen(manifest.name) > 200) {
    report.error('manifest:too-long', file, '"name" exceeds 200 characters');
  }
  if (!isNonEmptyString(manifest.author)) {
    report.error('manifest:missing-field', file, 'missing or invalid required field "author"');
  }
  if (!isNonEmptyString(manifest.version)) {
    report.error('manifest:missing-field', file, 'missing or invalid required field "version"');
  }
  if (!isNonEmptyString(manifest.description)) {
    report.error('manifest:missing-field', file, 'missing or invalid required field "description"');
  }
  if (manifest.authors !== undefined) {
    validateAuthors(manifest.authors, file, report, 'manifest');
  }
  if (manifest.license !== undefined) {
    validateLicense(manifest.license, file, report, 'manifest');
  }
  if (manifest.repository !== undefined) {
    validateHttpsUrl(manifest.repository, file, report, 'manifest', 'repository');
  }
  if (manifest.source_url !== undefined) {
    validateHttpsUrl(manifest.source_url, file, report, 'manifest', 'source_url');
  }
  if (manifest.adapted_from !== undefined) {
    if (!Array.isArray(manifest.adapted_from)) {
      report.error('manifest:invalid-adapted-from', file, '"adapted_from" must be an array');
    } else {
      if (manifest.adapted_from.length > MAX_ADAPTED_FROM) {
        report.error(
          'manifest:too-many-adapted-from',
          file,
          `"adapted_from" has ${manifest.adapted_from.length} entries (max ${MAX_ADAPTED_FROM})`,
        );
      }
      manifest.adapted_from.forEach((attribution, i) => {
        validateAttribution(attribution, `${file} adapted_from[${i + 1}]`, report);
      });
      if (manifest.adapted_from.length > 0 && !isNonEmptyString(manifest.license)) {
        report.warn(
          'manifest:adapted-from-missing-license',
          file,
          'manifest declares "adapted_from" but has no "license"',
        );
      }
    }
  }
  if (!Array.isArray(manifest.chapters)) {
    report.error('manifest:missing-chapters', file, 'manifest has no "chapters" array');
    return false;
  }
  if (manifest.chapters.length === 0) {
    report.error('manifest:no-chapters', file, 'manifest contains no chapters');
  }
  if (manifest.chapters.length > MAX_CHAPTERS) {
    report.error('manifest:too-many-chapters', file, `manifest has ${manifest.chapters.length} chapters (max ${MAX_CHAPTERS})`);
  }
  return true;
}

function validateChapterRef(ref, file, report) {
  if (!isObject(ref)) {
    report.error('manifest:invalid-chapter-ref', file, 'chapter entry must be an object');
    return null;
  }
  const required = ['id', 'title', 'category', 'difficulty', 'version', 'path'];
  const missing = required.filter((key) => !isNonEmptyString(ref[key]));
  if (!isInteger(ref.estimated_minutes) || ref.estimated_minutes < 0) {
    missing.push('estimated_minutes');
  }
  if (missing.length) {
    report.error(
      'manifest:missing-field',
      file,
      `chapter${isNonEmptyString(ref.id) ? ` "${ref.id}"` : ''} missing or invalid: ${missing.map((m) => `"${m}"`).join(', ')}`,
    );
  }
  if (!isNonEmptyString(ref.id) || !isNonEmptyString(ref.path)) return null;
  return ref;
}

// ---------- Chapter validation ----------
function validateChapter(chapter, ref, file, report) {
  if (!isObject(chapter)) {
    report.error('chapter:invalid', file, 'chapter file must be a JSON object');
    return { exerciseCount: 0 };
  }

  checkUnknownFields(chapter, CHAPTER_KEYS, file, 'chapter:unknown-field', report);

  if (!isObject(chapter.meta)) {
    report.error('chapter:missing-meta', file, 'chapter is missing its "meta" object');
  } else {
    const meta = chapter.meta;
    if (!isNonEmptyString(meta.id)) {
      report.error('chapter:missing-field', file, 'meta.id is missing or invalid');
    } else if (meta.id !== ref.id) {
      report.error(
        'chapter:meta-id-mismatch',
        file,
        `meta.id "${meta.id}" does not match manifest chapter id "${ref.id}"`,
      );
    }
    for (const key of ['title', 'category', 'difficulty']) {
      if (!isNonEmptyString(meta[key])) {
        report.error('chapter:missing-field', file, `meta.${key} is missing or invalid`);
      }
    }
    if (!isInteger(meta.estimated_minutes) || meta.estimated_minutes < 0) {
      report.error('chapter:missing-field', file, 'meta.estimated_minutes is missing or invalid');
    }
    if (meta.title && charLen(meta.title) > 200) {
      report.error('chapter:too-long', file, '"meta.title" exceeds 200 characters');
    }
    if (meta.attribution !== undefined) {
      validateAttribution(meta.attribution, `${file} meta.attribution`, report);
    }
  }

  if (!isObject(chapter.lesson)) {
    report.error('chapter:missing-lesson', file, 'chapter is missing its "lesson" block');
  } else {
    const lesson = chapter.lesson;
    checkUnknownFields(lesson, LESSON_KEYS, file, 'lesson:unknown-field', report);
    if (!isNonEmptyString(lesson.title)) {
      report.error('chapter:missing-field', file, 'lesson.title is missing or invalid');
    } else if (charLen(lesson.title) > 200) {
      report.error('chapter:too-long', file, '"lesson.title" exceeds 200 characters');
    }
    if (!isNonEmptyString(lesson.objective)) {
      report.error('chapter:missing-field', file, 'lesson.objective is missing or invalid');
    } else if (charLen(lesson.objective) > MAX_PROMPT) {
      report.error('chapter:too-long', file, `"lesson.objective" exceeds ${MAX_PROMPT} characters`);
    }
    if (!Array.isArray(lesson.concepts)) {
      report.error('chapter:missing-field', file, 'lesson.concepts must be an array');
    } else {
      if (lesson.concepts.length === 0) {
        report.error('chapter:no-concepts', file, 'lesson has no concepts');
      } else if (lesson.concepts.length > 10) {
        report.error('chapter:too-many-concepts', file, `lesson has ${lesson.concepts.length} concepts (max 10)`);
      } else if (
        lesson.concepts.length < RECOMMENDED_CONCEPTS.min ||
        lesson.concepts.length > RECOMMENDED_CONCEPTS.max
      ) {
        report.warn(
          'chapter:concept-count',
          file,
          `lesson has ${lesson.concepts.length} concepts; recommended ${RECOMMENDED_CONCEPTS.min}-${RECOMMENDED_CONCEPTS.max}`,
        );
      }
      lesson.concepts.forEach((concept, ci) => {
        const where = `${file} concept[${ci + 1}]`;
        if (!isObject(concept)) {
          report.error('chapter:invalid-concept', where, 'concept must be an object');
          return;
        }
        checkUnknownFields(concept, CONCEPT_KEYS, where, 'concept:unknown-field', report);
        if (!isNonEmptyString(concept.title)) {
          report.error('chapter:missing-field', where, 'missing or invalid "title"');
        } else if (charLen(concept.title) > 200) {
          report.error('chapter:too-long', where, '"title" exceeds 200 characters');
        }
        if (!isNonEmptyString(concept.body)) {
          report.error('chapter:missing-field', where, 'missing or invalid "body"');
        } else if (charLen(concept.body) > MAX_PROMPT) {
          report.error('chapter:too-long', where, `"body" exceeds ${MAX_PROMPT} characters`);
        }
        if (concept.example !== undefined && concept.example !== null) {
          if (!isString(concept.example)) {
            report.error('chapter:missing-field', where, '"example" must be a string');
          } else if (concept.example.trim() && charLen(concept.example) > MAX_CODE) {
            report.error('chapter:too-long', where, `"example" exceeds ${MAX_CODE} characters`);
          }
        }
      });
    }
  }

  if (!Array.isArray(chapter.exercises)) {
    report.error('chapter:missing-exercises', file, 'chapter has no "exercises" array');
    return { exerciseCount: 0 };
  }
  if (chapter.exercises.length === 0) {
    report.error('chapter:no-exercises', file, 'chapter contains zero exercises');
    return { exerciseCount: 0 };
  }
  if (chapter.exercises.length > MAX_EXERCISES) {
    report.error('chapter:too-many-exercises', file, `chapter has ${chapter.exercises.length} exercises (max ${MAX_EXERCISES})`);
  }
  if (
    chapter.exercises.length < RECOMMENDED_EXERCISES.min ||
    chapter.exercises.length > RECOMMENDED_EXERCISES.max
  ) {
    report.warn(
      'chapter:exercise-count',
      file,
      `chapter has ${chapter.exercises.length} exercises; recommended ${RECOMMENDED_EXERCISES.min}-${RECOMMENDED_EXERCISES.max}`,
    );
  }

  const exerciseIds = new Map();
  chapter.exercises.forEach((exercise, index) => {
    validateExercise(exercise, index, file, report, exerciseIds);
  });

  // Cross-exercise quality checks.
  checkDuplicates(chapter.exercises, file, report);
  checkConceptTagCoverage(chapter, file, report);

  return {
    exerciseCount: chapter.exercises.length,
  };
}

function checkDuplicates(exercises, file, report) {
  const seen = {
    prompt: new Map(),
    code: new Map(),
    template: new Map(),
  };
  const fields = [
    ['prompt', 'duplicate-prompt'],
    ['code', 'duplicate-code'],
    ['template', 'duplicate-template'],
  ];
  exercises.forEach((exercise, index) => {
    if (!isObject(exercise)) return;
    for (const [field, tag] of fields) {
      const value = exercise[field];
      if (!isNonEmptyString(value)) continue;
      const key = canon(value);
      if (seen[field].has(key)) {
        const first = seen[field].get(key);
        report.warn(
          tag,
          `${file} ex[${index + 1}]`,
          `duplicate normalized ${field} (same as ex[${first + 1}])`,
        );
      } else {
        seen[field].set(key, index);
      }
    }
  });
}

function checkConceptTagCoverage(chapter, file, report) {
  if (!isObject(chapter.meta)) return;
  const requiredTag = isNonEmptyString(chapter.meta.concept_tag) ? chapter.meta.concept_tag : null;
  if (!requiredTag || !Array.isArray(chapter.exercises)) return;
  const matching = chapter.exercises.filter(
    (exercise) => isObject(exercise) && exercise.concept_tag === requiredTag,
  ).length;
  if (matching < MIN_CONCEPT_REUSE) {
    report.warn(
      'chapter:thin-concept-tag',
      file,
      `only ${matching} exercise(s) use concept_tag "${requiredTag}"; expected at least ${MIN_CONCEPT_REUSE}`,
    );
  }
}

// ---------- Exercise validation ----------
function validateExercise(exercise, index, file, report, exerciseIds) {
  const where = `${file} ${label(index)}`;
  if (!isObject(exercise)) {
    report.error('exercise:invalid', where, 'exercise must be a JSON object');
    return;
  }

  const id = isNonEmptyString(exercise.id) ? exercise.id : null;
  const at = id ? `${file} ${label(index)} ${id}` : where;
  if (!id) {
    report.error('exercise:missing-field', at, 'missing or invalid "id"');
  } else {
    if (charLen(id) > 128) {
      report.error('exercise:too-long', at, '"id" exceeds 128 characters');
    }
    if (exerciseIds.has(id)) {
      report.error('exercise:duplicate-id', at, `duplicate exercise id (first at ex[${exerciseIds.get(id) + 1}])`);
    } else {
      exerciseIds.set(id, index);
    }
  }

  const pattern = exercise.pattern;
  if (!PATTERNS.has(pattern)) {
    report.error(
      'exercise:unknown-pattern',
      at,
      `unknown pattern ${JSON.stringify(pattern)}; expected one of ${[...PATTERNS].join(', ')}`,
    );
    return;
  }

  checkUnknownFields(exercise, EXERCISE_KEYS[pattern], at, 'exercise:unknown-field', report);

  if (exercise.attribution !== undefined) {
    validateAttribution(exercise.attribution, `${at} attribution`, report);
  }

  // Common required fields. architecture_tradeoff has no prompt/language fields.
  const required = ['elo', 'explanation'];
  if (pattern !== 'architecture_tradeoff') required.push('prompt', 'language');
  if (pattern !== 'output_blitz') required.push('time_limit_sec');
  const missing = required.filter((field) => {
    const value = exercise[field];
    if (field === 'elo' || field === 'time_limit_sec') return !isInteger(value) || value < 0;
    return !isNonEmptyString(value);
  });
  if (pattern === 'output_blitz' && exercise.time_limit_sec !== undefined) {
    if (!isInteger(exercise.time_limit_sec) || exercise.time_limit_sec < 0) {
      missing.push('time_limit_sec');
    }
  }
  if (missing.length) {
    report.error(
      'exercise:missing-field',
      at,
      `missing or invalid required field(s): ${missing.map((m) => `"${m}"`).join(', ')}`,
    );
  }

  if (isString(exercise.prompt) && charLen(exercise.prompt) > MAX_PROMPT) {
    report.error('exercise:too-long', at, `"prompt" exceeds ${MAX_PROMPT} characters`);
  }
  if (isString(exercise.explanation)) {
    const len = charLen(exercise.explanation);
    if (len > MAX_EXPLANATION) {
      report.error('exercise:too-long', at, `"explanation" exceeds ${MAX_EXPLANATION} characters`);
    } else if (len < MIN_EXPLANATION) {
      report.warn(
        'exercise:short-explanation',
        at,
        `explanation is ${len} chars; at least ${MIN_EXPLANATION} recommended for diagnostic feedback`,
      );
    }
  }
  if (isString(exercise.language) && !ALLOWED_LANGUAGES.has(exercise.language)) {
    report.error('exercise:unsupported-language', at, `unsupported language "${exercise.language}"`);
  }
  if (Array.isArray(exercise.tags) && exercise.tags.length > MAX_ARRAY_ITEMS) {
    report.error('exercise:too-many-tags', at, `tags has ${exercise.tags.length} entries (max ${MAX_ARRAY_ITEMS})`);
  }

  // Elo progression by 1-based position.
  if (isInteger(exercise.elo)) {
    const position = index + 1;
    const band = ELO_BANDS.find((b) => position >= b.from && position <= b.to);
    if (band && (exercise.elo < band.min || exercise.elo > band.max)) {
      report.warn(
        'exercise:elo-band',
        at,
        `elo ${exercise.elo} outside recommended ${band.min}-${band.max} for position ${position}`,
      );
    }
  }

  switch (pattern) {
    case 'parsons_order':
      validateParsons(exercise, at, report);
      break;
    case 'spot_the_bug':
      validateSpotTheBug(exercise, at, report);
      break;
    case 'output_blitz':
      validateOutputBlitz(exercise, at, report);
      break;
    case 'fill_blank':
      validateFillBlank(exercise, at, report);
      break;
    case 'architecture_tradeoff':
      validateTradeoff(exercise, at, report);
      break;
  }
}

function requireStringArray(exercise, at, field, report, { required = false, maxItems, maxLen }) {
  const value = exercise[field];
  if (value === undefined || value === null) {
    if (required) report.error('exercise:missing-field', at, `missing required array "${field}"`);
    return null;
  }
  if (!Array.isArray(value)) {
    report.error('exercise:missing-field', at, `"${field}" must be an array`);
    return null;
  }
  if (maxItems !== undefined && value.length > maxItems) {
    report.error('exercise:too-many-items', at, `"${field}" has ${value.length} entries (max ${maxItems})`);
  }
  value.forEach((item, i) => {
    if (!isNonEmptyString(item)) {
      report.error('exercise:missing-field', at, `"${field}[${i}]" must be a non-empty string`);
    } else if (maxLen !== undefined && charLen(item) > maxLen) {
      report.error('exercise:too-long', at, `"${field}[${i}]" exceeds ${maxLen} characters`);
    }
  });
  return value;
}

function validateParsons(exercise, at, report) {
  const lines = requireStringArray(exercise, at, 'lines', report, {
    required: true,
    maxItems: MAX_LINES,
    maxLen: 500,
  });
  if (lines && lines.length === 0) {
    report.error('exercise:missing-field', at, 'parsons "lines" must not be empty');
  }
  const distractors = requireStringArray(exercise, at, 'distractors', report, {
    maxItems: MAX_LINES,
    maxLen: 500,
  });
  if (!lines || !distractors) return;
  const correct = new Set(lines.filter(isNonEmptyString).map(canon));
  distractors.forEach((distractor, i) => {
    if (isNonEmptyString(distractor) && correct.has(canon(distractor))) {
      report.error(
        'exercise:duplicate-distractor',
        at,
        `distractor[${i}] duplicates a correct line: "${distractor}"`,
      );
    }
  });
}

function validateSpotTheBug(exercise, at, report) {
  if (!isNonEmptyString(exercise.code)) {
    report.error('exercise:missing-field', at, 'missing or invalid required string "code"');
    return;
  }
  if (charLen(exercise.code) > MAX_CODE) {
    report.error('exercise:too-long', at, `"code" exceeds ${MAX_CODE} characters`);
  }
  const numbers = exercise.buggy_line_numbers;
  if (!Array.isArray(numbers)) {
    report.error('exercise:missing-field', at, 'missing or invalid array "buggy_line_numbers"');
    return;
  }
  if (numbers.length === 0) {
    report.error('exercise:missing-field', at, '"buggy_line_numbers" must not be empty');
  }
  if (numbers.length > MAX_LINES) {
    report.error('exercise:too-many-items', at, `"buggy_line_numbers" has ${numbers.length} entries (max ${MAX_LINES})`);
  }
  const total = lineCount(exercise.code);
  numbers.forEach((line, i) => {
    if (!isInteger(line)) {
      report.error('exercise:invalid-line-number', at, `buggy_line_numbers[${i}] is not an integer`);
    } else if (line < 1 || line > total) {
      report.error(
        'exercise:invalid-line-number',
        at,
        `buggy_line_numbers[${i}] = ${line} is outside 1-${total}`,
      );
    }
  });
}

function validateOutputBlitz(exercise, at, report) {
  if (exercise.code === undefined || !isString(exercise.code)) {
    report.error('exercise:missing-field', at, 'missing or invalid required string "code"');
  } else if (exercise.code.trim() && charLen(exercise.code) > MAX_CODE) {
    report.error('exercise:too-long', at, `"code" exceeds ${MAX_CODE} characters`);
  }
  const options = requireStringArray(exercise, at, 'options', report, {
    required: true,
    maxLen: 500,
  });
  if (options) {
    if (options.length < 2 || options.length > 4) {
      report.error('exercise:invalid-option-count', at, `output_blitz options must have 2-4 entries, found ${options.length}`);
    }
    checkDuplicateOptions(options, at, report, 'output_blitz');
  }
  checkCorrectIndex(exercise, at, report, Array.isArray(options) ? options.length : null);
}

function validateFillBlank(exercise, at, report) {
  if (!isNonEmptyString(exercise.template)) {
    report.error('exercise:missing-field', at, 'missing or invalid required string "template"');
    return;
  }
  if (charLen(exercise.template) > MAX_CODE) {
    report.error('exercise:too-long', at, `"template" exceeds ${MAX_CODE} characters`);
  }
  const blanks = requireStringArray(exercise, at, 'blanks', report, {
    required: true,
    maxItems: MAX_LINES,
    maxLen: 200,
  });
  if (blanks && blanks.length === 0) {
    report.error('exercise:missing-field', at, '"blanks" must not be empty');
  }
  const decoys = requireStringArray(exercise, at, 'decoys', report, {
    maxItems: MAX_ARRAY_ITEMS,
    maxLen: 200,
  });

  if (blanks) {
    const placeholderList = placeholderIndices(exercise.template);
    const placeholders = new Set(placeholderList);
    const expected = new Set(blanks.map((_, i) => i));
    const missing = [...expected].filter((i) => !placeholders.has(i));
    const extra = [...placeholders].filter((i) => !expected.has(i));
    const repeated = [...placeholders].filter(
      (i) => placeholderList.filter((value) => value === i).length > 1,
    );
    if (
      placeholderList.length !== blanks.length ||
      missing.length ||
      extra.length ||
      repeated.length
    ) {
      report.error(
        'exercise:placeholder-mismatch',
        at,
        `${blanks.length} blank(s) but template has ${placeholderList.length} placeholder(s) ${describeList(placeholders)}` +
          (missing.length ? `; missing ${describeList(missing)}` : '') +
          (extra.length ? `; unexpected ${describeList(extra)}` : '') +
          (repeated.length ? `; repeated ${describeList(repeated)}` : ''),
      );
    }
  }

  if (blanks && decoys) {
    const correct = new Set(blanks.filter(isNonEmptyString).map(canon));
    decoys.forEach((decoy, i) => {
      if (isNonEmptyString(decoy) && correct.has(canon(decoy))) {
        report.error(
          'exercise:duplicate-decoy',
          at,
          `decoy[${i}] duplicates a correct blank: "${decoy}"`,
        );
      }
    });
  }
}

function validateTradeoff(exercise, at, report) {
  if (!isNonEmptyString(exercise.scenario)) {
    report.error('exercise:missing-field', at, 'missing or invalid required string "scenario"');
  } else if (charLen(exercise.scenario) > MAX_SCENARIO) {
    report.error('exercise:too-long', at, `"scenario" exceeds ${MAX_SCENARIO} characters`);
  }

  const constraints = requireStringArray(exercise, at, 'constraints', report, { required: true, maxLen: 100 });
  if (constraints && (constraints.length < 2 || constraints.length > 3)) {
    report.error(
      'exercise:invalid-constraint-count',
      at,
      `architecture_tradeoff constraints must have 2-3 entries, found ${constraints.length}`,
    );
  }

  const options = exercise.options;
  if (!Array.isArray(options)) {
    report.error('exercise:missing-field', at, 'missing or invalid array "options"');
    return;
  }
  if (options.length < 2 || options.length > MAX_OPTIONS) {
    report.error(
      'exercise:invalid-option-count',
      at,
      `architecture_tradeoff options must have 2-${MAX_OPTIONS} entries, found ${options.length}`,
    );
  }

  const labels = new Map();
  options.forEach((option, i) => {
    if (!isObject(option)) {
      report.error('exercise:missing-field', at, `options[${i}] must be an object with label and detail`);
      return;
    }
    if (!isNonEmptyString(option.label)) {
      report.error('exercise:missing-field', at, `options[${i}] missing or invalid "label"`);
    } else {
      if (charLen(option.label) > 100) {
        report.error('exercise:too-long', at, `options[${i}].label exceeds 100 characters`);
      }
      const key = canon(option.label);
      if (labels.has(key)) {
        report.error('exercise:duplicate-option', at, `options[${i}].label duplicates options[${labels.get(key)}]`);
      } else {
        labels.set(key, i);
      }
    }
    if (!isNonEmptyString(option.detail)) {
      report.error('exercise:missing-field', at, `options[${i}] missing or invalid "detail"`);
    } else {
      const len = charLen(option.detail);
      if (len > 1000) {
        report.error('exercise:too-long', at, `options[${i}].detail exceeds 1000 characters`);
      } else if (len < MIN_OPTION_DETAIL) {
        report.warn(
          'exercise:short-option-detail',
          at,
          `options[${i}].detail is ${len} chars; at least ${MIN_OPTION_DETAIL} recommended`,
        );
      }
    }
  });

  checkCorrectIndex(exercise, at, report, options.length);
}

function checkDuplicateOptions(options, at, report, pattern) {
  const seen = new Map();
  options.forEach((option, i) => {
    if (!isNonEmptyString(option)) return;
    const key = canon(option);
    if (seen.has(key)) {
      report.error(
        'exercise:duplicate-option',
        at,
        `${pattern} options[${i}] duplicates options[${seen.get(key)}]: "${option}"`,
      );
    } else {
      seen.set(key, i);
    }
  });
}

function checkCorrectIndex(exercise, at, report, optionCount) {
  if (exercise.correct_index === undefined) {
    report.error('exercise:missing-field', at, 'missing required field "correct_index"');
    return;
  }
  if (!isInteger(exercise.correct_index)) {
    report.error('exercise:invalid-correct-index', at, '"correct_index" must be an integer');
    return;
  }
  if (optionCount !== null && (exercise.correct_index < 0 || exercise.correct_index >= optionCount)) {
    report.error(
      'exercise:invalid-correct-index',
      at,
      `"correct_index" ${exercise.correct_index} is out of range for ${optionCount} options`,
    );
  }
}

// ---------- Main ----------
function main() {
  let options;
  try {
    options = parseArgs(process.argv.slice(2));
  } catch (err) {
    console.error(`ERROR: [cli] ${err.message}`);
    console.error(usage());
    process.exitCode = 2;
    return;
  }
  if (options.help) {
    console.log(usage());
    return;
  }

  const dir = options.dir ? resolve(process.cwd(), options.dir) : join(__dirname, '..', 'plugins');
  let manifestFiles;
  try {
    manifestFiles = discoverManifests(dir);
  } catch (err) {
    console.error(`ERROR: [directory] ${err.message}`);
    process.exitCode = 1;
    return;
  }

  const report = new Report();
  const repoIds = new Map();
  let chapterTotal = 0;
  let exerciseTotal = 0;

  console.log('Vyuha course linter');
  console.log(`Directory: ${dir}`);
  console.log(`Manifests: ${manifestFiles.length}${options.strict ? ' | mode: strict' : ''}`);
  console.log('');

  if (manifestFiles.length === 0) {
    report.error('manifest:none-found', dir, 'no index.json or *-index.json manifests found');
  }

  for (const manifestFile of manifestFiles) {
    const manifestPath = join(dir, manifestFile);
    const before = report.counts();
    let manifest = null;

    try {
      manifest = readJson(manifestPath);
    } catch (err) {
      report.error('manifest:invalid-json', manifestFile, `cannot read/parse JSON: ${err.message}`);
    }

    let chapterRefs = [];
    if (manifest !== null) {
      const shapeOk = validateManifestShape(manifest, manifestFile, report);
      if (shapeOk) {
        if (isNonEmptyString(manifest.repo_id)) {
          if (repoIds.has(manifest.repo_id)) {
            report.error(
              'manifest:duplicate-repo-id',
              manifestFile,
              `repo_id "${manifest.repo_id}" already used by ${repoIds.get(manifest.repo_id)}`,
            );
          } else {
            repoIds.set(manifest.repo_id, manifestFile);
          }
        }
        chapterRefs = manifest.chapters;
      }
    }

    const manifestName = manifest && isNonEmptyString(manifest.repo_id) ? ` (${manifest.repo_id})` : '';
    console.log(`Manifest: ${manifestFile}${manifestName} — ${chapterRefs.length} chapter reference(s)`);

    const chapterIds = new Map();
    chapterRefs.forEach((rawRef, ci) => {
      const ref = validateChapterRef(rawRef, manifestFile, report);
      if (!ref) return;
      const chapterPath = join(dir, ref.path.replace(/^\.\//, ''));
      const chapterWhere = `${manifestFile} chapter "${ref.id}"`;

      if (!chapterIds.has(ref.id)) {
        chapterIds.set(ref.id, ci);
      } else {
        report.error(
          'manifest:duplicate-chapter-id',
          chapterWhere,
          `duplicate chapter id within manifest (first at chapter[${chapterIds.get(ref.id) + 1}])`,
        );
      }

      let chapter;
      try {
        chapter = readJson(chapterPath);
      } catch (err) {
        report.error(
          'chapter:unreadable',
          chapterWhere,
          `cannot read chapter '${ref.path}': ${err.message}`,
        );
        return;
      }

      const chapterBefore = report.counts();
      const result = validateChapter(chapter, ref, `${manifestFile} > ${ref.id}`, report);
      const chapterAfter = report.counts();
      chapterTotal += 1;
      exerciseTotal += result.exerciseCount;
      console.log(
        `  Chapter: ${ref.id} — ${result.exerciseCount} exercise(s); ` +
          `${chapterAfter.errors - chapterBefore.errors} error(s), ` +
          `${chapterAfter.warnings - chapterBefore.warnings} warning(s)`,
      );
    });

    const after = report.counts();
    console.log(
      `  Manifest totals: ${after.errors - before.errors} error(s), ` +
        `${after.warnings - before.warnings} warning(s)`,
    );
    console.log('');
  }

  // Emit diagnostics grouped by manifest.
  const all = [
    ...report.errors.map((entry) => ({ ...entry, severity: 'ERROR' })),
    ...report.warnings.map((entry) => ({ ...entry, severity: 'WARN' })),
  ];
  if (all.length) {
    console.log('Diagnostics');
    for (const entry of all) {
      const location = entry.where ? `${entry.where}: ` : '';
      console.log(`  ${entry.severity}: [${entry.tag}] ${location}${entry.message}`);
    }
    console.log('');
  }

  console.log(`Totals: ${manifestFiles.length} manifest(s), ${chapterTotal} chapter(s), ${exerciseTotal} exercise(s)`);
  console.log(`ERROR total: ${report.errors.length}`);
  console.log(`WARN total: ${report.warnings.length}`);

  const failed = report.errors.length > 0 || (options.strict && report.warnings.length > 0);
  if (failed) {
    const reasons = [];
    if (report.errors.length > 0) reasons.push(`${report.errors.length} error(s)`);
    if (options.strict && report.warnings.length > 0) reasons.push(`${report.warnings.length} warning(s) under --strict`);
    console.log(`Result: FAILED (${reasons.join(', ')})`);
    process.exitCode = 1;
  } else {
    console.log(
      report.warnings.length
        ? 'Result: OK (warnings only; use --strict to fail on warnings)'
        : 'Result: OK',
    );
    process.exitCode = 0;
  }
}

main();
