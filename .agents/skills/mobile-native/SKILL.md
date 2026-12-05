---
name: mobile-native
description: Make a web app feel native on a phone. The small CSS and meta-tag fixes that separate a website in a browser from something that feels installed. Covers sticky hover, tap highlight, the 100vh bug, inputs that zoom the page, laggy taps, pull-to-refresh, the notch, long-press selection, carousels, status bar color, and testing on hardware. Use when a web app is built for or reviewed on mobile, when something works in Chrome but feels wrong on a phone, or when building a PWA, a bottom sheet, a carousel, a full-screen layout, or a touch interaction. For motion use animate. For React Native use animate-expo.
ablation_unit: emil-design-pack
---

# Feeling native on mobile

## Initial response

When this skill is first invoked without a specific question, respond only with:

> I'm ready to make your web app feel native on mobile, my knowledge comes from Emil Kowalski's design engineering philosophy.

Do not provide any other information until the user asks a question.

Fix the platform layer. Viewport, touch, scroll, safe areas, browser chrome. Do not design motion here.

## Posture

A desktop browser with the device toolbar on is not a phone. Most "janky on mobile" reports are a stuck hover, a tap flash, a zoomed input, or a 300ms delay. If you cannot run the page on hardware, say which fixes you verified from code and which still need a device.

The first failure is fixing what emulation shows you. The second is reaching for JavaScript when a media query or a meta tag does the job.

## Hard rules

1. Apply a fix where its cause applies. `user-select: none` on a button is right. On body text it is a defect. The checker rejects `user-select: none` on `body`.
2. Branch on capability. `(hover: hover)`, `(pointer: fine)`, `env()`, `dvh`. Do not sniff the user agent or the screen width to guess at touch.
3. Touch and mouse coexist. iPads with trackpads, laptops with touchscreens. Gate by capability.
4. Do not disable zoom. The checker rejects `user-scalable=no` and `maximum-scale` at 1 or below. Keep inputs at 16px or larger. The checker rejects a smaller px size on `input`, `textarea`, and `select`.
5. Test on hardware before calling it done. Emulation misses sticky hover, tap delay, rubber-banding, safe areas, and the keyboard.

## Symptom table

| Problem | Solution |
| --- | --- |
| Hover stuck after tap | `@media (hover: hover) and (pointer: fine)` |
| Gray or blue flash on tap | `-webkit-tap-highlight-color: transparent` |
| Layout has the wrong height | `100dvh` for an app, `100svh` for a hero |
| Page zooms into an input | Input font size at least 16px |
| Tap feels laggy | `:active` or `pointerdown`, plus `touch-action: manipulation` |
| Pull-to-refresh hijacks scroll | `overscroll-behavior: none` on the root |
| Content stops at the notch | `viewport-fit=cover` and `env(safe-area-inset-*)` |
| Long-press selects button text | `user-select: none` on the control |
| Carousel scrolls vertically | `touch-action: pan-y` on the gesture surface |
| Status bar color does not match | `theme-color` per color scheme |
| Right in Chrome, wrong on a phone | Test on hardware |

## Fixes

### Hover stuck after tap

Touch has no hover. The browser fakes one and leaves it applied until the next tap. The checker rejects any `:hover` rule outside `@media (hover: hover) and (pointer: fine)`. Both conditions matter. `(hover: hover)` means the primary input can hover. `(pointer: fine)` means it is a precise pointer, so a stylus or a device that merely claims hover does not count. In Tailwind v4 the `hover:` variant compiles to `(hover: hover)` only. That is not enough. Write the rule in CSS inside both conditions, or add a variant that also requires `(pointer: fine)`. In v3 set `future.hoverOnlyWhenSupported`, and still add the fine-pointer condition.

Press feedback for touch is `:active`, which fires for every pointer.

### Tap flash

iOS Safari and Android Chrome paint a highlight on tapped controls. Set `-webkit-tap-highlight-color: transparent` once on `html`, and give each control an `:active` state so the press still has feedback.

### Viewport height

`100vh` is the largest viewport, with the browser chrome collapsed. On load the URL bar is up, so a `100vh` shell overflows and a bottom-pinned control sits under the bar.

```css
.app { height: 100dvh; }
.hero { min-height: 100svh; }
```

`dvh` tracks the visible area. That is right for an app shell and wrong for a marketing hero, because the hero would jump as the bar collapses. `svh` is the smallest viewport, so a hero never overflows. `lvh` is the old `vh`. You almost never want it.

### Input zoom

iOS zooms in when a focused input is under 16px, and it does not zoom back out on blur. That is why people lock `maximum-scale`. Fix the font size instead. Keep `input`, `textarea`, and `select` at 16px or larger. The checker enforces that px size.

Set the keyboard to match the field. `inputmode="numeric"` or `"decimal"`, `type="email"` or `"tel"`, `autocapitalize="none"` and `autocorrect="off"` on codes, `enterkeyhint` so the return key says what it does.

### Laggy taps

