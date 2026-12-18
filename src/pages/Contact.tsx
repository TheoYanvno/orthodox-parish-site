import { useState } from 'react';
import parish from '../data/parish.json';
import PageHead from './PageHead';
import Icon from '../Icons';
import { addToInbox } from '../lib/inbox';
import { fullAddress, mapsLink } from '../lib/church';
import PastoralRequest from '../PastoralRequest';

function PrayerRequest() {
  const [sent, setSent] = useState(false);
  return (
    <section className="card">
      <h2>Prayer request</h2>
      <p>Send a request privately to the clergy. It is not posted anywhere unless you say it may be.</p>
      {sent ? (
        <p className="notice">Thank you. Your request went privately to the clergy, who will pray for you. Lord, have mercy.</p>
      ) : (
        <form className="stack-form" onSubmit={(e) => {
          e.preventDefault();
          const f = new FormData(e.currentTarget);
          addToInbox({ kind: 'prayer', from: String(f.get('name')), text: String(f.get('request')), contact: String(f.get('contact') || ''), prayerList: f.get('list') === 'on' });
          setSent(true);
        }}>
          <label>Your name<input name="name" required /></label>
          <label>Who should we pray for, and for what?<textarea name="request" rows={4} required /></label>
          <label className="check"><input type="checkbox" name="list" /> <span>The names may be added to the parish prayer list read at services.</span></label>
          <label>Email or phone, if you would like the priest to contact you<input name="contact" /></label>
          <button className="btn gold" type="submit">Send privately</button>
        </form>
      )}
    </section>
  );
}

export default function Contact() {
  const [sent, setSent] = useState(false);
  return (
    <>
      <PageHead title="Contact" lead="We would be glad to hear from you." icon="seraphim" symbol="mail" />
      <div className="grid-2">
        <section className="card">
          <h2>Parish office</h2>
          <ul className="contact-list">
            <li><Icon name="pin" /><span>{parish.address.street}<br />{parish.address.city}, {parish.address.state} {parish.address.zip}</span></li>
            <li><Icon name="phone" /><a href={`tel:${parish.phone.replace(/[^0-9+]/g, '')}`}>{parish.phone}</a></li>
            <li><Icon name="mail" /><a href={`mailto:${parish.email}`}>{parish.email}</a></li>
            <li><Icon name="clock" /><span>Office hours<br />{parish.officeHours}</span></li>
          </ul>
          <p className="small">For a sick call or a death in the family, call the priest at any hour.</p>
          {parish.features?.tickets && (parish as any).leaf?.on !== false && <p className="small">A problem with this website, or something to update? Leaf will help: <button type="button" className="linklike" onClick={() => window.dispatchEvent(new CustomEvent('leaf-report', { detail: 'problem' }))}>report a problem</button> or <button type="button" className="linklike" onClick={() => window.dispatchEvent(new CustomEvent('leaf-report', { detail: 'update' }))}>request an update</button>.</p>}
        </section>
        <section className="card">
          <h2>Send a message</h2>
          {sent ? (
            <p className="notice">Thank you. Your message went to the parish office, and someone will reply by email.</p>
          ) : (
            <form className="stack-form" onSubmit={(e) => {
              e.preventDefault();
              const f = new FormData(e.currentTarget);
              addToInbox({ kind: 'message', from: String(f.get('name')), contact: String(f.get('email')), text: String(f.get('message')) });
              setSent(true);
            }}>
              <label>Your name<input name="name" required /></label>
              <label>Email<input name="email" type="email" required /></label>
              <label>Message<textarea name="message" rows={5} required /></label>
              <button className="btn gold" type="submit">Send</button>
            </form>
          )}
        </section>
      </div>
      <section className="card map-card">
        <iframe title={`Map to ${parish.name}`} loading="lazy" referrerPolicy="no-referrer-when-downgrade"
          src={`https://www.google.com/maps?q=${encodeURIComponent(fullAddress())}&output=embed`} />
        <a className="btn wine" href={mapsLink()} target="_blank" rel="noopener">Get Directions</a>
      </section>
      <PrayerRequest />
      <section className="card">
        <h2>Ask the clergy</h2>
        <p className="small">Confession, a baptism or wedding, a funeral, a house blessing, or a visit at home or in hospital. Only the clergy see this. For a sick call or a death in the family, phone the priest at any hour.</p>
        <PastoralRequest />
      </section>
    </>
  );
}
