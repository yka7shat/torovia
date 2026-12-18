# File map

Where things live in Tara HQ. Start here when you open the project.

## The repository

| Folder | What it is |
| --- | --- |
| `server/` | The local Tara HQ server: agent sessions, hooks, terminals and the API the app talks to. |
| `core/` | Shared message types between the server and the app (`asyncapi.yaml` describes them). |
| `adapters/vscode/` | The VS Code extension that hosts the same app. |
| `webview-ui/` | The app itself (React). Almost all visual work happens here. |
| `e2e/` | Browser tests (Playwright). |
| `scripts/` | Build, packaging and asset tools (office layouts, furniture sprites, test runners). |
| `eslint-rules/` | The project's own lint rules (for example: colours live in `constants.ts`). |
| `docs/` | Plans, critic reports and this map. |

## The app: `webview-ui/src/`

| Folder or file | What it is |
| --- | --- |
| `App.tsx` | Puts the app together: office, side panel, editor state, settings. |
| `constants.ts` | Every colour, size and timing number. Change a look here first. |
| `hq/` | The Tara HQ shell: header, Office / Split / Panel views, the side dock, app-wide theme (`appTheme.css`). |
| `chat/` | The Tara chat in the side panel. |
| `agents/` | The Agents tab of the side panel: list of agents and the office headcount setting. |
| `terminal/`, `components/` | Terminals, cards, modals and other shared pieces. |
| `office/` | The 2D office and the office model shared with 3D: layout types, furniture catalogue, character state machine (`engine/characters.ts`), sprites. |
| `office3d/` | The 3D office (details below). |
| `mobile/`, `touch/` | Phone layout and touch handling. |
| `transport/`, `runtime.ts` | How the app talks to the server. |

## The 3D office: `webview-ui/src/office3d/`

The top folder holds only the scene itself and its camera:

| File | What it is |
| --- | --- |
| `VoxelOffice.tsx` | The 3D office: canvas, toolbar, popups, effects. Start reading here. |
| `CameraRig.tsx`, `cameraFit.ts` | Camera movement, zoom and the fly-in. |
| `officeEvents.ts` | Window events other parts of the app send to the office. |

Everything else is sorted by what it is about:

| Folder | What is in it |
| --- | --- |
| `furniture/` | **Only furniture.** `furnitureModels.ts` (what each piece is built from), `furniturePlacement.ts` (where and which variant), `FurnitureVoxels.tsx` (drawing them), `FurnitureInspector.tsx` (the editor's colour/size/parts controls), `furnitureShadows.ts`, `kindFinish.ts` (materials), `Rugs.tsx`. |
| `agents/` | The people: `characterModel.ts` (the body), `AgentCharacters.tsx` (moving and animating them, headcount), `agentSettings.ts` (who shows in the office), `agentStatus.ts`, `AgentWorkCard.tsx`, `NeedsYouTray.tsx`, `demoAgents.ts`, off-screen arrows (`EdgeArrows.tsx`, `edgeStore.ts`). |
| `world/` | The building and its plot: `VoxelRoom.tsx` (floors, walls, lawn), `Grounds.tsx` (path, trees, benches), `Roof.tsx`, glass, windows, room blocks and labels, textures and materials, the gentle leaf sway (`ambientMotion.ts`). |
| `lighting/` | Time of day and light: `Sky.tsx` (sun, sky, outdoor dimming), `liveLight.ts` (shared light values), room and night lamps, `dayNight.ts`, `TimePanel.tsx`. |
| `styles/` | The four office looks (Minimal, Realistic, Clay, Blocky): `styleTheme.ts`, the picker and its snapshots, saved settings. |
| `editor/` | The office editor: `EditorPanel.tsx` (Item / Office / Rooms tabs), `worldSettings.ts` (ground and walls), `RoomStudio.tsx` (rooms), tile tools. |

## Saved settings (this device)

| Key | What |
| --- | --- |
| `torovia.officeStyle` | Office look. |
| `torovia.voxelTime` | Time of day. |
| `tarahq.agentOffice` | Who shows in the office (everyone / only busy / a few) and whether idle agents walk around. |
| `tarahq.world` | Ground type, wall finish and wall colour. |

Furniture, floors and rooms are part of the office layout, which the server saves.
