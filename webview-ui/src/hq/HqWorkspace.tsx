import './hq.css';

import { type ReactNode, useCallback, useEffect, useRef, useState } from 'react';

import type { LiveAgentInfo } from '../agents/agentGroups.js';
import { AgentsPanel } from '../agents/AgentsPanel.js';
import { useLiveAgents } from '../agents/useLiveAgents.js';
import { ChatPanel } from '../chat/ChatPanel.js';
import { TerminalPane } from '../components/TerminalPane.js';
import type { Directory } from '../hooks/useExtensionMessages.js';
import type { OfficeState } from '../office/engine/officeState.js';
import type { ToolActivity } from '../office/types.js';
import { NEW_AGENT_EVENT, OPEN_AGENT_EVENT, SHOW_AGENTS_EVENT } from '../office3d/officeEvents.js';
import type { TerminalConnectionStatus } from '../terminal/terminalClient.js';
import { UiIcon } from './UiIcon.js';
import { useOnlyPopup } from './useOnlyPopup.js';
import { usePopoverDismiss } from './usePopoverDismiss.js';

type View = 'office' | 'split' | 'terminals';
type Dock = 'chat' | 'activity' | 'agents' | number;

interface Props {
  office: ReactNode;
  officeState: OfficeState;
  terminalIds: number[];
  agentIds: number[];
  selectedId: number | null;
  tools: Record<number, ToolActivity[]>;
  agentInfo: Record<number, LiveAgentInfo>;
  terminalAvailable: boolean;
  unavailableReason?: string | null;
  directories: Directory[];
  onLaunch: (directory: Directory) => void;
  onAddDirectory: () => void;
  onSelect: (id: number) => void;
  onCloseAgent: (id: number) => void;
  onSettings: () => void;
  onExport: () => void;
  onImport: (file: File) => void;
  readOnly: boolean;
  /** Round 11: the office editor is open: the office fills the window (no split). */
  editing?: boolean;
  onStatusChange: (id: number, status: TerminalConnectionStatus | null) => void;
}

function initialView(): View {
  const fromUrl = new URLSearchParams(window.location.search).get('view');
  if (fromUrl === 'office' || fromUrl === 'terminals') return fromUrl;
  try {
    const saved = localStorage.getItem('tara-hq.workspace.v1');
    return saved === 'office' || saved === 'terminals' ? saved : 'split';
  } catch {
    return 'split';
  }
}

