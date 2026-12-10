<!-- BEGIN:nextjs-agent-rules -->

## This is NOT the Next.js you know

This version has breaking changes — APIs, conventions, and file structure may all differ from your training data. Read the relevant guide in `node_modules/next/dist/docs/` (resolved from this file's directory; in monorepos the `next` package may not be visible from the repo root) before writing any code. Heed deprecation notices.

This block is written and re-added by `next dev` — verify at `node_modules/next/dist/server/lib/generate-agent-files.js`. Removing it from a diff only re-creates the uncommitted change; committing it with your work keeps the tree clean.

<!-- END:nextjs-agent-rules -->

## Catalog lookup preference

For edition questions, start with title/author, stored ISBN, existing evidence/candidates and saved images. Use existing OCR and catalog lookups before asking the operator to re-enter metadata or provide another image. Apply this workflow to future listings without redeveloping the OCR engine. Distinguish catalog-image OCR from physical-copy OCR. Title-only matches and catalog artwork remain suggestions, not proof of a physical ISBN, binding, condition or printing. Never overwrite reviewed details or merge stock on a title match alone. Ask only for physical evidence still missing after these checks.

## Folio design documentation

Keep [the architecture knowledge base](docs/architecture.md) current in the same change as updates to the frontend architecture, data flows, authentication, integrations, or deployment. Record the reason and operational impact of significant design decisions. Track proposed work and unresolved issues in [BACKLOG.md](BACKLOG.md).
