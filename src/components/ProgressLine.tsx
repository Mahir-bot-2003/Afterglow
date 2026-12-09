type Props = {
  progress: number;
  duration: number;
  className?: string;
  showTime?: boolean;
  compact?: boolean;
};

import { formatMinutes } from '../utils/format';

export function ProgressLine({ progress, duration, className, showTime = false, compact = false }: Props) {
  const percent = duration > 0 ? Math.min(100, Math.max(0, (progress / duration) * 100)) : 0;
  return (
    <div className={`progress-line ${compact ? 'progress-line--compact' : ''} ${className ?? ''}`}>
      <div className="progress-line__track">
        <div className="progress-line__fill" style={{ width: `${percent}%` }} />
        <div className="progress-line__head" style={{ left: `${percent}%` }} />
      </div>
      {showTime ? (
        <div className="progress-line__times">
          <span>{formatMinutes(progress)}</span>
          <span>{formatMinutes(duration)}</span>
        </div>
      ) : null}
    </div>
  );
}
