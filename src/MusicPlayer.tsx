import { useEffect, useState } from 'react';
import parish from './data/parish.json';

// Orthodox chant, played only when someone asks Leaf for music ("play some music"). Nothing loads until
// then: the YouTube player appears in a small box in the corner, with the parish's chosen recordings
// (parish.json "music": a YouTube playlist, or a channel's uploads). "Stop the music" or Stop closes it.

/** A YouTube playlist id from a playlist link, a channel link (its uploads) or an id typed as is. */
export function playlistFrom(text: string): string {
  const t = (text || '').trim();
  const list = t.match(/[?&]list=([\w-]+)/);
  if (list) return list[1];
  const channel = t.match(/(?:channel\/)?(UC[\w-]{22})\b/);
  if (channel) return `UU${channel[1].slice(2)}`; // a channel's uploads playlist
  return /^[\w-]{10,}$/.test(t) ? t : '';
}

export default function MusicPlayer() {
  const [on, setOn] = useState(false);
  useEffect(() => {
    const play = () => setOn(true);
    const stop = () => setOn(false);
    window.addEventListener('play-music', play);
    window.addEventListener('stop-music', stop);
    return () => { window.removeEventListener('play-music', play); window.removeEventListener('stop-music', stop); };
  }, []);
  const music = parish.music;
  const list = playlistFrom(music?.youtubeList || '');
  if (!on || !list) return null;
  return (
    <aside className="music-player" aria-label="Orthodox chant">
      <header>
        <span>♪ <strong>{music.name}</strong></span>
        <button type="button" onClick={() => setOn(false)} aria-label="Stop the music">Stop ✕</button>
      </header>
      <iframe
        title={`Orthodox chant: ${music.name}`}
        src={`https://www.youtube-nocookie.com/embed/videoseries?list=${encodeURIComponent(list)}&autoplay=1&rel=0`}
        allow="autoplay; encrypted-media; picture-in-picture"
        referrerPolicy="strict-origin-when-cross-origin"
      />
      {music.about && <p className="small">{music.about}</p>}
    </aside>
  );
}
