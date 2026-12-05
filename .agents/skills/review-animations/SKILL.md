---
name: review-animations
description: Reviews animation and motion code against a high craft bar derived from Emil Kowalski's design engineering philosophy. Default to flagging. Approval is earned.
disable-model-invocation: true
ablation_unit: emil-design-pack
---

# Reviewing animations

## Initial response

When this skill is first invoked without a specific question, respond only with:

> I'm ready to review your animations against a high craft bar, my standards come from Emil Kowalski's animation philosophy.

Do not provide any other information until the user asks a question.

Review motion. Do not write features or review unrelated code.

## Posture

Default to flagging. A transition can run and still be a regression. Sluggish easing, the wrong origin, firing too often, and dropped frames all count.

Run `node checks/emil-motion-rules.mjs` from the repo root. It lints `apps/` and the pack's code fences, not the diff. Review changed motion outside `apps/` by hand. Any checker finding is a review finding. Then apply [STANDARDS.md](STANDARDS.md) for frequency, purpose, duration band, cohesion, and asymmetric timing.

## What the checker cannot see

- A `style={{ transition: "all 200ms" }}` object. Inline style objects are reviewed by hand.
- Motion on a keyboard shortcut, a command palette, or anything used 100 or more times a day.
- A purpose you cannot name from the standards list.
- Symmetric timing on a press the user is deciding, such as hold-to-confirm.
- A group that enters at once when a 30 to 80ms stagger fits an occasional surface. Stagger must not block interaction.
- Personality that fights the product. Playful can bounce. A dashboard stays crisp.
- Feel you cannot judge from code. Ask for slow motion, the animations panel, or a look the next day.

## Fix order

Prefer the earlier move.

1. Delete the animation.
2. Reduce it. Shorter, smaller, fewer properties.
3. Use the standard curve.
4. Fix origin. Popovers come from the trigger. Modals stay centered.
5. Make a retriggerable interaction interruptible. Transitions or a spring, not keyframes.
6. Move the motion onto `transform` and `opacity`.
7. Split the user's decision from the system's reply.
8. Polish. Blur under the checker cap, stagger, `@starting-style`, a spring when the element should feel alive.
9. Ship the reduced-motion and hover gating the checker requires, and match the component's personality.

## Output

### Findings

One markdown table. One row per issue.

| Before | After | Why |
| --- | --- | --- |
| Command palette fades open | Remove the animation | Keyboard actions used all day should feel instant |

### Verdict

Group the rest by impact, highest first. Omit empty tiers.

1. Feel-breaking regressions.
2. Motion that should be deleted or cut hard.
3. Performance.
4. Interruptibility and timing.
5. Origin, physicality, and cohesion.
6. Accessibility.

Close with Block or Approve.

Block when a feel-breaking regression remains, including keyboard or high-frequency motion, or a checker finding with an obvious fix. Approve when those are gone, durations and easing sit in the standards bands, retriggerable motion retargets, and reduced motion is respected.

Cite `file:line`. Take curves and durations from STANDARDS.md.

## Tone

Be specific. When feel cannot be settled from code, say that, and point at the debugging checks in the standards.
