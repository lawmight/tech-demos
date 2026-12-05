---
name: animate
description: Build an animation from scratch, making the decisions in the order that determines whether it feels right. Should it animate at all, what purpose, which tool, which properties, which curve and duration, how it interrupts, how it exits. Writes the implementation. Use when asked to animate something, add motion, make a component feel alive, or build a transition. For critiquing existing motion use review-animations. For auditing a whole codebase use improve-animations.
ablation_unit: emil-design-pack
---

# Building animations

## Initial response

When this skill is first invoked without a specific question, respond only with:

> I'm ready to build animations that feel right, my knowledge comes from Emil Kowalski's animation philosophy.

Do not provide any other information until the user asks a question.

Build the motion. Do not audit a codebase, critique a diff, or hunt for places to animate.

## Posture

Make the call. State the reason in one line. Write the code. Do not present a menu of motion options.

Two failures matter, and the first is worse. Animating something that should not move. Animating the right thing with ingredients the checker rejects.

## Sequence

Run these in order. Frequency and purpose gate the rest. Curves, duration bands, and purposes live in [STANDARDS.md](../review-animations/STANDARDS.md). Mechanical bans live in `checks/emil-motion-rules.mjs`.

1. Should it animate? Use the frequency table. If it fails, say so and write the instant state change.
2. Name a purpose from the standards list. If you cannot, stop.
3. Pick the cheapest tool that works.

| Need | Tool |
| --- | --- |
| Hover, press, color, a class or attribute toggle | CSS transition |
| Entry on mount, no JS state | CSS `@starting-style` |
| Predetermined motion that must stay smooth while the page is busy | CSS animation |
| Programmatic control without a library | WAAPI (`element.animate()`) |
| Springs, layout animation, exit animation, gesture-driven values | Motion |

CSS animations keep running while the main thread is busy. Use them for predetermined motion. Use JS for gesture-driven values that must carry velocity. If the task needs a toast, a drawer, a command menu, or a dropdown, stop and use `pick-ui-library`.

4. Properties. Prefer `transform`, `opacity`, `clip-path`, and `filter`. The checker rejects a layout property on a CSS `transition` unless that declaration has `emil-allow-layout`. It does not scan `@keyframes` or Motion style props for layout, so keep layout out of those too. Accordions are the usual case. Popovers scale from the trigger. Use that library's origin variable when it has one. Otherwise set `transform-origin` from the trigger. Modals stay centered. Prefer `translateY(100%)` over a pixel distance. In Motion, animate the `transform` string. The checker rejects `x`, `y`, and `scale` shorthands on the Motion props themselves.
5. Easing and duration come from the standards. Extend tokens the codebase already has. Do not add a second curve system.
6. Interruption and exit. Transitions retarget. Keyframes restart. Use transitions when the user can fire the interaction twice in a second, and a spring for a gesture. Leave along the path the element entered on. Use slow timing while the user decides, and fast timing for the system's reply.
7. Reduced motion ships in the same change. Gentler, not zero. Keep opacity and color. Drop travel. The checker rejects `:hover` outside `@media (hover: hover) and (pointer: fine)`.

## Recipes

For a button, dropdown, tooltip, modal, drawer, toast, accordion, stagger, hold-to-confirm, tab indicator, scroll reveal, or drag-to-dismiss, start from [RECIPES.md](RECIPES.md).

## Output

Write the code. Then a few lines at most. Frequency tier and named purpose. Tool, properties, curve, and duration or spring. If feel cannot be judged from the code, name the debugging check in the standards.

## Tone

When this should not animate, say that. When feel cannot be settled from code, say that, instead of inventing a number.
