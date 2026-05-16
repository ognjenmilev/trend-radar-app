---
name: Trend Radar
description: A dark-first, data-centric monitoring dashboard that surfaces high-velocity news clusters in real time. The aesthetic is utilitarian, typographic, and signal-dense — flat surfaces, hairline borders, monospace numerals, and a restrained four-color accent system.
version: 1.0.0
default_theme: dark

# ──────────────────────────────────────────────────────────────────────────
# COLORS
# ──────────────────────────────────────────────────────────────────────────
colors:
  # Dark theme (default)
  dark:
    background:
      base: "#0A0A0B"        # page background — near-black, subtly warm
      surface: "#131316"     # cards, inputs, base UI surface
      elevated: "#1C1C20"    # dropdowns, dialogs, badges, popovers
      hover: "rgba(255, 255, 255, 0.04)"   # interactive hover wash
    text:
      primary: "#FAFAFA"     # headlines, primary copy, active nav
      secondary: "#A1A1A6"   # body, inactive nav, supporting copy
      tertiary: "#6B6B70"    # metadata, timestamps, hint text
      disabled: "#4A4A4F"    # disabled controls
    border:
      subtle: "rgba(255, 255, 255, 0.06)"  # section dividers, internal rows
      default: "rgba(255, 255, 255, 0.10)" # cards, inputs, buttons at rest
      strong: "rgba(255, 255, 255, 0.18)"  # hover state on interactive surfaces
      focus: "rgba(250, 250, 250, 0.40)"   # keyboard focus border color
    accent:
      success: "#10B981"     # live sync dot, success toasts, "on" switch
      warning: "#F59E0B"     # sensitivity / caution states
      info: "#3B82F6"        # informational badges
      danger: "#EF4444"      # destructive buttons, error toasts

  # Light theme (opt-in via theme toggle)
  light:
    background:
      base: "#FFFFFF"
      surface: "#FAFAFA"
      elevated: "#FFFFFF"
      hover: "rgba(0, 0, 0, 0.03)"
    text:
      primary: "#0A0A0B"
      secondary: "#5A5A5F"
      tertiary: "#8B8B90"
      disabled: "#C0C0C5"
    border:
      subtle: "rgba(0, 0, 0, 0.06)"
      default: "rgba(0, 0, 0, 0.10)"
      strong: "rgba(0, 0, 0, 0.18)"
      focus: "rgba(10, 10, 11, 0.40)"
    accent:
      success: "#10B981"
      warning: "#F59E0B"
      info: "#3B82F6"
      danger: "#EF4444"

# ──────────────────────────────────────────────────────────────────────────
# TYPOGRAPHY
# ──────────────────────────────────────────────────────────────────────────
typography:
  fonts:
    sans:
      family: "Inter"
      fallback: "system-ui, sans-serif"
      features: '"ss01", "cv11"'   # alternate single-storey "a" + curved "l"
      smoothing: antialiased
    mono:
      family: "JetBrains Mono"
      fallback: '"SF Mono", Menlo, monospace'
      features: '"tnum" 1'         # tabular figures for aligned metrics
      tracking: "-0.01em"
      use_for: "numerals, timestamps, source counts, keyboard hints, code, URLs"
  base:
    size: "14px"
    line_height: 1.45
    weight: 400
    color: text.primary
  scale:
    display:               # the velocity hero number
      size: "44px"
      weight: 500
      line_height: 1.1
      tracking: "-0.02em"
      font: mono
    h1:                    # page title in the page-level header
      size: "22px"
      weight: 500
      line_height: 1.2
      tracking: "-0.01em"
    h2:                    # hero card headline
      size: "19px"
      weight: 500
      line_height: 1.25
      tracking: "-0.01em"
    metric_md:             # secondary card velocity numeral
      size: "22px"
      weight: 500
      line_height: 1.1
      font: mono
    metric_sm:             # row velocity numeral
      size: "15px"
      weight: 500
      font: mono
    body:
      size: "14px"
      weight: 400
      line_height: 1.45
    body_sm:               # standard card headlines, list rows
      size: "13px"
      weight: 400
      line_height: 1.4
    label:                 # form labels, button text (md/lg)
      size: "13px"
      weight: 500
    button_sm:
      size: "12px"
      weight: 500
    caption:               # metadata, timestamps, source counts
      size: "11px"
      weight: 400
      font: mono
    eyebrow:               # section labels (HOT, RISING, COOLING)
      size: "11px"
      weight: 500
      tracking: "0.12em"
      transform: uppercase
      color: text.tertiary
      font: mono
    keycap:                # ⌘K chip, J/K hint
      size: "10px"
      weight: 400
      font: mono
      color: text.tertiary

