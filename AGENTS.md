<!-- BEGIN:nextjs-agent-rules -->

## This is NOT the Next.js you know

This version has breaking changes — APIs, conventions, and file structure may all differ from your training data. Read the relevant guide in `node_modules/next/dist/docs/` (resolved from this file's directory; in monorepos the `next` package may not be visible from the repo root) before writing any code. Heed deprecation notices.

This block is written and re-added by `next dev` — verify at `node_modules/next/dist/server/lib/generate-agent-files.js`. Removing it from a diff only re-creates the uncommitted change; committing it with your work keeps the tree clean.

<!-- END:nextjs-agent-rules -->

## Member release announcements
For every member-visible feature or fix, update `lib/member-release.ts` with a new unique id and brief French notes describing only the changes since the previous member release. Keep the notes short (at most four bullets). Never include admin-only changes. Admin-only deployments must keep the member release id unchanged. Keep any tutorial link relevant to that release. Verify acknowledgement hides the dialog across reloads and a new release id shows it again.

## No beta program
On 2026-12-14 the owner removed the beta program: every feature is public for all members, and there is no beta opt-in checkbox anymore. Ship new member features directly to everyone unless the owner asks otherwise. Keep all existing role, ownership and admin checks. lib/feature-release.ts keeps its keys for compatibility but featureAvailable always returns true.

## Discord member announcements
The owner-only Discord generator reads the version id and French notes from lib/member-release.ts across production commits. Keep the simple data-only double-quoted string format. Never put admin-only, infrastructure or private changes in those notes. Set discordAudience: "public" only when every note is visible to all members in production; use "beta" or "private" otherwise. Unclassified releases are excluded from Discord. Every real Discord update mentions only the opt-in Mises à jour role; community announcements mention only the opt-in Annonces role. Never use @everyone or @here. Do not enable automatic Discord publishing or use the real webhook for tests without explicit user authorization. scripts/test-discord-changelog.ts only uses a local fake Discord server.

## Discord announcement presentation
Use the existing purple Mentora embed, logo thumbnail and changelog banner for release announcements. Resolve the guild’s animated `fleche_droite` emoji and use its `<a:fleche_droite:ID>` markup instead of bullet dots for every change item. Apply this to both the Git changelog and current-release publishers. Edit an existing announcement when correcting it; never send a replacement message or ping members again for a formatting correction. Keep the single opt-in notification role mention.
