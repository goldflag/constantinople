---
name: Hagia Sophia
description: A first-person walk through Constantinople’s Great Church around AD 1050.
colors:
  gold: "#f5d594"
  paper: "#fff6e4"
  muted: "#d5cabc"
  ink: "#17191b"
  veil: "rgba(25, 25, 23, 0.64)"
  outline: "#fbe5be66"
  hover: "#222324ea"
  pressed: "#141411"
  panel: "#1c2022fa"
  key: "#fcf5e615"
typography:
  display:
    fontFamily: "EB Garamond, Georgia, serif"
    fontSize: "clamp(34px, 2.68vw, 48px)"
    fontWeight: 500
    lineHeight: 1.07
    letterSpacing: "-0.024em"
  headline:
    fontFamily: "EB Garamond, Georgia, serif"
    fontSize: "32px"
    fontWeight: 500
    lineHeight: 1.1
    letterSpacing: "-0.015em"
  title:
    fontFamily: "EB Garamond, Georgia, serif"
    fontSize: "25px"
    fontWeight: 500
    lineHeight: 1.2
  location:
    fontFamily: "EB Garamond, Georgia, serif"
    fontSize: "22px"
    fontWeight: 500
    lineHeight: 1
  inscription:
    fontFamily: "Cinzel, serif"
    fontSize: "clamp(10px, 0.785vw, 14px)"
    fontWeight: 600
    lineHeight: 1.2
    letterSpacing: "0.15em"
  body:
    fontFamily: "Source Sans 3, sans-serif"
    fontSize: "16px"
    fontWeight: 400
    lineHeight: 1.46
  label:
    fontFamily: "Source Sans 3, sans-serif"
    fontSize: "16px"
    fontWeight: 500
    lineHeight: 1.4
  hint:
    fontFamily: "Source Sans 3, sans-serif"
    fontSize: "15px"
    fontWeight: 500
    lineHeight: 1.4
  key:
    fontFamily: "Source Sans 3, sans-serif"
    fontSize: "13px"
    fontWeight: 600
rounded:
  key: "5px"
  notice: "6px"
  panel: "18px"
  capsule: "40px"
  circle: "50%"
spacing:
  keys: "4px"
  tight: "6px"
  compact: "9px"
  actions: "11px"
  row: "13px"
  paragraph: "16px"
  mobile-edge: "18px"
  mobile-inset: "21px"
  panel-inset: "27px"
  margin: "clamp(23px, 2.9vw, 56px)"
components:
  identity:
    textColor: "{colors.paper}"
    typography: "{typography.display}"
  button-round:
    backgroundColor: "{colors.veil}"
    textColor: "{colors.paper}"
    rounded: "{rounded.circle}"
    size: "45px"
  button-round-hover:
    backgroundColor: "{colors.hover}"
  button-round-active:
    backgroundColor: "{colors.pressed}"
  button-close:
    backgroundColor: "transparent"
    textColor: "{colors.paper}"
    rounded: "{rounded.circle}"
    size: "36px"
  button-location:
    backgroundColor: "{colors.veil}"
    textColor: "{colors.paper}"
    typography: "{typography.location}"
    rounded: "{rounded.capsule}"
    height: "52px"
    padding: "0 17px 0 20px"
  button-location-hover:
    backgroundColor: "{colors.hover}"
  button-location-active:
    backgroundColor: "{colors.pressed}"
  movement-hints:
    backgroundColor: "{colors.veil}"
    textColor: "{colors.paper}"
    typography: "{typography.hint}"
    rounded: "{rounded.capsule}"
    height: "52px"
    padding: "0 5px"
  keycap:
    backgroundColor: "{colors.key}"
    textColor: "{colors.paper}"
    typography: "{typography.key}"
    rounded: "{rounded.key}"
    height: "24px"
    padding: "0 5px"
  compass:
    textColor: "{colors.gold}"
    size: "93px"
  guide:
    backgroundColor: "{colors.panel}"
    textColor: "{colors.paper}"
    rounded: "{rounded.panel}"
    width: "min(442px, calc(100vw - 36px))"
  button-place:
    textColor: "{colors.paper}"
    typography: "{typography.label}"
    width: "100%"
    padding: "8px 0"
  button-place-selected:
    textColor: "{colors.gold}"
  button-text:
    textColor: "{colors.gold}"
    typography: "{typography.label}"
    padding: "6px 0"
---

# Hagia Sophia Design System

## Overview

**Creative North Star “The Church Seal”**

