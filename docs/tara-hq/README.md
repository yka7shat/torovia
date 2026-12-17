# Tara HQ baseline

Tara HQ builds on the original voxel office and furniture workshop, with a general model-ready chat workspace.

## Workspace

- Office, Split, and Terminals layouts, with browser-style workspace and agent tabs.
- A resizable dock with Chat, terminals, and live tool activity.
- A terminal grid and a companion browser tab for keeping the office and terminals separate.
- Existing authenticated terminal launch and connection handling; no simulated agent output.

## Chat

- ChatGPT and Claude provider selection, saved conversation history, saved drafts, and message copy/reuse controls.
- Enter adds a message to the local preview; Shift + Enter inserts a line break. Composition events do not trigger sending.
- Attachments store the actual file data locally, up to four files of 500 KB each per message. Nothing is uploaded to a provider.
- The interface distinguishes local messages from delivered messages. No model responses are fabricated; provider connections are deferred.
- Local conversations sync across workspace tabs. Storage errors are shown instead of silently claiming persistence.
- The example Tara manager, its automatic avatar, and its server routes were removed. Previous manager conversation files are not used by the new chat.
- The procedural music composer, audio engine, player, and music settings were deleted.

## Office design

- Click furniture for position, rotation, whole-piece color, dimensions, and individual part editing.
- Rooms & style opens the room studio: rename rooms, change their marker colors, select a room purpose, apply coordinated furniture colors, and add catalog furniture into available space.
- Room-purpose buttons rename an existing room; they do not add AI capabilities or generate a room.
- Existing content and podcast rooms include specialized furniture in the catalog.
- Changes use the existing layout save and undo infrastructure.
- Office files can be exported, imported, and shared. There is no hosted community gallery or multiplayer service in this baseline.
- Small screens retain the mobile office/terminal workflow; room navigation and the chat panel are collapsible.

## Local preview

Run `npm run build`, then `node dist/cli.js --host 127.0.0.1 --port 3102`.
Use the private URL printed by the CLI for editing and terminal access. Never commit that URL or its token.

## Verification

- Production build and focused lint checks passed.
- 425 webview tests passed, including local chat validation and persistence state.
- 1,057 server tests passed, including retired-manager restore filtering and explicit-port preview isolation.
- Browser checks exercised room rename persistence (then restored the original name), furniture search and detailed controls, a real terminal launch/close, and office/terminal layout switching. The replacement chat was checked for provider selection, multiline drafts, reload persistence, local sending, history, attachment persistence/removal, and phone rendering.

## Beyond this baseline

Cross-provider collaboration, AI-controlled furniture, real-time multiplayer, hosted design sharing, billing, and provider bundles require additional integration work. Exporting an office shares its design, not live terminal access, files, or credentials.