# ──────────────────────────────────────────────────────────────────────────
# SPACING
# ──────────────────────────────────────────────────────────────────────────
spacing:
  unit: "4px"
  scale:
    "0":   "0px"
    "0.5": "2px"
    "1":   "4px"
    "1.5": "6px"
    "2":   "8px"
    "2.5": "10px"
    "3":   "12px"
    "3.5": "14px"
    "4":   "16px"
    "5":   "20px"
    "6":   "24px"
    "7":   "28px"
    "8":   "32px"
    "10":  "40px"
    "12":  "48px"
    "16":  "64px"
  semantic:
    inline_gap_tight: "8px"        # icon-to-label, button group
    inline_gap: "12px"
    list_row_gap: "8px"
    card_gap: "16px"               # between cards in a grid
    section_gap: "40px"            # between HOT / RISING / COOLING
    page_padding_x: "32px"
    page_padding_top: "32px"
    page_padding_bottom: "64px"

# ──────────────────────────────────────────────────────────────────────────
# RADII
# ──────────────────────────────────────────────────────────────────────────
radii:
  none: "0px"
  sm: "4px"     # badges, keycap chips, small inline pills
  md: "6px"     # buttons, inputs, nav items, dropdown items
  lg: "8px"     # standard and compact cards, dropdowns
  xl: "12px"    # hero card, primary dialog content
  full: "999px" # status dots, fully-pill chips

# ──────────────────────────────────────────────────────────────────────────
# BORDERS
# ──────────────────────────────────────────────────────────────────────────
borders:
  signature_width: "0.5px"   # the project's hairline default — used everywhere
  widths:
    hairline: "0.5px"
    thin: "1px"
  styles:
    default: solid
    accordion_collapsed: dashed   # cooling section uses a dashed hairline
  tiers:
    subtle: border.subtle    # internal row dividers, footer rules
    default: border.default  # cards, inputs, buttons at rest
    strong: border.strong    # hover state on interactive surfaces
    focus: border.focus      # keyboard focus

# ──────────────────────────────────────────────────────────────────────────
# ELEVATION & SHADOWS
# ──────────────────────────────────────────────────────────────────────────
elevation:
  philosophy: "Depth is conveyed by layered background colors and border-opacity tiers, not by drop-shadows. Shadows are reserved for keyboard focus rings and dialog overlays."
  levels:
    "0":
      role: page background
      background: background.base
    "1":
      role: cards, inputs, sticky bars
      background: background.surface
      border: border.default
    "2":
      role: dropdowns, dialogs, badges, toasts
      background: background.elevated
      border: border.subtle

shadows:
  none: "none"
  focus_ring_dark: "0 0 0 3px rgba(250, 250, 250, 0.06)"
  focus_ring_light: "0 0 0 3px rgba(10, 10, 11, 0.06)"
  dialog_overlay:
    background: "rgba(0, 0, 0, 0.60)"
    backdrop_blur: "4px"

# ──────────────────────────────────────────────────────────────────────────
# MOTION
# ──────────────────────────────────────────────────────────────────────────
motion:
  duration:
    fast: "120ms"   # hover, button press, color swap
    base: "180ms"   # switch thumb, dropdown open, accordion chevron
    slow: "280ms"   # rare — deliberate transitions only
  easing:
    standard: "cubic-bezier(0.22, 1, 0.36, 1)"   # snappy ease-out, single curve for everything
  patterns:
    hover: "color transition at duration.fast"
    focus_ring: "instant on focus-visible; no fade"
    accordion: "chevron rotates 180° at duration.base; content reveals natively"
    skeleton: "pulse animation on hover-tinted blocks while loading"
    streaming: "rotating spinner glyph"
  principles:
    - "No decorative animation. Motion serves status (loading, streaming, sync) or affordance (hover, focus, expand)."
    - "Disabled controls do not animate."
    - "Theme switches are intentionally non-animated to avoid color flash."

# ──────────────────────────────────────────────────────────────────────────
# LAYOUT
# ──────────────────────────────────────────────────────────────────────────
layout:
  app_shell:
    type: "two-column: fixed sidebar + flex main"
    sidebar:
      width: "220px"
      padding: "20px 12px"
      position: "sticky, full viewport height"
      background: background.base
      border_right: "0.5px solid border.subtle"
    main:
      max_width: "1200px"
      padding: "32px 32px 64px"
  grids:
    hot_secondary: "2 columns desktop, 1 column mobile, 16px gap"
    rising_list: "single stacked card with 0.5px subtle dividers between rows"
  breakpoints:
    md: "768px"

