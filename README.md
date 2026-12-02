# Study Progress Bar

A Claude Code plugin that shows how far you are through a course while you study with Claude. The bar sits in the status line under the prompt and moves one notch each time you finish a chapter:

```
███░░░░░░░ 30%
```

Progress is saved per course, so tomorrow's session picks up where today's left off.

## Install

At the prompt of a terminal session:

```
/plugin install study-progress-bar --marketplace lucascglu-alt/study-progress-bar
```

Answer `y` to add the marketplace, then pick a scope (user is first, for every session).

From a shell:

```bash
claude plugin install study-progress-bar --marketplace lucascglu-alt/study-progress-bar
```

In the desktop app, where `/plugin` does not run: click + next to the prompt box, then Plugins, Add marketplace with `lucascglu-alt/study-progress-bar`, then Add plugin.

It needs a recent Claude Code that runs plugin hooks modules. It was tested on Claude Code 2.1.312 and in the Claude desktop app.

## Use

Study with Claude as usual, for example "Help me review chapter 3 of Biology 101 for the midterm". The bundled `study-progress` skill tells Claude when to move the bar:

- **Start:** Claude names the course and the bar shows the saved progress. The first time, Claude lists every chapter in the exam's scope.
- **A chapter is finished** when it has been taught and all of its practice questions have been done once. Then the bar moves one notch.
- **End:** the bar hides and the progress stays saved.

You can also just tell Claude: "chapter 4 is done", "take chapter 4 back off", or "show my Biology progress".

**100% means every chapter was gone through once, not that you remember it.** Retest on a later day before you count anything as learned.

## How it works

The plugin adds one tool, `study_progress`:

| Field | What it does |
| --- | --- |
| `course` | Required. The course and exam, in the same words every time. Alone, it shows the saved progress. |
| `chapters` | Every chapter in scope, in order. The first time, or when the scope changes. |
| `done` | Every finished chapter. Reporting one twice counts once, and one left out stays finished. |
| `undo` | Chapters marked finished by mistake. |
| `close` | `true` at the end of the session: hides the bar, keeps the progress. |

Progress is kept in the plugin's own store under your Claude Code configuration folder, one entry per course. The plugin makes no network requests of its own. Course and chapter names are part of the conversation with Claude, like anything else you type. Only the main conversation can move the bar, not subagents.

The logic is in `hooks/study-logic.ts`, the hooks in `hooks/register.ts`, and the tests in `tests/`. Run them with `claude plugin test .`

## License

MIT
