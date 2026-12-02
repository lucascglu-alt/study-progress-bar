import { describe, expect, mock, test } from 'claude-code/testing'
import type { Engine } from 'claude-code/testing'
import type { On } from 'claude-code'

import { applyCall, restoreCourse, studyBar, studyPercent } from '../hooks/study-logic'
import type { StudyCourse } from '../types'

const STUDY_TOOL = 'mcp__study-progress-bar__study_progress'
const TEN = Array.from({ length: 10 }, (_, i) => `Ch ${i + 1}`)
const KEY = 'study.course.biology 101 midterm'
const COURSE = 'Biology 101 Midterm'

function course(total: number, done: number): StudyCourse {
  const chapters = Array.from({ length: total }, (_, i) => `Ch ${i + 1}`)
  return { course: COURSE, chapters, done: chapters.slice(0, done) }
}

type World = { status: () => string | undefined; store: Record<string, unknown>; breakStore: () => void; settle: () => Promise<void> }

function bottoms(on: On, store: Record<string, unknown> = {}): World {
  let status: string | undefined
  let isBroken = false
  const clock = mock.clock(on, { now: 1_000_000 })
  on('store.get', (_, e) => ({ value: store[e.key] }))
  on('store.keys', () => ({ value: Object.keys(store) }))
  on('store.set', (_, e) => {
    if (isBroken) throw new Error('disk full')
    store[e.key] = JSON.parse(JSON.stringify(e.value))
    return { value: undefined }
  })
  on('session.start', (_, e) => ({ cwd: e.cwd }))
  on('ui.status', (_, e) => {
    status = e.text
    return { value: undefined }
  })
  return { status: () => status, store, breakStore: () => { isBroken = true }, settle: () => clock.settle() }
}

async function study($: Engine, input: Record<string, unknown>): Promise<string> {
  const ran = await $.tool.call({ tool: STUDY_TOOL, course: COURSE, ...input } as never)
  return String(ran.deny ?? ran.result ?? ran.text)
}

describe('The arithmetic', () => {
  test('the bar moves one notch per chapter and is full only when every chapter is finished', () => {
    expect(studyBar(course(10, 0))).toBe('░░░░░░░░░░ 0%')
    expect(studyBar(course(10, 3))).toBe('███░░░░░░░ 30%')
    expect(studyBar(course(5, 1))).toBe('██░░░░░░░░ 20%')
    expect(studyBar(course(3, 1))).toBe('███░░░░░░░ 33%')
    expect(studyBar(course(10, 10))).toBe('██████████ 100%')
    expect(studyPercent(course(100, 99))).toBe(99)
    expect(studyBar(course(100, 99))).toBe('█████████░ 99%')
    expect(studyPercent(course(0, 0))).toBe(0)
  })

  test('a list that is not a list is refused, never read as empty', () => {
    const saved = course(10, 2)
    for (const call of [{ done: 'Ch 3' }, { done: 3 }, { undo: 'Ch 1' }, { chapters: 'Ch 1' }, { done: null }]) {
      expect('problem' in applyCall(saved, { course: COURSE, ...call })).toBe(true)
    }
  })

  test('a changed scope keeps the finished chapters still in it', () => {
    const out = applyCall(course(4, 2), { course: COURSE, chapters: ['Ch 2', 'Ch 3', 'Ch 9'] })
    expect('course' in out ? out.course.done : null).toEqual(['Ch 2'])
  })

  test('a broken saved value reads as none', () => {
    for (const raw of [undefined, null, 'x', {}, { course: 'A', chapters: [] }, { chapters: ['Ch 1'] }]) expect(restoreCourse(raw)).toBeNull()
    expect(restoreCourse({ course: 'A', chapters: ['Ch 1', 'Ch 1 ', 'Ch 2'], done: ['ch 1', 'Gone'] })).toEqual({ course: 'A', chapters: ['Ch 1', 'Ch 2'], done: ['Ch 1'] })
  })
})

