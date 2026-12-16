import parish from '../data/parish.json';
import PageHead from './PageHead.jsx';
import { formatDate, formatTime, liveNow, nextStream } from '../lib/church.js';

// With the parish's YouTube channel ID set, the player shows whatever the parish is streaming,
// so nobody has to change the site on Sunday morning.
export default function WatchLive() {
  const live = liveNow();
  const stream = nextStream();
  const channel = parish.youtubeChannelId;

  return (
    <>
      <PageHead title="Watch Live" lead="Pray with us from home, from the hospital or from wherever you are." image="apostles-preach" />
      <section className="card">
        {live ? <p className="live-badge">● LIVE NOW: {live.name}</p> : stream && (
          <p className="eyebrow">Next livestream: {stream.name}, {formatDate(stream.start)} at {formatTime(stream.time)}</p>
        )}
        {channel ? (
          <div className="video">
            <iframe
              src={`https://www.youtube-nocookie.com/embed/live_stream?channel=${channel}`}
              title={`${parish.name} livestream`}
              allow="autoplay; encrypted-media; picture-in-picture"
              allowFullScreen
            />
          </div>
        ) : (
          <div className="video placeholder">
            <img src="img/apostles-preach.jpg" alt="" />
            <div>
              <p className="big">The livestream plays here</p>
              <p>On a parish's real site, the service from its YouTube channel appears in this space whenever it goes live, with no YouTube account needed to watch.</p>
            </div>
          </div>
        )}
      </section>
      <section className="card">
        <h2>Past services</h2>
        <p>Recordings of recent services are listed here, newest first, for anyone who could not be with us.</p>
        <ul className="past">
          {[['Divine Liturgy', 0, 0], ['Great Vespers', 6, 0], ['Divine Liturgy', 0, 7]].map(([name, weekday, extra], i) => {
            // The most recent past Sunday (0) or Saturday (6), going back `extra` more days.
            const d = new Date();
            d.setDate(d.getDate() - (((d.getDay() - weekday + 7) % 7) || 7) - extra);
            return <li key={i}><span className="play" aria-hidden="true">▶</span>{name}<span className="small"> · {formatDate(d)} · sample</span></li>;
          })}
        </ul>
      </section>
      <p className="center small">Can't join in person? The priest is glad to bring Holy Communion to anyone who is sick or homebound. Call {parish.phone}.</p>
    </>
  );
}