export function HqWorkspace(props: Props) {
  const liveAgents = useLiveAgents(props.officeState);
  const importInput = useRef<HTMLInputElement>(null);
  const [view, setView] = useState<View>(initialView);
  const [dock, setDock] = useState<Dock>(() => (initialView() === 'terminals' ? -1 : 'chat'));
  const [grid, setGrid] = useState(false);
  const [launchOpen, setLaunchOpen] = useState(false);
  const [officeMenuOpen, setOfficeMenuOpen] = useState(false);
  const officeMenu = useRef<HTMLDivElement>(null);
  const officeMenuTrigger = useRef<HTMLButtonElement>(null);
  usePopoverDismiss(officeMenuOpen, officeMenu, () => setOfficeMenuOpen(false), officeMenuTrigger);
  useOnlyPopup(officeMenuOpen, () => setOfficeMenuOpen(false));
  useOnlyPopup(launchOpen, () => setLaunchOpen(false));
  const [width, setWidth] = useState(390);
  const [resizeStart, setResizeStart] = useState<{ x: number; width: number } | null>(null);
  const [notice, setNotice] = useState('');
  const { onStatusChange } = props;
  const [statuses, setStatuses] = useState<Record<number, TerminalConnectionStatus | null>>({});
  const reportStatus = useCallback(
    (id: number, status: TerminalConnectionStatus | null) => {
      onStatusChange(id, status);
      setStatuses((current) => (current[id] === status ? current : { ...current, [id]: status }));
    },
    [onStatusChange],
  );
  const nameOf = (id: number) => props.officeState.characters.get(id)?.agentName ?? `Agent ${id}`;
  const currentTerminal =
    typeof dock === 'number' && props.terminalIds.includes(dock)
      ? dock
      : props.terminalIds.includes(props.selectedId ?? -1)
        ? props.selectedId
        : props.terminalIds[0];

  // The office toolbar's Agents button opens the agent list beside the office.
  useEffect(() => {
    const show = () => {
      setDock('agents');
      setView((current) => (current === 'office' ? 'split' : current));
    };
    window.addEventListener(SHOW_AGENTS_EVENT, show);
    return () => window.removeEventListener(SHOW_AGENTS_EVENT, show);
  }, []);
  // The empty office's "Start your first agent" button opens the new-terminal menu.
  useEffect(() => {
    const open = () => setLaunchOpen(true);
    window.addEventListener(NEW_AGENT_EVENT, open);
    return () => window.removeEventListener(NEW_AGENT_EVENT, open);
  }, []);

  useEffect(() => {
    try {
      localStorage.setItem('tara-hq.workspace.v1', view);
    } catch {
      /* Session only. */
    }
  }, [view]);

  useEffect(() => {
    if (!resizeStart) return;
    function move(event: MouseEvent) {
      if (resizeStart)
        setWidth(
          Math.max(
            320,
            Math.min(window.innerWidth * 0.6, resizeStart.width + resizeStart.x - event.clientX),
          ),
        );
    }
    const stop = () => setResizeStart(null);
    window.addEventListener('mousemove', move);
    window.addEventListener('mouseup', stop);
    return () => {
      window.removeEventListener('mousemove', move);
      window.removeEventListener('mouseup', stop);
    };
  }, [resizeStart]);

  function openTerminal(id: number) {
    props.onSelect(id);
    setDock(id);
    if (view === 'office') setView('split');
  }

  // Clicking an agent in the 3D office opens its terminal (it may be waiting
  // on an approval there); an agent without one shows the agent list.
  const openAgent = useRef<(id: number) => void>(() => {});
  openAgent.current = (id: number) => {
    if (props.terminalIds.includes(id)) openTerminal(id);
    else if (id >= 0) {
      setDock('agents');
      if (view === 'office') setView('split');
    }
  };
  useEffect(() => {
    const open = (event: Event) => openAgent.current((event as CustomEvent<number>).detail);
    window.addEventListener(OPEN_AGENT_EVENT, open);
    return () => window.removeEventListener(OPEN_AGENT_EVENT, open);
  }, []);

  function openCompanion() {
    const url = new URL(window.location.href);
    url.searchParams.set('view', 'terminals');
    window.open(url.toString(), '_blank', 'noopener,noreferrer');
    setView('office');
  }

  return (
    <main
      className={`hq-workspace hq-view-${props.editing ? 'office' : view}${props.editing ? ' hq-editing' : ''}`}
      style={{ '--hq-dock-width': `${width}px` } as React.CSSProperties}
    >
      <input
        ref={importInput}
        type="file"
        accept=".json,application/json"
        hidden
        aria-label="Import office design"
        onChange={(event) => {
          const file = event.target.files?.[0];
          if (file) props.onImport(file);
          event.target.value = '';
        }}
      />
      <header className="hq-titlebar">
        <div className="hq-brand">
          <span className="hq-logo" aria-hidden="true">
            <UiIcon name="office" size={19} />
          </span>
          <strong>Tara HQ</strong>
        </div>
        {/* Tara HQ: one top bar. Terminal tabs, New agent and the layout switch
            sit between the name and the settings. */}
        <nav className="hq-browser-tabs" aria-label="Workspace tabs">
          {props.terminalIds.map((id) => (
            <button
              className={`hq-tab hq-agent-tab ${dock === id && view !== 'office' ? 'active' : ''}`}
              key={id}
              onClick={() => openTerminal(id)}
            >
              <span className="hq-status-dot" />
              {nameOf(id)}
            </button>
          ))}
          <button
            className="hq-tab-add"
            onClick={() => setLaunchOpen(!launchOpen)}
            aria-label="New agent"
            aria-expanded={launchOpen}
          >
            <UiIcon name="plus" size={15} />
            New agent
          </button>
          <div className="hq-layout-switch" role="group" aria-label="Workspace layout">
            {(['office', 'split', 'terminals'] as const).map((item) => (
              <button
                key={item}
                aria-pressed={view === item}
                title={
                  item === 'office'
                    ? 'Only the office'
                    : item === 'split'
                      ? 'Office and side panel'
                      : 'Only the side panel'
                }
                onClick={() => {
                  setView(item);
                  if (item === 'terminals') setDock(currentTerminal ?? -1);
                }}
              >
                {item === 'office' ? 'Office' : item === 'split' ? 'Split' : 'Panel'}
              </button>
            ))}
          </div>
        </nav>
        <div className="hq-titlebar-end">
          {props.readOnly && <span className="hq-private">View only</span>}
          <div ref={officeMenu} className="hq-office-menu-root">
            <button
              ref={officeMenuTrigger}
              aria-label="Office menu"
              aria-expanded={officeMenuOpen}
              aria-haspopup="dialog"
              onClick={() => setOfficeMenuOpen(!officeMenuOpen)}
            >
              <UiIcon name="dots" />
            </button>
            {officeMenuOpen && (
              <div className="hq-office-menu ui-popover" role="dialog" aria-label="Office actions">
                <button
                  onClick={() => {
                    props.onExport();
                    setNotice('Office exported. Share the file to share your design.');
                    setOfficeMenuOpen(false);
                  }}
                >
                  Export or share office design
                </button>
                {!props.readOnly && (
                  <button
                    onClick={() => {
                      importInput.current?.click();
                      setOfficeMenuOpen(false);
                    }}
                  >
                    Import office
                  </button>
                )}
                <button
                  onClick={() => {
                    openCompanion();
                    setOfficeMenuOpen(false);
                  }}
                >
                  Open terminals in a new tab <UiIcon name="expand" size={15} />
                </button>
              </div>
            )}
          </div>
          <button
            className="hq-settings-button"
            onClick={props.onSettings}
            aria-label="Open settings"
            title="Settings"
          >
            <UiIcon name="settings" size={18} />
          </button>
        </div>
      </header>
      {launchOpen && (
        <section className="hq-launch-menu" aria-label="New terminal">
          <div className="hq-menu-title">
            <strong>New agent terminal</strong>
            <button onClick={() => setLaunchOpen(false)} aria-label="Close new terminal menu">
              ×
            </button>
          </div>
          {props.terminalAvailable ? (
            <>
              <p>Choose the project this agent will work in.</p>
              {props.directories.map((directory) => (
                <button
                  className="hq-project"
                  key={directory.path}
                  onClick={() => {
                    props.onLaunch(directory);
                    setDock(-1);
                    setLaunchOpen(false);
                    setView('split');
                  }}
                >
                  <strong>{directory.name}</strong>
                  <small>{directory.path}</small>
                  <span>↗</span>
                </button>
              ))}
              <button
                className="hq-primary"
                onClick={() => {
                  props.onAddDirectory();
                  setLaunchOpen(false);
                }}
              >
                Add project folder
              </button>
            </>
          ) : (
            <p>
              {props.unavailableReason ||
                'Terminal launching is unavailable in this session. Open the private office link with terminal support enabled.'}
            </p>
          )}
        </section>
      )}
      <div className="hq-main">
        <section
          className="hq-office-stage"
          aria-label="3D office"
          hidden={view === 'terminals' && !props.editing}
        >
          {props.office}
        </section>
        <aside
          className="hq-dock"
          aria-label="Agent workspace"
          hidden={view === 'office' || props.editing}
        >
          {view === 'split' && (
            <div
              className="hq-resizer"
              role="separator"
              aria-label="Resize agent workspace"
              aria-orientation="vertical"
              tabIndex={0}
              onMouseDown={(event) => {
                event.preventDefault();
                setResizeStart({ x: event.clientX, width });
              }}
              onKeyDown={(event) => {
                if (event.key === 'ArrowLeft')
                  setWidth((value) => Math.min(value + 24, window.innerWidth * 0.6));
                if (event.key === 'ArrowRight') setWidth((value) => Math.max(320, value - 24));
              }}
            />
          )}
          <header className="hq-dock-header" hidden={typeof dock !== 'number'}>
            <div>
              <button
                onClick={() => {
                  setGrid(!grid);
                  if (dock === 'chat' || dock === 'activity' || dock === 'agents')
                    setDock(currentTerminal ?? -1);
                }}
                aria-pressed={grid}
                className="hq-terminal-control"
                disabled={props.terminalIds.length === 0}
                title="Show all terminal panes"
              >
                {grid ? 'Single pane' : 'Grid'}
              </button>
              <button onClick={() => setLaunchOpen(!launchOpen)} aria-label="New agent terminal">
                +
              </button>
            </div>
          </header>
          <nav
            className={`hq-dock-tabs ${typeof dock !== 'number' ? 'hq-tabs-roomy' : ''}`}
            aria-label="Agent workspace panels"
          >
            <button aria-pressed={dock === 'chat'} onClick={() => setDock('chat')}>
              Chat
            </button>
            <button
              aria-pressed={typeof dock === 'number'}
              onClick={() => setDock(currentTerminal ?? -1)}
            >
              Terminals {props.terminalIds.length > 0 && <span>{props.terminalIds.length}</span>}
            </button>
            <button aria-pressed={dock === 'agents'} onClick={() => setDock('agents')}>
              Agents {liveAgents.length > 0 && <span>{liveAgents.length}</span>}
            </button>
            <button aria-pressed={dock === 'activity'} onClick={() => setDock('activity')}>
              Activity
            </button>
          </nav>
          <div className="hq-dock-content">
            <div className="hq-chat-slot" hidden={dock !== 'chat'}>
              <ChatPanel />
            </div>
            <div className="hq-agents-slot" hidden={dock !== 'agents'}>
              <AgentsPanel
                agents={liveAgents}
                info={props.agentInfo}
                tools={props.tools}
                terminalIds={props.terminalIds}
                onSelect={props.onSelect}
                onOpenTerminal={openTerminal}
              />
            </div>
            <div
              className={`hq-terminals ${grid ? 'hq-terminal-grid' : ''}`}
              hidden={typeof dock !== 'number'}
            >
              {props.terminalIds.length === 0 ? (
                <div className="hq-empty">
                  <span className="hq-empty-symbol">›_</span>
                  <h2>Your agents work here.</h2>
                  <p>Keep an eye on the office while your agents work in their own terminals.</p>
                  <button className="hq-primary" onClick={() => setLaunchOpen(true)}>
                    + New terminal
                  </button>
                  {!props.terminalAvailable && (
                    <small>
                      {props.unavailableReason ||
                        'Terminal support is unavailable in this session.'}
                    </small>
                  )}
                </div>
              ) : (
                props.terminalIds.map((id) => (
                  <section
                    key={id}
                    className="hq-terminal-tile"
                    hidden={!grid && id !== currentTerminal}
                  >
                    <header>
                      <button onClick={() => openTerminal(id)}>
                        <span className="hq-status-dot" />
                        {nameOf(id)}
                      </button>
                      <button
                        onClick={() => props.onCloseAgent(id)}
                        aria-label={`Close ${nameOf(id)}`}
                      >
                        ×
                      </button>
                    </header>
                    <p className="hq-terminal-connection" role="status">
                      {statuses[id] === 'connected'
                        ? 'Connected'
                        : statuses[id] === 'reconnecting'
                          ? 'Connection interrupted. Reconnecting…'
                          : statuses[id] === 'closed'
                            ? 'Terminal closed'
                            : 'Connecting…'}
                    </p>
                    <div className="hq-terminal-surface">
                      <TerminalPane
                        agentId={id}
                        isActive={
                          typeof dock === 'number' &&
                          view !== 'office' &&
                          (grid || id === currentTerminal)
                        }
                        onStatusChange={reportStatus}
                        autoFocus={false}
                      />
                    </div>
                  </section>
                ))
              )}
            </div>
            <section
              className="hq-activity"
              hidden={dock !== 'activity'}
              aria-label="Live agent activity"
            >
              <h2>In the office</h2>
              <p>Live status from your connected agents.</p>
              {props.agentIds.length === 0 ? (
                <div className="hq-empty">
                  <p>No connected agents yet. Launch a terminal to get started.</p>
                </div>
              ) : (
                props.agentIds.map((id) => (
                  <article key={id}>
                    <div>
                      <span className="hq-status-dot" />
                      <strong>{nameOf(id)}</strong>
                    </div>
                    {props.tools[id]?.length ? (
                      props.tools[id].map((tool) => (
                        <p key={tool.toolId}>
                          {tool.permissionWait
                            ? 'Needs approval · '
                            : tool.done
                              ? 'Complete · '
                              : 'Working · '}
                          {tool.status}
                        </p>
                      ))
                    ) : (
                      <p>Connected · no tool activity</p>
                    )}
                  </article>
                ))
              )}
            </section>
          </div>
          <footer className="hq-dock-footer">
            <span>
              {props.agentIds.length === 0
                ? 'No agents connected'
                : `${props.agentIds.length} connected ${props.agentIds.length === 1 ? 'agent' : 'agents'}`}
            </span>
            <span>Live workspace</span>
          </footer>
        </aside>
      </div>
      <footer className="hq-statusbar">
        <span>
          <span className="hq-status-dot" />
          Tara HQ
        </span>
        <span>{notice}</span>
      </footer>
    </main>
  );
}
