# Filament Theme Builder

## Overview

Redesign the entire Builder workspace around one comparison: the value being edited and its effect on a real Filament component. The [product context](PRODUCT.md) defines the audience. Start at [BuilderShell.vue](builder/src/components/BuilderShell.vue). This brief describes the target, not the current implementation.

The December 28 Builder critique identified competing toolbar actions, nested panels, ambiguous navigation, missing mobile labels and a tour that obscured the Demo. The subsequent visual review broadened the scope to the whole editor. First-edit guidance is secondary. A tour change alone cannot satisfy this brief.

For a localized repair, follow the [existing Builder styles](builder/DESIGN.md). For redesign work, the targets below take precedence over those baseline tokens.

## Colors

Use neutral white or graphite work surfaces, a slightly darker canvas and a single restrained editor accent for selection and focus. Reserve large areas of saturated color for the palette and Demo. Editing the theme's primary color must leave the toolbar, focus indicators and panel surfaces stable. Use text or shape alongside color to signal overrides and errors.

## Typography

Use the system sans stack. Start at 18/24 px semibold for panel headings, 14/20 px medium for labels and regular for values, 13/18 px for supporting text. Use tabular numerals for dimensions and monospace for hex codes. Keep essential labels visible when space gets tight.

## Layout

- **Desktop:** Group theme identity and history on the left, viewport and mode controls above the Demo, and Tools and Export on the right. Give Export the strongest action treatment. Place section navigation beside one editing column; give the remaining width to the Demo. Scroll long settings independently.
- **Tablet:** Collapse navigation before squeezing the editor. Keep the current section, active mode and preview destination visible.
- **Phone:** Use labeled Edit and Preview views. Preserve the active control, scroll position and selected preview target across switches. Keep Inspector, mode and Undo reachable.

Use a 4 px rhythm: 8 px between related controls, 16 px inside panels and 24 px between sections. Separate groups with spacing; reserve dividers for workspace boundaries.

## Components

- **Navigation:** Show one selected section. Distinguish the Builder's own navigation from the Demo's top navigation in labels and accessible names.
- **Palette:** Align semantic name, ramp, editable value and lock state. Expand details in place. Explain whether a change affects one component or the whole theme before applying it.
- **Actions:** Use one vector icon family, including locks. Give icon buttons accessible names, keyboard focus and visible hover, pressed and disabled states.
- **Guidance:** Keep the affected Demo component visible. Offer a legible Skip action, respect dismissal and retain the full tour under Tools. Confirm a change only after the Demo reflects it.

## Do's and Don'ts

Check the redesigned workspace at 1908×920, 1366×768, tablet width and 390×844:

1. Locate the active section and mode, edit a swatch, inspect its effect and undo without losing context. Check phone navigation for clipping and horizontal page overflow.
2. Reach controls and dismiss guidance by keyboard. Restore focus, respect reduced motion and verify 4.5:1 normal text contrast (including Skip) and 3:1 control and focus contrast.
3. Compare before and after in both modes. Keep Demo styling inside the preview and Builder styling out of exported CSS. Preserve inheritance, explicit overrides, locks, history, persistence and MCP authorization.
