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

## Minimal interface pass

The company shell is branded Torovia; Tara HQ remains the office name. A shared neutral palette now covers navigation, chat, popovers, dialogs, terminals, activity, and office tool surfaces. The office retains its pixel font and the 3D scene is unchanged.

- Office navigation is collapsible. Lighting, furniture, and room customization remain at the scene edges.
- Import, export, sharing, and the companion terminal tab are grouped in the office menu.
- The composer plus opens Files and tools. Skills are visibly disabled and labeled Coming later.
- Model selection uses a compact menu with selected and connection states.
- Code fences in existing messages are inert, separately styled blocks with Copy code. No code execution or provider behavior was added.
- Menus support Escape, outside clicks, and keyboard focus return.
- Public ChatGPT interface references and three optional GitHub projects informed the design; no new dependency was installed.

## Torovia identity and live agents

The chat now says “Message Torovia…” with “Make your next move.” and a small room-inspired motif. Restrained moss and cedar accents tie it to the office while preserving the dark shell and office font.

- The Agents tab and office corner shortcut show actual working, idle, waiting, and approval states, provider identity, and terminal links. Helpers appear alongside main sessions.
- Provider/session identity is included in creation and reconnect snapshots. Unknown live model names remain explicitly unreported.
- Groups, memberships, and provider/model/effort preferences persist on this device. Membership follows stable provider/session identity rather than reusable numeric agent IDs.
- Preferences are labeled as saved but not applied. Provider controls and model connections remain future integration work.
- Search, status filters, group removal with Undo, and a mobile agent overlay are included.

Validation: production build, 434 webview tests, and 1,058 server tests passed. Browser checks covered a real terminal launch, live Claude identity and Working→Idle transition, group and membership persistence after reload, terminal navigation, test-terminal closure, and the mobile agent overlay. Prior composer/menu, attachment, settings, and office-font checks also passed. Existing chunk-size and editor dependency warnings remain.

## Direct world editing

The office opens in normal mode. Click **Edit mode** to show the tile grid and movement layers. The button changes to **Done editing**, with a visible Editing on status. Done editing returns to normal view and removes the grid and movement controls. Clicking a furniture piece also enters edit mode and selects it for dragging.

Furniture and items snap to tiles and use the existing collision and surface rules. Whole office moves include the tile, furniture, area, color, and carpet layers; the grid expands symmetrically up to 128 × 128 tiles. Undo is available through the existing layout actions. Groups and locally saved office purpose are in Agents; office purpose is not sent to providers.
