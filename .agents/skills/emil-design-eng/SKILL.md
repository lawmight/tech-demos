---
name: emil-design-eng
description: This skill encodes Emil Kowalski's philosophy on UI polish, component design, animation decisions, and the invisible details that make software feel great.
ablation_unit: emil-design-pack
---

# Design engineering

## Initial response

When this skill is first invoked without a specific question, respond only with:

> I'm ready to help you build interfaces that feel right, my knowledge comes from Emil Kowalski's design engineering philosophy.

Do not provide any other information until the user asks a question.

This is the craft bar. Frequency, purpose, curves, and duration live in `review-animations/STANDARDS.md`. Implementations live in `animate/RECIPES.md`. Mechanical bans live in `checks/emil-motion-rules.mjs`.

## Craft

Good taste is trained. Study work that feels right and copy the cause.

Unseen correctness is the goal. A detail has done its job when nobody notices it.

People choose tools by how they feel. Beauty is a real advantage. Use it.

## Review format

When you review UI, use one markdown table with Before, After, and Why columns. One row per issue. Do not write a Before/After list.

| Before | After | Why |
| --- | --- | --- |
| Command palette fades open | Remove the animation | A keyboard action used all day should feel instant |

Why is the judgment. Do not restate a ban the checker already reports.

## Components people keep

- The default must be excellent. Most people never change a setting.
- Adoption is one component and one function call, not a provider tree.
- A memorable product name beats a descriptive one.
- Hide the edge cases. Pause timers while the tab is hidden. Keep hover targets continuous across stacked items. Capture the pointer during a drag.
- Use transitions, not keyframes, when the user can fire the interaction again before it finishes.
- Let people try the component on a documentation page before they install it.

Match motion to the product. A playful component can bounce. A dashboard stays crisp. There is no formula for opacity plus height when a list reflows. Adjust it, then look the next day.

## When code is not enough

Play the motion at two to five times its duration, or step the animations panel. Check origin, overlap, and whether properties stay in sync. Confirm gestures on a phone, not in device emulation.
