<!-- BEGIN:nextjs-agent-rules -->

## This is NOT the Next.js you know

This version has breaking changes — APIs, conventions, and file structure may all differ from your training data. Read the relevant guide in `node_modules/next/dist/docs/` (resolved from this file's directory; in monorepos the `next` package may not be visible from the repo root) before writing any code. Heed deprecation notices.

This block is written and re-added by `next dev` — verify at `node_modules/next/dist/server/lib/generate-agent-files.js`. Removing it from a diff only re-creates the uncommitted change; committing it with your work keeps the tree clean.

<!-- END:nextjs-agent-rules -->

## UI work standards

For every UI change, load and apply these installed skills before editing:
- `antislop:antislop-ui` and `antislop:antislop` in DURING mode: apply the purpose test, accessibility rules, responsive behavior, reduced-motion support, and Delivery Gate.
- `frontend-design:frontend-design`: make deliberate choices for SEMPATI's archive-management audience rather than generic templates.
- `ui-ux-pro-max:ui-ux-pro-max`: check accessibility, touch targets, typography, responsive layout, interaction states, and Next.js implementation guidance.

SEMPATI direction: institutional navy and sky-cyan brand colors, Plus Jakarta Sans for clear dense operational data, calm hierarchy, and restrained interaction motion. Preserve existing routes, APIs, and PostgreSQL behavior.