The seal draws the church in fine gold lines within two circles. The compass repeats those circles, the plan traces the same building from above, and a small gold arrow marks the visitor’s position. Each drawing helps answer where the visitor is.

The view changes from red brick against blue sky to green marble under gold vaults. Ivory lettering and dark translucent controls stay legible across that range. Longer notes sit on a quiet, nearly opaque surface that opens on request.

**Key Characteristics**

- Fine gold outlines connect the seal, compass and plan.
- Serif place names stand apart from plain walking instructions.
- Small controls leave the center of the view open.

## Colors

### Primary

**Gold** marks the date, map icon, current location, links and keyboard focus. A paler outline catches the edge of each control. The seal and compass use their own fine variations of gold in the SVG artwork.

### Neutral

**Paper** carries titles, icons and action labels. **Muted** gives the notes a softer tone. **Ink** sits behind the canvas. **Veil** lets the scene show through the controls, while **Panel** gives the guide a steady reading surface. Hover and pressed fills deepen the charcoal. A faint ivory fill picks out individual keys.

**The Location Rule.** Pair gold with the word “Here” in the current row. Give the other destinations a directional arrow.

## Typography

**EB Garamond** gives the church name, dialog headings and current place a consistent voice. The largest two sizes use slightly tighter tracking. The gold place heading inside the guide sits one step below the ivory dialog title.

**Cinzel** sets the city and date in spaced capitals, divided by a small diamond. It also sets the compass points. **Source Sans 3** carries notes, navigation and instructions. Its three weights separate prose (400), controls (500) and key names (600).

**The Inscription Rule.** Reserve Cinzel for the historical inscription and cardinal directions. Keep instructions in sentence case.

## Layout

The canvas fills the dynamic viewport. The title and action group occupy opposite upper corners. The location button and compass share the lower edge with centered movement hints. Side margins scale with viewport width. Top and bottom margins respect safe areas, starting at 30px and 32px respectively.

- At 1030px and below, the location name, hints and compass shrink. On fine pointers between 811px and 895px, the hints shift 50px right to clear the location button.
- A coarse pointer or a width of 810px or less brings up the left thumb stick. The compass rises to the same level and “Drag to look” takes the lower right.
- At most 620px wide or 530px tall, side margins tighten to 18px. The church name drops to 27px, the dialog heading to 28px and the action circles to 37px.
- At 366px and below, the seal and movement hints disappear. The church name and location button stay visible.

## Elevation & Depth

Exposure and atmospheric haze change as the visitor walks indoors. The interface shades the top and bottom edges, leaving the central band clear from 20% to 74% of the viewport height. A soft shadow behind the title protects its contrast against bright windows.

**The Local Contrast Rule.** Darken the area behind a label or control first. Reserve a full backdrop for an open dialog.

The round controls, location button and movement hints blur the scene behind them (14px). The guide uses a fine gold border and a dim backdrop. Its header stays in place while the notes scroll.

## Shapes

Circles frame individual actions, the compass and the thumb stick. Longer controls use capsules. Keycaps have slightly rounded corners and a thin ivory border. The guide has wider corners and fine dividers between rows. The action icons use open strokes with round caps and joins.

## Components

### Seal and title

Keep the two rings and the church silhouette together. Align the seal with both lines of the name and date. The seal measures 62px across on desktop and 44px in the compact layout.

### Walking controls

Sound and fullscreen swap their SVG paths when toggled. Help opens a centered dialog. Hover deepens the fill and turns the border gold. Keyboard focus adds a gold outline (2px) with a clear gap (3px). Tooltips wait for a sustained hover.

The location button combines a folded map, the current place and an upward chevron. On desktop, outlined keycaps and a mouse drawing explain movement. When the mouse is captured, the hint changes to “Esc to release” and a small dot appears at the center. The compass needle follows the view.

### Location guide

The guide opens at the lower left. A gold place heading and short note precede a line plan showing position and heading. Numbered rows connect each destination to its keyboard shortcut. The reconstruction notes use a plain text button with a right arrow. The close button receives focus when a panel opens.

The panel enters with a small upward movement (11px over 230ms). Choosing a destination fades through charcoal (480ms). Reduced motion removes CSS transitions and animations and makes the jump immediate.

## Do's and Don'ts

### Do

- **Do** check the title against sunlit windows as well as shadowed walls.
- **Do** keep the plan marker and compass synchronized with the visitor’s view.
- **Do** keep the close button visible while long notes scroll.

### Don't

- **Don't** use color alone to identify the current place.
- **Don't** put historical notes over the walking path by default.
- **Don't** apply the gold display lettering to body copy or keyboard hints.
