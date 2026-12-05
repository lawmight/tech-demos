---
ablation_unit: emil-design-pack
---

# Animation standards

These are the calls the checker cannot make. Banned patterns, and the three curves below, are enforced by `checks/emil-motion-rules.mjs`. Copy implementations from `animate/RECIPES.md`.

## Frequency

| Frequency | Decision |
| --- | --- |
| 100+ times a day (keyboard shortcuts, command palette) | No animation |
| Tens of times a day (hover, list navigation) | Near-imperceptible, or nothing |
| Occasional (modals, drawers, toasts) | Standard animation |
| Rare or first time (onboarding, success, celebration) | Delight is allowed here |

Keyboard-initiated actions do not animate. Raycast has no open or close animation. That is the right call for something opened hundreds of times a day.

## Purpose

Name one before you build or approve motion.

- Feedback. The interface confirms it heard the user.
- Spatial consistency. Show where something came from or went.
- State indication. A state change stays legible.
- Preventing a jarring change. Content would otherwise teleport.
- Explanation. Marketing or onboarding only.
- Delight. Only at the rare or first-time tier.

"It looks cool" on a frequent surface is a reason to stop. Do not move data the user is reading or acting on. A decorative mouse-tracking effect can live on a marketing page. It does not belong on a graph in a banking app.

## Easing

- Entering or exiting uses the ease-out curve.
- Moving or morphing on screen uses ease-in-out.
- Hover and color use `ease`.
- Constant motion (a marquee, a progress fill, a hold-to-confirm fill) uses `linear`.
- When none of those fit, use `var(--ease-out)`.

```css
:root {
  --ease-out: cubic-bezier(0.23, 1, 0.32, 1);
  --ease-in-out: cubic-bezier(0.77, 0, 0.175, 1);
  --ease-drawer: cubic-bezier(0.32, 0.72, 0, 1);
}
```

Do not invent a curve. The keywords `ease-in`, `ease-out`, and `ease-in-out` are rejected. `ease` and `linear` stay legal. If a new curve is truly required, add it to `CURVES` in the checker in the same change.

## Duration

| Element | Duration |
| --- | --- |
| Button press | 100 to 160ms |
| Tooltips and small popovers | 125 to 200ms |
| Dropdowns and selects | 150 to 250ms |
| Modals and drawers | 200 to 500ms |
| Marketing or explanation | Can be longer |

UI motion stays under 300ms unless it is a modal, a drawer, or a deliberate hold. A 180ms dropdown feels faster than a 400ms one. A faster spinner makes the same load feel quicker. After the first tooltip opens, neighbors open with no delay and no animation.

Hold-to-confirm is slow on the press (about 2s, linear) and fast on release (about 200ms). Slow where the user is deciding. Fast where the system answers.

## Springs

Use a spring for drag with momentum, a gesture the user can reverse, or an element that should feel alive. Do not use one for a predetermined fade.

```js
{ type: "spring", duration: 0.5, bounce: 0.2 }
```

Reserve bounce for drag-to-dismiss and playful moments. When bounce is set and is not zero, the checker requires a value from 0.1 to 0.3.

Dismiss on a flick, not only on distance. Velocity is `Math.abs(distance) / elapsedMs`, and the drag recipe uses `0.11`. Pointer capture, a single touch point, and damping past the edge belong to that recipe.

## Cohesion

Match the product. A playful component can be bouncier. A dashboard stays crisp. Sonner sits a little slower than this UI budget and uses `ease`, because the motion matches the component. When a list reflows, opacity and height have no formula. Adjust them, then look again the next day.

## Reduced motion

Reduced motion means fewer and gentler animations, not zero. Keep opacity and color. Drop travel. The checker requires `prefers-reduced-motion` or `useReducedMotion` in any stylesheet that animates `transform`.

## Debugging

When the code looks right and the feel is still uncertain, play the motion at two to five times its duration, or step the animations panel. Check origin, whether two states read as two objects, and whether properties stay in sync. Confirm gestures on a phone.
