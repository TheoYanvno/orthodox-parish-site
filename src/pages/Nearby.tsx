import parish from '../data/parish.json';
import PageHead from './PageHead';
import Icon from '../Icons';
import { formatTime } from '../lib/church';

type Neighbor = {
  name: string; city: string; url: string; sample?: boolean; image?: string; address?: string; phone?: string; email?: string;
  services?: { day: string; time: string; name: string }[];
};

// Neighboring Orthodox parishes: a picture of each church, where it is, when its services are and how to reach it.
// Each parish has its own independent website; this page only points to them (their livestreams are on their own sites).
export default function Nearby() {
  const list = (parish.nearby || []) as Neighbor[];
  return (
    <>
      <PageHead title="Nearby Parishes" lead="Neighboring Orthodox parishes: visit them, or find a service while you're traveling. Each has its own website." icon="nino" symbol="pin" />
      <div className="nearby">
        {list.map((p) => (
          <article key={p.name} className="card near">
            {p.image && <img className="near-photo" src={p.image} alt={`${p.name}`} loading="lazy" />}
            <div className="near-body">
              <h2>{p.name}{p.sample && <span className="tag">sample</span>}</h2>
              <p className="near-city">{p.city}</p>
              {p.address && (
                <p className="near-line"><Icon name="pin" size={18} />
                  <a href={`https://www.google.com/maps/search/?api=1&query=${encodeURIComponent(p.address)}`} target="_blank" rel="noopener">{p.address}</a>
                </p>
              )}
              {p.services?.length > 0 && (
                <>
                  <h3><Icon name="clock" size={18} /> Services</h3>
                  <ul className="near-services">
                    {p.services.map((s) => <li key={s.day + s.time + s.name}><span>{s.day}, {formatTime(s.time)}</span> {s.name}</li>)}
                  </ul>
                </>
              )}
              <div className="near-contact">
                {p.phone && <a className="btn outline-dark small-btn" href={`tel:${p.phone.replace(/[^\d+]/g, '')}`}><Icon name="phone" size={16} /> {p.phone}</a>}
                {p.email && <a className="btn outline-dark small-btn" href={`mailto:${p.email}`}><Icon name="mail" size={16} /> Email</a>}
                {p.url && p.url !== '#' && <a className="btn gold small-btn" href={p.url} target="_blank" rel="noopener">Visit their website</a>}
              </div>
            </div>
          </article>
        ))}
      </div>
      <p className="center small">Service times can change; check with the parish before you go.</p>
    </>
  );
}
