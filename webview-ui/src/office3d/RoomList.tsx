import type { OfficeRoom } from './rooms.js';

/**
 * Torovia: the list of rooms down the left of the 3D office. Pick one to fly
 * the camera there; "Whole office" frames everything again.
 */
export function RoomList({
  rooms,
  current,
  onPick,
}: {
  rooms: OfficeRoom[];
  current: string | null;
  onPick: (label: string | null) => void;
}) {
  if (rooms.length === 0) return null;
  const item = (label: string | null, text: string, color?: string) => {
    const active = current === label;
    return (
      <button
        key={text}
        type="button"
        onClick={() => onPick(label)}
        className={`flex items-center gap-6 w-full text-left px-6 py-1 border-2 rounded-none cursor-pointer ${
          active
            ? 'bg-active-bg border-accent text-text-solid'
            : 'bg-transparent border-transparent text-text-muted hover:text-text hover:bg-btn-bg'
        }`}
      >
        <span
          className="inline-block w-8 h-8 shrink-0"
          style={{
            background: color ?? 'transparent',
            outline: color ? 'none' : '1px solid currentColor',
          }}
        />
        <span className="truncate">{text}</span>
      </button>
    );
  };
  return (
    <div
      className="absolute left-8 top-[104px] flex flex-col gap-1 bg-bg/90 border-2 border-border shadow-pixel p-4 text-sm w-[168px] max-h-[calc(100%-200px)] overflow-y-auto"
      data-testid="voxel-room-list"
    >
      {item(null, 'Whole office')}
      {rooms.map((room) => item(room.label, room.label, room.color))}
    </div>
  );
}