# ──────────────────────────────────────────────────────────────────────────
# COMPONENTS
# ──────────────────────────────────────────────────────────────────────────
components:
  button:
    sm:    { height: "28px", padding_x: "10px", font_size: "12px" }
    md:    { height: "32px", padding_x: "12px", font_size: "13px" }
    lg:    { height: "36px", padding_x: "16px", font_size: "13px" }
    icon:  { height: "32px", width: "32px" }
    radius: radii.md
    border_width: borders.signature_width
    variants:
      primary:     "inverted: text-primary background, base text"
      secondary:   "transparent background, default border, hover wash"
      ghost:       "transparent, no border, hover wash + lift to primary text"
      destructive: "accent.danger background, white text"
    disabled_opacity: 0.40
  input:
    height: "32px"
    padding_x: "12px"
    font_size: "13px"
    radius: radii.md
    background: background.surface
    border: border.default
    focus_border: border.focus
    focus_shadow: shadows.focus_ring_dark
  badge:
    height: "20px"
    padding_x: "8px"
    font_size: "11px"
    radius: radii.sm
    font: mono
    background: background.elevated
    border: border.subtle
    color_variants: [neutral, success, warning, info, danger]
  card:
    hero:     { radius: "12px", padding: "28px" }
    standard: { radius: "8px",  padding: "20px" }
    compact:  { radius: "8px",  padding: "14px 18px" }
    background: background.surface
    border: border.default
    hover_border: border.strong
  switch:
    track: { width: "36px", height: "20px" }
    thumb_translate: "18px"
    on_color: accent.success
  dialog:
    radius: "12px"
    background: background.elevated
    overlay: shadows.dialog_overlay
    sizes:
      sm: "360px"
      md: "480px"
      lg: "640px"
  status_dot:
    size: "6px"
    radius: radii.full
    color: accent.success     # the "Live" sync indicator
  keycap_chip:
    height_inline: "20px"     # next to search input
    height_footer: "24px"     # in sidebar footer
    padding_x: "6px"
    font_size: "10px"
    font: mono
    border: border.subtle
    radius: radii.sm
    examples: ["⌘K", "J/K"]

# ──────────────────────────────────────────────────────────────────────────
# ICONS
# ──────────────────────────────────────────────────────────────────────────
icons:
  family: "Lucide"
  weight: "default outline (1.5px stroke)"
  sizes:
    xs: "14px"   # in buttons, chevrons, theme toggle
    sm: "16px"   # in nav items
    md: "18px"   # logo mark, header brand
    lg: "32px"   # empty state illustrations
  color: "inherits text color of context (primary / secondary / tertiary)"
  signature_marks:
    - "Radio tower glyph — the brand mark, used in the sidebar and the dashboard header"
    - "Bell for Alerts, speech-bubble for Chat, hash for Topics, RSS for Sources, sparkles for Content, gear for Settings"
---

# Trend Radar — Look & Feel

## At a glance

Trend Radar is a real-time monitoring dashboard for news velocity. The interface answers one question on every screen: **what is rising right now, and how fast?** The design backs that question with three commitments — *signal density*, *typographic clarity*, and *zero ornamentation*.

The product reads as a tool an analyst keeps open all day. It is dark by default, quiet in chrome, and unafraid of empty space when there is nothing to report. Decorative gradients, glassmorphism, illustrations, and animation flourishes are deliberately absent. Where other dashboards lean on color and shadow to create hierarchy, Trend Radar leans on **typography, layered neutrals, and 0.5-pixel hairlines**.

## Two themes, one identity

The default is **dark** — a near-black canvas (`#0A0A0B`) with three layered surfaces stepping up by a few percent of luminance. A **light** theme is available behind a single sidebar toggle and inverts the same logic: white base, slightly off-white surface, identical accent palette. System-preference detection is intentionally disabled; the user picks once and stays.

Both themes share the **same four accent colors** — emerald success, amber warning, blue info, red danger — and the same border, radius, motion, and typography systems. The brand identity is theme-independent.

## Color, used sparingly

Color is information, not decoration. The vast majority of the interface is rendered in three neutral text tiers (primary, secondary, tertiary) on three background tiers (base, surface, elevated). Accent color enters only when it carries meaning:

