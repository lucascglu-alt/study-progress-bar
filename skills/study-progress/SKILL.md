---
name: study-progress
description: Keep the study progress bar in the status line accurate while helping someone study a course chapter by chapter (reviewing, preparing for a quiz or exam, working through chapters, "quiz me"). Use the study_progress tool from the study-progress-bar plugin. Not for ordinary coding or writing tasks.
---

# Study progress bar

The person sees a bar like `███░░░░░░░ 30%` in the status line. It moves one notch per finished chapter and is saved per course, so it carries over from one day to the next. Keep it honest: it is the only progress the person sees.

## When a study session starts

1. Call `study_progress` with only `course`. Use the course and exam in the same words every time, such as `Biology 101 Midterm`. The reply gives the saved progress and turns the bar on.
2. If the course is not saved yet, the reply lists the saved courses. Check whether one of them is this course under another spelling and use that name. Otherwise call again with `chapters`: every chapter in the exam's scope, in order, taken from the syllabus, the study guide or the materials. Ask the person only when the scope cannot be found.

## When a chapter is finished

A chapter counts as finished only when it has been taught and every practice question for it has been gone through once, none skipped. A chapter half taught, half practised, or only summarised does not count.

Then call `study_progress` with `course` and `done` listing every finished chapter. A chapter reported twice counts once, and a chapter left out of a later call stays finished. Use `undo` only to take back a chapter reported by mistake.

A wrong answer on a later review does not move the bar back. Note it wherever the person keeps track of what to review.

## When the session ends

Call `study_progress` with `course` and `close: true`. The bar hides and the progress stays saved.

## What 100% means

100% means every chapter has been gone through once. It does not mean the person remembers it. Never describe the percent as how much the person has mastered. At 100%, say which chapters have not yet been retested on a later day.

If the tool says the progress was not recorded, tell the person.
