import './agents.css';

import { useEffect, useState } from 'react';

import { UiIcon } from '../hq/UiIcon.js';
import type { OfficeState } from '../office/engine/officeState.js';
import type { ToolActivity } from '../office/types.js';
import {
  type AgentOfficeSettings,
  setAgentOfficeSettings,
  useAgentOfficeSettings,
} from '../office3d/agents/agentSettings.js';
import { NEW_AGENT_EVENT } from '../office3d/officeEvents.js';
import {
  AGENT_GROUPS_KEY,
  type AgentGroup,
  agentKey,
  agentStatus,
  type AgentWorkspace,
  emptyAgentWorkspace,
  type LiveAgentInfo,
  parseAgentWorkspace,
  removeAgentGroup,
} from './agentGroups.js';
import { type LiveAgent, useLiveAgents } from './useLiveAgents.js';

const providerNames: Record<string, string> = {
  claude: 'Claude',
  codex: 'Codex',
  chatgpt: 'ChatGPT',
  openai: 'OpenAI',
  grok: 'Grok',
};
const statusLabels = {
  working: 'Working',
  idle: 'Idle',
  approval: 'Needs approval',
  waiting: 'Waiting for you',
};
function loadGroups(): AgentWorkspace {
  try {
    return parseAgentWorkspace(localStorage.getItem(AGENT_GROUPS_KEY)) ?? emptyAgentWorkspace();
  } catch {
    return emptyAgentWorkspace();
  }
}

