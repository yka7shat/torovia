# Tara HQ baseline

Tara HQ builds on the original voxel office, the furniture workshop, and Tara's existing manager connection.

## Workspace

- Office, Split, and Terminals layouts, with browser-style workspace and agent tabs.
- A resizable agent dock with Tara, terminals, and live tool activity.
- A terminal grid and a companion browser tab for keeping the office and terminals separate.
- Existing authenticated terminal launch and connection handling; no simulated agent output.

## Office design

- Click furniture for position, rotation, whole-piece color, dimensions, and individual part editing.
- Rooms & style opens the room studio: rename rooms, change their marker colors, select a room purpose, apply coordinated furniture colors, and add catalog furniture into available space.
- Room-purpose buttons rename an existing room; they do not add AI capabilities or generate a room.
- Existing content and podcast rooms include specialized furniture in the catalog.
- Changes use the existing layout save and undo infrastructure.
- Office files can be exported, imported, and shared. There is no hosted community gallery or multiplayer service in this baseline.
- Small screens retain the mobile office/terminal workflow; room navigation and Tara are collapsible.

## Local preview

Run `npm run build`, then `node dist/cli.js --host 127.0.0.1 --port 3102`.
Use the private URL printed by the CLI for editing and terminal access. Never commit that URL or its token.

## Verification

- Production build and focused lint checks passed.
- 447 webview tests passed.
- 1,063 server tests passed, including explicit-port preview isolation.
- Browser checks exercised room rename persistence (then restored the original name), furniture search and detailed controls, a real terminal launch/close, and office/terminal layout switching.

## Beyond this baseline

Cross-provider collaboration, AI-controlled furniture, real-time multiplayer, hosted design sharing, billing, and provider bundles require additional integration work. Exporting an office shares its design, not live terminal access, files, or credentials.