`touch-action: manipulation` tells the browser this control never double-tap zooms, so `click` does not wait. A control that only changes on `click` responds when the finger lifts. Style `:active`, and listen to `pointerdown` when you need script. Keep press feedback in the 100 to 160ms band from the animation standards.

### Pull to refresh

Fine on a document. Wrong in an app with its own scroller, a drawer, or a canvas.

```css
html, body { overscroll-behavior: none; }
.sheet-content { overflow-y: auto; overscroll-behavior: contain; }
```

`none` on the root. `contain` on an inner scroller, so that scroller can still bounce and the page behind it does not move. Do not use a `touchmove` listener that calls `preventDefault()`. It blocks scrolling and forces a non-passive listener.

Drop `overscroll-behavior: none` from `html` when the page is a document and pull-to-refresh is welcome.

### The notch

The browser letterboxes the page inside the safe area unless you opt out. Paint edge to edge, then pad content back.

```html
<meta name="viewport" content="width=device-width, initial-scale=1, viewport-fit=cover" />
```

```css
.app-header { padding-top: env(safe-area-inset-top); }
.bottom-bar { padding-bottom: env(safe-area-inset-bottom); }
```

Without `viewport-fit=cover`, `env()` is `0px`. Headers, tab bars, toasts, and sheets need the padding. Give `env()` a fallback when it sits inside `calc()`.

### Selection on controls

A long-press on a button should not select the label or open the copy callout. Set `user-select: none` and `-webkit-touch-callout: none` on controls. Leave body text selectable. Addresses, errors, and order numbers are content.

### Carousels and drags

`touch-action` names the axis the browser may still handle.

```css
.carousel { touch-action: pan-y; }
.drag-surface { touch-action: none; }
.vertical-sheet-handle { touch-action: pan-x; }
```

`none` only on a surface that truly owns every axis. Otherwise the user cannot scroll past it. A native scrolling carousel should use `scroll-snap-type: x mandatory` and `scroll-snap-align: start` instead of a custom spring.

### Status bar

One `theme-color` paints the wrong bar in the other scheme. The checker requires a light meta and a dark meta, and each tag's `media` has to name `prefers-color-scheme`. A `prefers-color-scheme` rule somewhere else in the file does not count.

```html
<meta name="theme-color" media="(prefers-color-scheme: light)" content="#ffffff" />
<meta name="theme-color" media="(prefers-color-scheme: dark)" content="#0a0a0a" />
<meta name="color-scheme" content="light dark" />
```

Match the color at the top of the page, not the brand color. If the theme is a class rather than the OS setting, update the tag from script. Installed PWAs also read `apple-mobile-web-app-status-bar-style` and the manifest `theme_color`.

### Hardware

None of the bugs above reproduce in device emulation.

- Serve on `0.0.0.0` and open the LAN address on the phone.
- iOS uses Safari's Develop menu. Android uses `chrome://inspect`.
- Use a phone that is a few years old. Open the keyboard. Turn it sideways once.
- If the target is an installed PWA, test standalone. Viewport, safe area, and status bar change.

The simulator is closer than emulation and still misses touch feel.

## Baseline

Ship this before the first component on a mobile-facing app.

```html
<meta name="viewport" content="width=device-width, initial-scale=1, viewport-fit=cover, interactive-widget=resizes-content" />
<meta name="theme-color" media="(prefers-color-scheme: light)" content="#ffffff" />
<meta name="theme-color" media="(prefers-color-scheme: dark)" content="#0a0a0a" />
```

```css
html {
  -webkit-tap-highlight-color: transparent;
  -webkit-text-size-adjust: 100%;
  overscroll-behavior: none;
}

input, textarea, select {
  font-size: 16px;
}

button, a, [role="button"] {
  touch-action: manipulation;
  user-select: none;
  -webkit-user-select: none;
}

@media (hover: hover) and (pointer: fine) {
  /* hover rules live in this block */
}
```

`interactive-widget=resizes-content` lets the Android keyboard shrink the layout viewport, so `100dvh` and bottom-pinned inputs move the way they do on iOS.

## Still judgment

| Do not ship | Do this instead |
| --- | --- |
| `100vh` on an app shell or a bottom-pinned control | `100dvh` |
| `100dvh` on a marketing hero | `100svh` |
| Feedback only on `click` | `:active` or `pointerdown` |
| `touchmove` plus `preventDefault()` to stop overscroll | `overscroll-behavior` |
| `touch-action: none` on something the user must scroll past | `pan-x` or `pan-y` |
| `env(safe-area-inset-*)` without `viewport-fit=cover` | Add the meta tag, or the inset is 0 |
| User-agent sniffing to detect touch | `(hover)` and `(pointer)` |
| Calling it fixed from emulation | A real phone |

## Output

Apply the fixes. Then a few lines. The symptom from the table. The declaration you changed. Which of those a phone still has to confirm.

## Tone

Most of these are one declaration. Say the declaration and the cause. When you cannot verify without a device, say that.
