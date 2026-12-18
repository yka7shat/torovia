type IconName =
  | 'agents'
  | 'plus'
  | 'close'
  | 'chevron'
  | 'history'
  | 'newChat'
  | 'arrow'
  | 'dots'
  | 'file'
  | 'skills'
  | 'check'
  | 'office'
  | 'terminal'
  | 'expand'
  | 'copy'
  | 'edit'
  | 'settings';
const paths: Record<IconName, string> = {
  agents:
    'M9 11a3 3 0 1 0 0-6 3 3 0 0 0 0 6m6-5a3 3 0 0 1 0 6M3 20v-2a5 5 0 0 1 10 0v2m3-6a5 5 0 0 1 5 4v2',
  plus: 'M12 5v14M5 12h14',
  close: 'm6 6 12 12M18 6 6 18',
  chevron: 'm7 10 5 5 5-5',
  history: 'M4 5h16v14H4zM9 5v14',
  newChat: 'M13 5H5v14h14v-8M10 14l1-4 7-7 3 3-7 7-4 1',
  arrow: 'M12 19V5m-6 6 6-6 6 6',
  dots: 'M5 12h.01M12 12h.01M19 12h.01',
  file: 'M8 3H5v18h14V8l-5-5H8m6 0v5h5M8 12h8M8 16h5',
  skills: 'm12 3 2.5 6.5L21 12l-6.5 2.5L12 21l-2.5-6.5L3 12l6.5-2.5L12 3',
  check: 'm5 12 4 4L19 6',
  office: 'M4 21V5h16v16M2 21h20M9 21v-5h6v5M8 9h1m6 0h1M8 12h1m6 0h1',
  terminal: 'm5 6 5 6-5 6m8 0h6',
  expand: 'M14 4h6v6m0-6-9 9M10 20H4v-6m0 6 9-9',
  copy: 'M9 9h11v11H9zM5 15H4V4h11v1',
  edit: 'M4 20h4L19 9l-4-4L4 16v4M13 7l4 4',
  settings:
    'M12 15a3 3 0 1 0 0-6 3 3 0 0 0 0 6M19.4 15a1.7 1.7 0 0 0 .3 1.8l.1.1a2 2 0 1 1-2.8 2.8l-.1-.1a1.7 1.7 0 0 0-1.8-.3 1.7 1.7 0 0 0-1 1.5V21a2 2 0 1 1-4 0v-.1a1.7 1.7 0 0 0-1.1-1.5 1.7 1.7 0 0 0-1.8.3l-.1.1a2 2 0 1 1-2.8-2.8l.1-.1a1.7 1.7 0 0 0 .3-1.8 1.7 1.7 0 0 0-1.5-1H3a2 2 0 1 1 0-4h.1a1.7 1.7 0 0 0 1.5-1.1 1.7 1.7 0 0 0-.3-1.8l-.1-.1a2 2 0 1 1 2.8-2.8l.1.1a1.7 1.7 0 0 0 1.8.3H9a1.7 1.7 0 0 0 1-1.5V3a2 2 0 1 1 4 0v.1a1.7 1.7 0 0 0 1 1.5 1.7 1.7 0 0 0 1.8-.3l.1-.1a2 2 0 1 1 2.8 2.8l-.1.1a1.7 1.7 0 0 0-.3 1.8V9a1.7 1.7 0 0 0 1.5 1H21a2 2 0 1 1 0 4h-.1a1.7 1.7 0 0 0-1.5 1',
};
export function UiIcon({ name, size = 18 }: { name: IconName; size?: number }) {
  return (
    <svg
      width={size}
      height={size}
      viewBox="0 0 24 24"
      fill="none"
      stroke="currentColor"
      strokeWidth="1.65"
      strokeLinecap="round"
      strokeLinejoin="round"
      aria-hidden="true"
    >
      <path d={paths[name]} />
    </svg>
  );
}