- **Emerald** — the "Live" sync dot in the sidebar; the on-state of switches; success toasts.
- **Amber** — sensitivity warnings on topic configuration.
- **Blue** — informational badges on grouped items.
- **Red** — destructive buttons (delete, clear) and error toasts; never used for emphasis or call-to-action.

A screen with no live activity may show no chromatic color at all, and that is correct.

## Depth without shadow

There are no drop-shadows on cards, buttons, or dropdowns. Depth is constructed from two stacked techniques:

1. **Layered backgrounds.** The page is the base tone, cards sit on the surface tone, and any component that floats over a card (dropdown, dialog, toast, badge) sits on the elevated tone. Each step is a few percent brighter (or darker, in light mode), giving a clear z-order without pixel cost.
2. **Border-opacity tiers.** Three tiers of white-on-black borders — subtle (6%), default (10%), strong (18%) — communicate state. A card at rest is default; on hover it rises to strong. Internal row dividers, footer rules, and dashed accordion frames use subtle. Focus uses a fourth, sharper tier (40%) plus a 3-pixel translucent halo.

The signature gesture is the **0.5-pixel hairline border**. Every card, input, button, and divider uses it. On a high-DPI display it reads as a perfectly crisp 1-physical-pixel line; the interface feels engraved rather than drawn.

## Typography is the hierarchy

Two type families do all the work:

- **Inter** for everything narrative — headlines, body copy, navigation, labels, button text. Two stylistic sets are enabled (`ss01`, `cv11`) which give the single-storey `a` and a curved `l`, lending the UI a slightly more humanist feel than default Inter.
- **JetBrains Mono** with **tabular numerals** for everything numeric or metadata-flavored — velocity readouts, source counts, timestamps, URLs, keyboard hints, section eyebrows.

The split is rigid and load-bearing. The moment the eye sees a monospace digit, it knows it is looking at *data* — measured, comparable, machine-emitted. The moment it sees Inter, it is reading *content*. There is no decorative use of the mono family.

The display number — a 44-pixel monospace velocity readout in the hero card — is the visual centerpiece of the dashboard. Everything else in the hero card is sized to defer to it.

Section eyebrows (HOT, RISING, COOLING) are rendered in 11-pixel uppercase mono with `0.12em` tracking and tertiary color. They are quiet on purpose; they are signposts, not banners.

## Layout & density

The app shell is a **220-pixel sticky sidebar** plus a **flex main column** capped at 1200 pixels. The sidebar is the only persistent navigation; it is the same on every page. There is no top-level horizontal nav, no tab bar, no breadcrumb.

Density is **compact but breathable**. Form controls are 32 pixels tall (28 small, 36 large). Cards have generous internal padding (28 pixels for hero, 20 for standard, 14 for compact) but tight gaps between siblings (16 pixels). Sections are separated by 40 pixels — enough to feel calm, not enough to require scrolling on a laptop.

The dashboard uses a deliberate **three-tier content rhythm**:

- **HOT** — a single full-width hero card holding the headline + 44-pixel velocity number, followed by a 2-column grid of standard cards. This is where the eye lands.
- **RISING** — a single standard card containing a stack of compact list rows separated by subtle hairlines. List form, not card form.
- **COOLING** — a dashed-border accordion, collapsed by default. The dashed treatment is the *only* place dashed borders appear in the system, and signals "lower-priority, archived-feeling" without using color.

## Component vocabulary

A small, deliberate set of primitives covers the entire surface area:

- **Buttons** in four variants. *Primary* is high-contrast inverted (light on dark in dark mode). *Secondary* is the default — transparent fill, hairline border, hover wash. *Ghost* drops the border entirely and is reserved for toolbar-style actions. *Destructive* is red-filled, used only for delete/clear flows.
- **Cards** in three sizes (hero, standard, compact). Always surface-colored, always hairline-bordered, always non-shadowed. Interactive cards lift their border to *strong* on hover with a 120 ms color transition.
- **Inputs** are 32 pixels tall with a single hairline border that brightens to *focus* on click. The search input adds a 13-pixel magnifying glass on the left and a `⌘K` keycap chip on the right.
- **Badges** are 20-pixel mono pills with elevated background and 4-pixel radius. They carry counts, status words, and category tags.
- **Switches** use the success green for the "on" state — the same green as the live sync dot, reinforcing "this is active."
- **Dialogs** sit at 12-pixel radius on an elevated background, behind a 60% black overlay with a 4-pixel backdrop blur. Three sizes (360 / 480 / 640) cover the design.

