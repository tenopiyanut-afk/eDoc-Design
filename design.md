# e-Doc Design Reference

This file is the required design reference for the mockup. Use the [e-Doc Figma Design System](https://www.figma.com/design/fBk6OSw8mzw9Fb62sxFWbh/e-Doc?node-id=1075-30730) and its **Screen List**, **Screen Variants**, and **Design System** pages before changing a UI. A read-only working copy of `e-Doc.figcraft` was opened through FigCraft MCP; the source file was not changed.

## Verified foundations

| Token | Value |
|---|---|
| Font family | Inter |
| Text weights | Regular 400, Medium 500, Semibold 600, Bold 700 |
| Spacing | 4, 8, 10, 12, 16, 20, 50 px |
| Control padding | 20 px horizontal, 10 px vertical |
| Radius | 6, 8, 10, 14, 32, 999 px |
| Border width | 1 px default, 1.5 px strong, 2 px focus, 3 px heavy |

Figma text styles include: Header/Title (36 px bold); Header/Subtitle (18 px medium); Header/Section (16 px semibold); Header/Table (12 px semibold); Body/Large and Body/Medium (14 px, 20 px line height); Body/Label (14 px semibold, 16 px line height); Body/MediumPlaceholder (16 px, 16 px line height); Body/Helper text and Body/Status (12 px); Action/Button (16 px medium, 24 px line height, 0.5 px tracking). Use the named role that fits the content.

## Semantic colors

| Role | Figma value |
|---|---|
| Canvas and surface | `#FFFFFF` |
| Subtle surface | `#EDF0F8` |
| Hover surface | `#F5F7FB` |
| Primary text | `#1B2128` |
| Secondary text | `#7C7C7C` |
| Muted text and icon | `#9DA9BA` |
| Disabled text | `#BBBBBB` |
| Primary action and brand | `#4096FF` |
| Primary action hover | `#4A9CFF` |
| Strong brand | `#163676` |
| Subtle brand surface | `#E0F1FF` |
| Success surface / text | `#E2FBE8` / `#4CA154` |
| Warning surface / text | `#FFF1B8` / `#FAAD14` |
| Error surface / text | `#FAB8B8` / `#FF4D4F` |
| Default border | `#C8D8F5` |
| Subtle border | `#EDF0F8` |

Use the matching semantic role, not a nearby color. The Figma Design System has 139 variables, 75 canonical paint styles, 16 text styles and 2 effect styles. `styles.css` defines semantic `--e-doc-*` tokens for color, spacing, radius, border and typography; use those tokens for new styles. Legacy aliases remain for existing Live screens.

Typography tokens map to the verified Figma text styles: `--e-doc-font-size-title` (36 px), `--e-doc-font-size-subtitle` (18 px), `--e-doc-font-size-section` (16 px), `--e-doc-font-size-table` (12 px), `--e-doc-font-size-body` (14 px), `--e-doc-font-size-placeholder` (16 px), `--e-doc-font-size-helper` (12 px), and `--e-doc-font-size-action` (16 px). Use the matching weight, line-height and action tracking tokens with each role.

## Components, navigation, and assets

- Use the matching Figma component and its named variants. Do not invent states or redraw a component that already exists.
- `figma-components.js` maps the 52 scoped Component cards to their FigCraft source layer, export and exact named variants; images are stored under `figma-wireframes/components/`. The Component tab shows the Figma reference and named variants without HTML examples.
- App screens use the Figma navigation rail and expandable drawer; preserve selected state, nested destinations, breadcrumbs and Escape-to-close behavior.
- Show the app sidebar in Live; hide it in Component and Design while keeping the Component/Design/Live tab bar available.
- Use SVG icons with accessible names on icon-only controls. Pair status colors with readable labels or an accessible icon.
- Table content scrolls inside its own region. Keep visible keyboard focus and a usable label for every input.
- Figma defines spacing, radius and border tokens above. Its individual components define their own layout and elevation; copy those values from the component when needed.

## Screen and viewport references

| Reference | Responsibility |
|---|---|
| PRD | Business requirements |
| Program Specification | Screen behavior |
| Site Components | Fields, controls and actions |
| Figma Design System | Visual standards |
| Figma Screen List | Existing design references |
| HTML Design tab | Maintained project wireframes |
| HTML Live tab | Functional implementation |

- Label a screen preview `Figma Reference`, `HTML Draft`, or `Approved HTML`. Keep original Figma exports available for comparison. The current HTML design set is approved for this publication. Future redesigns stay labeled HTML Draft until explicitly approved.
- If the active Site Components modal has no matching Figma variant, show it as a clearly labeled Approved HTML modal over the unchanged parent screen reference. Use only its documented purpose and actions; keep the original export available.
- For active screens without a matching local frame, create a clearly labeled Approved HTML wireframe from the closest named Figma patterns below. Use the PRD and Program Specification for content and behavior; do not infer additional requirements from visual patterns.

| Active screen without a matching local frame | Figma pattern reference |
|---|---|
| SCR-000 Access Denied / Error | Login and Alert |
| SCR-004 Password Recovery Request | Login |
| SCR-991.5 Setup Complete | Setup Wizard |
| SCR-992 Password Recovery | Credential Setup |
| SCR-900 Settings | Administration screens |
| SCR-100 Document Workspace | Document Core and Task Center |
| SCR-102 Document Registry | Project Catalog and Document Table |
| SCR-999 Notification Center | Task Center and List components |

- Screen List includes Desktop and MacBook maps. The map frames are 1920 × 1080; MacBook screen components are commonly 1280 × 900 (some are 901.23 px high). Use the selected frame's actual dimensions and label; do not treat a MacBook component as a desktop design just because an instance is placed in the Desktop map.
- Screen Variants contains named states for SCR-001, SCR-002, SCR-003, SCR-011, SCR-021, SCR-901, SCR-902, SCR-990, SCR-991.1–991.4. The Design tab keeps exported Figma frames in `figma-wireframes/` and uses approved HTML wireframes for the screens listed above that have no matching local frame.
- The Design tab keeps screen, source, state, nested modal and role context in the URL. Approved HTML previews use role context to preview only source-backed action visibility; the synthetic `No access (preview)` option is a permission scenario, not a product role. Authentication, recovery and setup-completion drafts remain role-neutral because session, reset-token and setup state determine access. Original Figma exports remain unchanged when role context changes.
- The Design tab is the approved HTML wireframe reference; Live is the local interactive demonstration. Retired or unreconciled screens must be labeled and must not become active navigation destinations.
- The current screen library labels SCR-003, SCR-101, SCR-223, SCR-933, SCR-994 and SCR-998 as retired and keeps them out of active navigation.
- SCR-931 and SCR-932 use a simplified HTML preview based on the PRD and these design tokens because their exported Figma drafts show advanced LOV controls outside the approved scope. Keep those exports available only as collapsed, clearly labeled references; do not treat the draft controls as requirements.
- SCR-203 uses a simplified HTML preview based on the PRD and these design tokens because the available Figma exports are hold drafts. Keep those exports collapsed as references; do not treat draft-only controls as requirements.
- Figma has no breakpoint definitions. Use only the provided Desktop and MacBook frames; for other widths, keep content fluid, stack forms, and scroll wide tables within their panel.

## Existing code

- `styles.css` holds shared tokens and the existing Live mockup styles.
- `workflow.css` and `approver-flow.css` hold domain-specific styles.
- `site-tabs.js` owns Component, Design and Live views; `site-tabs.css` styles their shared shell.
- Preserve existing Live behavior and demo data while updating the Design preview.

## Verification

For each changed screen with a frame, compare the content hierarchy, controls, state and viewport against its Figma source. For HTML wireframes without matching Figma frames, compare reusable visual patterns with the named Figma sources and verify behavior against the PRD and Program Specification. Check keyboard operation, accessible names and overflow.


## Approved publication scope

The reviewed Design tab is approved as the current discussion baseline and may be redesigned later. Live uses HTML, CSS, JavaScript and browser LocalStorage only. Login, activation, recovery and first-time setup are excluded from Live because the real prototype already provides them. Open Live at SCR-021 Task Center. Demo data is synthetic and stored separately from existing document templates, workflow drafts and approver flows.
