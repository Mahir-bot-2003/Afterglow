import { Icon } from './Icon';
import { getBridge } from '../services/bridge';

type Props = {
  url: string | null;
  className?: string;
  compact?: boolean;
};

/** Required Spotify attribution. Opens the canonical track page when possible. */
export function SpotifyAttribution({ url, className, compact = false }: Props) {
  const onClick = () => {
    if (!url) return;
    void getBridge()?.app.openExternal(url);
  };

  return (
    <button
      type="button"
      className={`spotify-attribution ${compact ? 'spotify-attribution--compact' : ''} ${className ?? ''}`}
      onClick={onClick}
      disabled={!url}
      title={url ? 'Open in Spotify' : 'Playing on Spotify'}
    >
      <Icon name="spotify" size={compact ? 12 : 14} className="spotify-attribution__mark" />
      <span>{compact ? 'Spotify' : 'Playing on Spotify'}</span>
    </button>
  );
}