export function AgentsPanel({
  agents,
  info,
  tools,
  terminalIds,
  onSelect,
  onOpenTerminal,
}: {
  agents: LiveAgent[];
  info: Record<number, LiveAgentInfo>;
  tools: Record<number, ToolActivity[]>;
  terminalIds: number[];
  onSelect: (id: number) => void;
  onOpenTerminal: (id: number) => void;
}) {
  const [workspace, setWorkspace] = useState(loadGroups);
  const [manage, setManage] = useState(false);
  const [purposeOpen, setPurposeOpen] = useState(false);
  const [purpose, setPurpose] = useState(() => {
    try {
      return localStorage.getItem('torovia.office-purpose') ?? '';
    } catch {
      return '';
    }
  });
  const [name, setName] = useState('');
  const [filter, setFilter] = useState('all');
  const [search, setSearch] = useState('');
  const [notice, setNotice] = useState('');
  const [storageError, setStorageError] = useState('');
  const [temporary, setTemporary] = useState<Record<number, string>>({});
  const [removed, setRemoved] = useState<{
    group: AgentGroup;
    bindings: Record<string, string>;
  } | null>(null);
  useEffect(() => {
    try {
      localStorage.setItem(AGENT_GROUPS_KEY, JSON.stringify(workspace));
      setStorageError('');
    } catch {
      setStorageError('Group changes are only in memory because device storage is unavailable.');
    }
  }, [workspace]);
  useEffect(() => {
    const sync = (event: StorageEvent) => {
      if (event.key === AGENT_GROUPS_KEY) {
        const next = parseAgentWorkspace(event.newValue);
        if (next) setWorkspace(next);
      }
    };
    window.addEventListener('storage', sync);
    return () => window.removeEventListener('storage', sync);
  }, []);
  const rows = agents.map((agent) => {
    const details =
      info[agent.id] ??
      (agent.helper && agent.parentId !== null ? info[agent.parentId] : undefined);
    const liveTools = tools[agent.id]?.filter((tool) => !tool.done) ?? [];
    const status = agentStatus({
      ...agent,
      active: agent.active || liveTools.length > 0,
      permission: agent.permission || liveTools.some((tool) => tool.permissionWait),
    });
    const key = agentKey(info[agent.id]);
    const groupId = key ? workspace.assignments[key] : temporary[agent.id];
    const group = workspace.groups.find((item) => item.id === groupId);
    return { ...agent, details, status, key, group, activity: liveTools[0]?.status };
  });
  const working = rows.filter((agent) => agent.status === 'working').length;
  const idle = rows.filter((agent) => agent.status === 'idle').length;
  const needsYou = rows.length - working - idle;
  const visible = rows.filter(
    (agent) =>
      (filter === 'all' ||
        (filter === 'needs'
          ? agent.status === 'waiting' || agent.status === 'approval'
          : agent.status === filter)) &&
      `${agent.name} ${agent.details?.providerId ?? ''} ${agent.group?.name ?? ''}`
        .toLowerCase()
        .includes(search.toLowerCase()),
  );
  function updateGroup(group: AgentGroup) {
    setWorkspace((current) => ({
      ...current,
      groups: current.groups.map((item) => (item.id === group.id ? group : item)),
    }));
  }
  function createGroup() {
    const trimmed = name.trim();
    if (!trimmed) {
      setNotice('Give the group a name.');
      return;
    }
    if (workspace.groups.some((group) => group.name.toLowerCase() === trimmed.toLowerCase())) {
      setNotice('That group name is already in use.');
      return;
    }
    if (workspace.groups.length >= 24) {
      setNotice('You can save up to 24 groups.');
      return;
    }
    const group: AgentGroup = {
      id: crypto.randomUUID(),
      name: trimmed,
      provider: 'current',
      model: '',
      effort: 'balanced',
    };
    setWorkspace((current) => ({ ...current, groups: [...current.groups, group] }));
    setName('');
    setNotice('Group created on this device.');
  }
  return (
    <section className="agents-panel" aria-label="Agents overview">
      <header className="agents-heading">
        <div>
          <h2>Your office crew</h2>
          <p>Live sessions, all in one place.</p>
        </div>
        <button aria-expanded={manage} onClick={() => setManage(!manage)}>
          {manage ? 'Close groups' : 'Groups'}
        </button>
      </header>
      <OfficeHeadcount />
      {purposeOpen || purpose ? (
        <label className="agent-purpose">
          Office purpose
          <textarea
            autoFocus={purposeOpen && !purpose}
            value={purpose}
            maxLength={500}
            placeholder="What is this office working on?"
            onChange={(event) => {
              const value = event.target.value;
              setPurpose(value);
              try {
                localStorage.setItem('torovia.office-purpose', value);
              } catch {
                setStorageError(
                  'Office purpose is only in memory because device storage is unavailable.',
                );
              }
            }}
          />
          <small>Saved on this device.</small>
        </label>
      ) : (
        <button className="agent-purpose-add" onClick={() => setPurposeOpen(true)}>
          + Add an office purpose
        </button>
      )}
      {rows.length > 0 && (
        <div className="agents-summary" aria-label="Live agent counts">
          <span>
            <i className="agent-dot working" />
            {working} working
          </span>
          <span>
            <i className="agent-dot idle" />
            {idle} idle
          </span>
          <span>
            <i className="agent-dot waiting" />
            {needsYou} need you
          </span>
        </div>
      )}
      {/* Search only helps once there are a few agents. */}
      {rows.length >= 5 && (
        <div className="agents-toolbar">
          <input
            aria-label="Search agents"
            placeholder="Find an agent or group…"
            value={search}
            onChange={(event) => setSearch(event.target.value)}
          />
          <select
            aria-label="Filter agent status"
            value={filter}
            onChange={(event) => setFilter(event.target.value)}
          >
            <option value="all">All agents</option>
            <option value="working">Working</option>
            <option value="idle">Idle</option>
            <option value="needs">Needs you</option>
          </select>
        </div>
      )}
      {manage && (
        <section className="agent-groups" aria-label="Agent groups">
          <form
            onSubmit={(event) => {
              event.preventDefault();
              createGroup();
            }}
          >
            <label className="chat-sr-only" htmlFor="new-agent-group">
              Group name
            </label>
            <input
              id="new-agent-group"
              value={name}
              maxLength={40}
              placeholder="New group name"
              onChange={(event) => setName(event.target.value)}
            />
            <button type="submit">Create group</button>
          </form>
          <p className="group-preference-note">
            Groups and preferences save on this device. Provider, model, and effort changes are not
            applied to running agents yet.
          </p>
          {workspace.groups.map((group) => (
            <article className="agent-group-editor" key={group.id}>
              <header>
                <strong>{group.name}</strong>
                <button
                  aria-label={`Remove ${group.name} group`}
                  onClick={() => {
                    setRemoved({
                      group,
                      bindings: Object.fromEntries(
                        Object.entries(workspace.assignments).filter(([, id]) => id === group.id),
                      ),
                    });
                    setWorkspace((current) => removeAgentGroup(current, group.id));
                    setNotice('Group removed. You can undo this below.');
                  }}
                >
                  <UiIcon name="close" size={14} />
                </button>
              </header>
              <div className="group-preference-grid">
                <label>
                  Provider preference
                  <select
                    aria-label={`${group.name} provider preference`}
                    value={group.provider}
                    onChange={(event) =>
                      updateGroup({
                        ...group,
                        provider: event.target.value as AgentGroup['provider'],
                      })
                    }
                  >
                    <option value="current">Keep current</option>
                    <option value="claude">Claude</option>
                    <option value="chatgpt">ChatGPT</option>
                    <option value="grok">Grok</option>
                  </select>
                </label>
                <label>
                  Effort preference
                  <select
                    aria-label={`${group.name} effort preference`}
                    value={group.effort}
                    onChange={(event) =>
                      updateGroup({ ...group, effort: event.target.value as AgentGroup['effort'] })
                    }
                  >
                    <option value="fast">Fast</option>
                    <option value="balanced">Balanced</option>
                    <option value="thorough">Thorough</option>
                  </select>
                </label>
              </div>
              <label>
                Model preference
                <input
                  aria-label={`${group.name} model preference`}
                  placeholder="Provider default"
                  maxLength={100}
                  value={group.model}
                  onChange={(event) => updateGroup({ ...group, model: event.target.value })}
                />
              </label>
              <span className="group-local-label">Saved preference · not applied</span>
            </article>
          ))}
        </section>
      )}
      {(notice || storageError) && (
        <p className="agents-notice" role="status">
          {storageError || notice}
          {removed && (
            <button
              onClick={() => {
                setWorkspace((current) => ({
                  ...current,
                  groups: [...current.groups, removed.group],
                  assignments: { ...current.assignments, ...removed.bindings },
                }));
                setRemoved(null);
                setNotice('Group restored.');
              }}
            >
              Undo
            </button>
          )}
        </p>
      )}
      <div className="agents-list">
        {!rows.length ? (
          <div className="agents-empty">
            <UiIcon name="agents" size={28} />
            <h3>No agents yet</h3>
            <p>
              The people in the office are demos. Start an agent and it shows up here, with what it
              is doing and when it needs you.
            </p>
            <button
              className="agents-empty-start"
              onClick={() => window.dispatchEvent(new Event(NEW_AGENT_EVENT))}
            >
              Start an agent
            </button>
          </div>
        ) : !visible.length ? (
          <p className="agents-empty-filter">No agents match this view.</p>
        ) : (
          visible.map((agent) => (
            <article key={agent.id} className="agent-live-row">
              <header>
                <button onClick={() => onSelect(agent.id)}>
                  <span className={`agent-avatar ${agent.status}`} aria-hidden="true">
                    {agent.name.slice(0, 1)}
                  </span>
                  <span>
                    <strong>{agent.name}</strong>
                    <small>
                      {agent.details?.providerId
                        ? (providerNames[agent.details.providerId] ?? agent.details.providerId)
                        : 'Provider not reported'}
                      {agent.helper ? ' · helper' : ''}
                    </small>
                  </span>
                </button>
                <span className={`agent-live-status ${agent.status}`}>
                  <i className={`agent-dot ${agent.status}`} />
                  {statusLabels[agent.status]}
                </span>
              </header>
              <p className="agent-model">
                Model: {agent.details?.model || 'Not reported'}
                {agent.team && <span> · Team {agent.team}</span>}
              </p>
              {agent.activity && <p className="agent-live-task">{agent.activity}</p>}
              <footer>
                <select
                  aria-label={`${agent.name} group`}
                  value={agent.group?.id ?? ''}
                  onChange={(event) => {
                    const id = event.target.value;
                    if (agent.key)
                      setWorkspace((current) => ({
                        ...current,
                        assignments: { ...current.assignments, [agent.key!]: id },
                      }));
                    else setTemporary((current) => ({ ...current, [agent.id]: id }));
                  }}
                >
                  <option value="">No group</option>
                  {workspace.groups.map((group) => (
                    <option key={group.id} value={group.id}>
                      {group.name}
                    </option>
                  ))}
                </select>
                {terminalIds.includes(agent.id) && (
                  <button onClick={() => onOpenTerminal(agent.id)}>
                    Open terminal <UiIcon name="expand" size={13} />
                  </button>
                )}
              </footer>
              {agent.group && (
                <p className="agent-preference">
                  Group preference: {agent.group.model || 'provider default'} · {agent.group.effort}
                </p>
              )}
            </article>
          ))
        )}
      </div>
    </section>
  );
}

