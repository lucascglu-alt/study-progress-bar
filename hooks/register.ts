import { atom, read, update } from 'claude-code'
import type { EngineInterface, Register } from 'claude-code'

import { STORE_PREFIX, STUDY_TOOL_SPEC, applyCall, normalise, restoreCourse, studyBar, studyReply } from './study-logic'

/** The course whose bar is showing. Session state, so a reload keeps the bar. */
const studyAtom = atom({ plugin: 'study-progress-bar', key: 'study' } as const, null)

async function showBar($: EngineInterface): Promise<void> {
  const study = await read($, studyAtom)
  try {
    $.ui.status(study === null ? undefined : studyBar(study))
  } catch {
    // No status line to pin to.
  }
}

export const register: Register = on => {
  on('session.start', async ($, e, next) => {
    try {
      await $.tool.register(STUDY_TOOL_SPEC)
    } catch {
      // Under `claude plugin test` nothing registers tools; the hook still answers it.
    }
    await showBar($)
    return next(e)
  })

  on('tool.call', { tool: 'mcp__study-progress-bar__study_progress' }, async ($, e) => {
    if (e.agentId !== undefined) return { deny: 'Only the main conversation moves the study bar.' }
    const name = typeof e.course === 'string' ? e.course.trim().replace(/\s+/g, ' ') : ''
    if (name === '') return { deny: 'study_progress needs `course`.' }
    const key = `${STORE_PREFIX}${normalise(name)}`

    const saved = restoreCourse(await $.store.get(key))
    const outcome = applyCall(saved, { course: name, chapters: e.chapters, done: e.done, undo: e.undo })
    if ('problem' in outcome) {
      // A new course and a misspelt one look the same: name the saved ones.
      const others = saved !== null ? [] : (await $.store.keys()).filter(k => k.startsWith(STORE_PREFIX)).map(k => k.slice(STORE_PREFIX.length))
      return { deny: others.length > 0 ? `${outcome.problem} Saved courses: ${others.join('; ')}.` : outcome.problem }
    }

    // Saved first: a bar that moved always has its progress on disk.
    const { course } = outcome
    await $.store.set(key, course)
    const isClosed = e.close === true
    await update($, studyAtom, () => (isClosed ? null : course))
    await showBar($)
    return { result: studyReply(course, isClosed) }
  }).catch(() => ({ deny: 'The study bar could not save that. Tell the person the progress was not recorded, then try again.' }))
}
