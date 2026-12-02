// Everything that needs no `$`. One course is a list of chapters;
// the bar moves one notch when a whole chapter is finished.

import type { StudyCourse } from '../types'

export const STUDY_TOOL = 'mcp__study-progress-bar__study_progress'
/** One store key per course, so two study sessions never overwrite each other's course. */
export const STORE_PREFIX = 'study.course.'
export const BAR_CELLS = 10
export const MAX_CHAPTERS = 100

export const STUDY_TOOL_SPEC = {
  name: 'study_progress',
  description:
    'Show or move the study progress bar in the status line while the person studies a course. One notch per finished chapter, saved per course across days. ' +
    'Call with only `course` when a study session starts (the saved progress comes back). ' +
    'First time for a course: also pass `chapters`, every chapter in scope, in order. ' +
    'When a whole chapter is finished, pass `done` with every finished chapter. ' +
    '`undo` takes a chapter back off. `close: true` when the session ends hides the bar and keeps the progress. Not for ordinary task steps.',
  inputSchema: {
    type: 'object',
    properties: {
      course: { type: 'string', description: 'The course and exam, always the same words, e.g. "Biology 101 Midterm".' },
      chapters: { type: 'array', items: { type: 'string' }, description: 'All chapters in scope. Only the first time, or when the scope changes.' },
      done: { type: 'array', items: { type: 'string' }, description: 'Every finished chapter, named as in `chapters`.' },
      undo: { type: 'array', items: { type: 'string' }, description: 'Chapters marked finished by mistake.' },
      close: { type: 'boolean', description: 'True at the end of the study session.' },
    },
    required: ['course'],
  },
  isDeferred: false,
}

export function normalise(text: string): string {
  return text.normalize('NFKC').trim().replace(/\s+/g, ' ').toLowerCase()
}

/** A list of names: strings only, trimmed, no blanks, no repeats. */
export function names(raw: unknown): string[] {
  if (!Array.isArray(raw)) return []
  const out: string[] = []
  const seen = new Set<string>()
  for (const item of raw) {
    if (typeof item !== 'string') continue
    const name = item.trim().replace(/\s+/g, ' ')
    const key = normalise(name)
    if (key === '' || seen.has(key)) continue
    seen.add(key)
    out.push(name)
  }
  return out
}

/** A saved course as read back from the store, or null when it is not one. */
export function restoreCourse(raw: unknown): StudyCourse | null {
  if (typeof raw !== 'object' || raw === null) return null
  const { course, chapters, done } = raw as Record<string, unknown>
  const list = names(chapters)
  if (typeof course !== 'string' || list.length === 0) return null
  const finished = new Set(names(done).map(normalise))
  return { course, chapters: list, done: list.filter(c => finished.has(normalise(c))) }
}

export type StudyOutcome = { course: StudyCourse } | { problem: string }

/** The saved course with this call applied. Reporting a chapter twice counts once. */
export function applyCall(
  saved: StudyCourse | null,
  call: { course: string; chapters?: unknown; done?: unknown; undo?: unknown },
): StudyOutcome {
  // A list that was passed but holds no usable name is a mistake, never "no list":
  // read as no list, a malformed `done` would answer as if it had been saved.
  for (const field of ['chapters', 'done', 'undo'] as const) {
    if (call[field] !== undefined && !Array.isArray(call[field])) return { problem: `\`${field}\` must be a list of chapter names. Nothing was saved.` }
  }
  const given = names(call.chapters)
  if (given.length > MAX_CHAPTERS) return { problem: `At most ${MAX_CHAPTERS} chapters. Nothing was saved.` }
  const chapters = given.length > 0 ? given : (saved?.chapters ?? [])
  if (chapters.length === 0) return { problem: 'This course has no saved chapters yet. Pass `chapters` with every chapter in scope.' }

  const known = new Set(chapters.map(normalise))
  const done = names(call.done).map(normalise)
  const undo = names(call.undo).map(normalise)
  const unknown = [...done, ...undo].filter(c => !known.has(c))
  if (unknown.length > 0) {
    return { problem: `Not in this course: ${unknown.join(', ')}. Its chapters are: ${chapters.join(', ')}. Nothing was saved.` }
  }
  // Earlier chapters stay finished even when a call leaves them out.
  const finished = new Set([...(saved?.done ?? []).map(normalise), ...done])
  for (const c of undo) finished.delete(c)
  return { course: { course: saved?.course ?? call.course, chapters, done: chapters.filter(c => finished.has(normalise(c))) } }
}

/** 0 to 100; 100 only when every chapter is finished, as a course has at most MAX_CHAPTERS (100). */
export function studyPercent(course: StudyCourse): number {
  const total = course.chapters.length
  if (total === 0) return 0
  if (course.done.length >= total) return 100
  return Math.round((course.done.length / total) * 100)
}

/** "███░░░░░░░ 30%": the bar and the percent, nothing else. */
export function studyBar(course: StudyCourse): string {
  const total = course.chapters.length
  const isAll = total > 0 && course.done.length >= total
  const filled = isAll ? BAR_CELLS : Math.min(BAR_CELLS - 1, Math.round((course.done.length / Math.max(1, total)) * BAR_CELLS))
  return `${'█'.repeat(filled)}${'░'.repeat(BAR_CELLS - filled)} ${studyPercent(course)}%`
}

/** What the model reads back. */
export function studyReply(course: StudyCourse, isClosed: boolean): string {
  const left = course.chapters.filter(c => !course.done.includes(c))
  return [
    `${course.course}: ${studyPercent(course)}%, ${course.done.length} of ${course.chapters.length} chapters finished.`,
    `Finished: ${course.done.join(', ') || 'none'}.`,
    `Left: ${left.join(', ') || 'none'}.`,
    isClosed ? 'The bar is hidden; the progress is saved.' : 'The bar is showing.',
  ].join(' ')
}