export function MobileAgents({
  officeState,
  info,
  tools,
  terminalIds,
  onSelect,
  onOpenTerminal,
}: {
  officeState: OfficeState;
  info: Record<number, LiveAgentInfo>;
  tools: Record<number, ToolActivity[]>;
  terminalIds: number[];
  onSelect: (id: number) => void;
  onOpenTerminal: (id: number) => void;
}) {
  const [open, setOpen] = useState(false);
  const agents = useLiveAgents(officeState);
  return open ? (
    <div className="agents-mobile-panel">
      <button
        className="agents-mobile-close"
        aria-label="Close agents"
        onClick={() => setOpen(false)}
      >
        <UiIcon name="close" />
      </button>
      <AgentsPanel
        agents={agents}
        info={info}
        tools={tools}
        terminalIds={terminalIds}
        onSelect={onSelect}
        onOpenTerminal={(id) => {
          setOpen(false);
          onOpenTerminal(id);
        }}
      />
    </div>
  ) : (
    <button className="agents-mobile-launcher" onClick={() => setOpen(true)}>
      <UiIcon name="agents" size={17} />
      Agents <span>{agents.length}</span>
    </button>
  );
}

/**
 * Tara HQ round 11: who shows in the 3D office and what idle agents do.
 * Lives here, next to the crew, not on the office itself.
 */