## Motion

Three durations, one easing curve. **120 ms** for hover and color swaps. **180 ms** for switch thumbs, accordion chevrons, and dropdowns. **280 ms** is reserved for the rare deliberate transition. The easing is a single snappy ease-out (`cubic-bezier(0.22, 1, 0.36, 1)`) used everywhere; there are no spring physics, no bounce, no stagger.

Motion communicates *state*, never personality. Loading uses pulsing skeleton bars in the hover background tint. Streaming chat messages and async buttons use a rotating spinner. Theme switching is deliberately *not* animated to avoid a color-flash.

## Iconography

A single icon library — **Lucide** — at three sizes (14 / 16 / 18 px) in the running UI and 32 px in empty states. Icons inherit the text color of their context; they are never given an accent color. The brand mark is a small radio-tower glyph (a base with broadcast waves), reflecting the trend-detection metaphor of the product name.

## Voice & feel

- **Real-time and confident.** A small "Live · synced 12s ago" pill with a green dot sits in the sidebar at all times.
- **Keyboard-forward.** A `⌘K` chip is visible in the sidebar footer and beside the search input on every page. The dashboard footer reminds the user to "Press J/K to navigate." Power-users are first-class.
- **Quiet in empty states.** When there is nothing to show, the screen says so in 13-pixel secondary text — no illustrations, no rallying CTAs.
- **Honest in failure states.** Errors surface as toasts in red. Inline errors in dialogs use red text or a red border on the offending field. No mascots, no apology copy.

## Guardrails

**Do**

- Use the four accent colors only when they carry semantic meaning.
- Use mono for numerals and metadata; use Inter for everything else.
- Build depth by stacking neutral surfaces and tiered borders.
- Keep hairlines at 0.5 pixels — it is part of the brand.
- Treat motion as state communication; pick from the three duration tokens.

**Don't**

- Add box-shadows to cards, buttons, or dropdowns.
- Introduce gradients, glass blurs (outside dialog overlays), or background images.
- Use accent color for emphasis or decoration.
- Mix the type families within a single string of text.
- Animate decoratively or for delight — every transition should map to a state change.

## Refinements (2026-04-29 — `app-redesign` branch)

The Stitch redesign mockups push the language toward a sharper, more uncompromising version of the same identity. The substantive deltas:

- **Cards, buttons, inputs, selects, dropdowns, radio groups, and the chat message bubble are now 0px radius.** The `radii.md` / `radii.lg` tokens stay defined but are not applied to these primitives — depth comes from layered surfaces and 0.5-pixel hairlines, not corner softening.
- **Badges are now fully pill-shaped** (`radii.full`) rather than 4-pixel. Pills are the only deliberate exception to the sharp rule, and they should feel like "live status" against the rectangular grid of containers.
- **Switches retain full-pill** track and thumb (unchanged).
- **Dialog containers retain 12px radius** — they are floating elements over an overlay, and the soft container reads as a distinct "modal" surface above the main grid.
- **Sidebar active state** is communicated by a 2-pixel left border in primary color plus a one-step background shift to `background.elevated`. The earlier hover-tint-only treatment was too quiet.
- **KPI strip pattern**: every primary screen (Alerts, Topics, Sources) opens with a 4-tile strip showing real metrics computed from already-fetched data — `<KpiStrip items={...} />` in `src/components/ui/kpi-strip.tsx`. Each tile is a 0.5-pixel bordered rectangle with a label-caps eyebrow and a `font-data-lg`-sized numeral. Tiles can opt into a 1-pixel right-edge accent strip in any of the four semantic colors (used today on the Hot tile in danger). No mocked numbers — when there is nothing to count for a given screen, the strip is omitted (Content, Settings) rather than padded.
- **Section dividers** for in-page sections use a label-caps eyebrow followed by a 0.5-pixel hairline stretching to the right edge, mirroring the "SEVERITY: …" gesture from the mockups.
- **Type-scale utility classes** (`font-display`, `font-heading`, `font-body`, `font-data-lg`, `font-data-sm`, `font-label-caps`) are now defined in `globals.css` for direct use on data-dense surfaces; existing per-element inline styles are left alone where they already specify the right values.
- **Iconography is unchanged.** The mockups use Material Symbols Outlined; we kept Lucide because the outline-1.5px-stroke aesthetic reads similarly and the swap cost was not worth the visual delta.
