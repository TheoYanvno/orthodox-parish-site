import parish from '../data/parish.json';
import PageHead from './PageHead.jsx';
import { liveNow } from '../lib/church.js';

export default function Nearby() {
  const live = liveNow();
  return (
    <>
      <PageHead title="Nearby Parishes" lead="Every parish in the network has its own website. Visit a neighbor, find a service while traveling or see who is live right now." icon="nino" symbol="pin" />
      <section className="card">
        <h2>Live now across the network</h2>
        {live ? <p>● {parish.shortName}: {live.name} <a className="link" href="#/live">Watch</a></p> : <p>No parish is streaming right now.</p>}
      </section>
      <div className="nearby">
        {parish.nearby.map((p) => (
          <a key={p.name} className="card near" href={p.url}>
            <strong>{p.name}</strong>
            <span>{p.city}</span>
            {p.sample && <span className="tag">sample</span>}
          </a>
        ))}
      </div>
      <p className="center small">Parishes are added to this list as they join the network.</p>
    </>
  );
}