function OfficeHeadcount() {
  const settings = useAgentOfficeSettings();
  const options: Array<[AgentOfficeSettings['show'], string]> = [
    ['all', 'Everyone'],
    ['working', 'Only busy'],
    ['some', 'A few'],
  ];
  return (
    <section className="agents-office-settings" aria-label="In the office">
      <div className="agents-office-row">
        <span>In the office</span>
        <div className="agents-segment" role="radiogroup" aria-label="Who shows in the office">
          {options.map(([value, label]) => (
            <button
              key={value}
              role="radio"
              aria-checked={settings.show === value}
              className={settings.show === value ? 'is-on' : ''}
              onClick={() => setAgentOfficeSettings({ show: value })}
            >
              {label}
            </button>
          ))}
        </div>
      </div>
      {settings.show === 'some' && (
        <label className="agents-office-row">
          <span>Show up to</span>
          <input
            type="range"
            min={1}
            max={20}
            value={settings.limit}
            onChange={(event) => setAgentOfficeSettings({ limit: Number(event.target.value) })}
          />
          <strong>{settings.limit}</strong>
        </label>
      )}
      <label className="agents-office-row">
        <span>Idle agents walk around</span>
        <input
          type="checkbox"
          checked={settings.wander}
          onChange={(event) => setAgentOfficeSettings({ wander: event.target.checked })}
        />
      </label>
    </section>
  );
}
