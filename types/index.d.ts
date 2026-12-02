/**
 * Study Progress Bar's shared state, under the plugin's own key:
 * `$.state.get({ plugin: 'study-progress-bar', key: 'study' })`.
 */

/** One course: its chapters in order, and the ones finished. Saved in `$.store`, one key per course. */
export type StudyCourse = {
  course: string
  chapters: string[]
  /** A subset of `chapters`, in the same order. */
  done: string[]
}

declare module 'claude-code' {
  interface PluginState {
    'study-progress-bar': {
      /** The course whose bar is in the status line, or null when no study session is on. */
      study: StudyCourse | null
    }
  }
}