describe('The tool', () => {
  test('answers before any plan exists, shows the bar, moves it and saves it', async ($, on) => {
    const world = bottoms(on)
    expect(await study($, { chapters: TEN })).toContain('0%')
    expect(world.status()).toBe('░░░░░░░░░░ 0%')
    await study($, { done: ['Ch 1'] })
    expect(world.status()).toBe('█░░░░░░░░░ 10%')
    expect((world.store[KEY] as StudyCourse).done).toEqual(['Ch 1'])
  })

  test('a repeat counts once, a left-out chapter stays, undo takes one off', async ($, on) => {
    const world = bottoms(on)
    await study($, { chapters: TEN, done: ['Ch 1', 'Ch 2'] })
    await study($, { done: ['Ch 2', 'ch  2'] })
    expect(world.status()).toBe('██░░░░░░░░ 20%')
    await study($, { done: ['Ch 3'] })
    expect(world.status()).toBe('███░░░░░░░ 30%')
    await study($, { undo: ['Ch 3'] })
    expect(world.status()).toBe('██░░░░░░░░ 20%')
  })

  test('a new day: only the course name brings the saved progress back', async ($, on) => {
    const world = bottoms(on, { [KEY]: course(10, 4) })
    const reply = await study($, { course: '  biology  101   MIDTERM ' })
    expect(reply).toContain('4 of 10')
    expect(reply).toContain('Finished: Ch 1, Ch 2, Ch 3, Ch 4.')
    expect(world.status()).toBe('████░░░░░░ 40%')
  })

  test('an unknown course names the saved ones and an unknown chapter saves nothing', async ($, on) => {
    const world = bottoms(on, { [KEY]: course(10, 4) })
    const missing = await study($, { course: 'Bio 101' })
    expect(missing).toContain('biology 101 midterm')
    expect(Object.keys(world.store)).toEqual([KEY])
    expect(await study($, { done: ['Ch 11'] })).toContain('Not in this course: ch 11')
    expect((world.store[KEY] as StudyCourse).done.length).toBe(4)
    expect(world.status()).toBeUndefined()
  })

  test('two courses keep their own progress', async ($, on) => {
    const world = bottoms(on, { [KEY]: course(10, 4) })
    await study($, { course: 'Chemistry Final', chapters: ['A', 'B', 'C', 'D', 'E'], done: ['A'] })
    expect(world.status()).toBe('██░░░░░░░░ 20%')
    await study($, {})
    expect(world.status()).toBe('████░░░░░░ 40%')
  })

  test('a save that fails does not move the bar', async ($, on) => {
    const world = bottoms(on)
    await study($, { chapters: TEN })
    world.breakStore()
    expect(await study($, { done: ['Ch 1'] })).toContain('not recorded')
    expect(world.status()).toBe('░░░░░░░░░░ 0%')
  })

  test('a helper cannot move the bar', async ($, on) => {
    const world = bottoms(on, { [KEY]: course(10, 4) })
    await study($, { done: ['Ch 5'], agentId: 'agent-1' })
    expect((world.store[KEY] as StudyCourse).done.length).toBe(4)
    expect(world.status()).toBeUndefined()
  })
})

describe('The status line', () => {
  test('close hides the bar and keeps the progress; a new session shows nothing until a course is named', async ($, on) => {
    const world = bottoms(on)
    await $.session.start({ cwd: '/tmp/study-test', surface: 'terminal', isInteractive: true })
    expect(world.status()).toBeUndefined()
    await study($, { chapters: TEN, done: ['Ch 1'] })
    expect(world.status()).toBe('█░░░░░░░░░ 10%')
    expect(await study($, { close: true })).toContain('the progress is saved')
    expect(world.status()).toBeUndefined()
    expect((world.store[KEY] as StudyCourse).done).toEqual(['Ch 1'])
  })

  test('a reload brings the bar back while a study session is on', async ($, on) => {
    const world = bottoms(on)
    await study($, { chapters: TEN, done: ['Ch 1', 'Ch 2'] })
    await $.session.start({ cwd: '/tmp/study-test', surface: 'desktop', isInteractive: true })
    expect(world.status()).toBe('██░░░░░░░░ 20%')
  })
})
