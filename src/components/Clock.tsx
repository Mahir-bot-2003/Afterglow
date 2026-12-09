import { formatClock } from '../shared/scene';
import { formatDate } from '../utils/format';

type Props = {
  now: number;
  use24h: boolean;
  showDate?: boolean;
  variant?: 'hero' | 'compact' | 'ambient' | 'stage';
  className?: string;
};

export function Clock({ now, use24h, showDate = false, variant = 'stage', className }: Props) {
  const date = new Date(now);
  const { time, seconds, meridiem } = formatClock(date, use24h);

  return (
    <div className={`clock clock--${variant} ${className ?? ''}`}>
      <div className="clock__time">
        <span className="clock__hours">{time}</span>
        <span className="clock__seconds">{seconds}</span>
        {meridiem ? <span className="clock__meridiem">{meridiem}</span> : null}
      </div>
      {showDate ? <div className="clock__date">{formatDate(date)}</div> : null}
    </div>
  );
}
