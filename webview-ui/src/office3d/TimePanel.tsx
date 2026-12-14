import { useEffect, useState } from 'react';

import { Button } from '../components/ui/Button.js';
import { clockText, partOfDay } from './dayNight.js';
import { currentHour, setVoxelTime, useVoxelTime } from './timeSetting.js';

/** Quick picks: a name and the hour it jumps to. */
const PRESETS: ReadonlyArray<[string, number]> = [
  ['Dawn', 6.6],
  ['Noon', 12.5],
  ['Golden', 17.9],
  ['Night', 22],
];

/**
 * Torovia: the clock in the corner of the 3D office. Shows the office's time
 * and light ("18:42 · Golden hour"). "Live" follows this computer's clock;
 * the slider or a quick pick holds the office at another hour.
 */
export function TimePanel() {
  const time = useVoxelTime();
  // In live mode the clock text moves on by itself; tick every 20 seconds.
  const [, setTick] = useState(0);
  useEffect(() => {
    if (time.mode !== 'live') return;
    const id = window.setInterval(() => setTick((n) => n + 1), 20_000);
    return () => window.clearInterval(id);
  }, [time.mode]);

  const hour = currentHour(time);
  const live = time.mode === 'live';
  return (
    <div
      className="absolute top-44 right-8 flex flex-col gap-6 bg-bg/90 border-2 border-border shadow-pixel px-10 py-8 text-sm w-[230px]"
      data-testid="voxel-time-panel"
    >
      <div className="flex items-baseline justify-between gap-8">
        <span className="text-lg text-text-solid tabular-nums">{clockText(hour)}</span>
        <span className="text-text-muted truncate">{partOfDay(hour)}</span>
      </div>
      <input
        type="range"
        min={0}
        max={23.75}
        step={0.25}
        value={Math.min(23.75, hour)}
        aria-label="Time of day in the 3D office"
        className="w-full accent-accent cursor-pointer"
        onChange={(e) => setVoxelTime({ mode: 'fixed', hour: Number(e.target.value) })}
      />
      <div className="flex flex-wrap gap-4">
        <Button
          size="sm"
          variant={live ? 'active' : 'default'}
          title="Follow this computer's clock"
          onClick={() => setVoxelTime({ mode: 'live' })}
        >
          Live
        </Button>
        {PRESETS.map(([name, presetHour]) => (
          <Button
            key={name}
            size="sm"
            variant={!live && Math.abs(hour - presetHour) < 0.01 ? 'active' : 'default'}
            onClick={() => setVoxelTime({ mode: 'fixed', hour: presetHour })}
          >
            {name}
          </Button>
        ))}
      </div>
    </div>
  );
}
