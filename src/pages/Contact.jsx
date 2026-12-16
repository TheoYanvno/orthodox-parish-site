import { useState } from 'react';
import parish from '../data/parish.json';
import PageHead from './PageHead.jsx';
import { fullAddress, mapsLink } from '../lib/church.js';

function PrayerRequest() {
  const [sent, setSent] = useState(false);
  return (
    <section className="card">
      <h2>Prayer request</h2>
      <p>Send a request privately to the clergy. It is not posted anywhere unless you say it may be.</p>
      {sent ? (
        <p className="notice">Demo only: nothing was sent. On a parish's real site, this goes only to the clergy. Lord, have mercy.</p>
      ) : (
        <form className="stack-form" onSubmit={(e) => { e.preventDefault(); setSent(true); }}>
          <label>Your name<input required /></label>
          <label>Who should we pray for, and for what?<textarea rows="4" required /></label>
          <label className="check"><input type="checkbox" /> The names may be added to the parish prayer list read at services.</label>
          <label>Email or phone, if you would like the priest to contact you<input /></label>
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
      <PageHead title="Contact" lead="We would be glad to hear from you." image="jacobs-dream" />
      <div className="grid-2">
        <section className="card dark">
          <h2>Parish office</h2>
          <p className="addr">{fullAddress()}</p>
          <p><a className="link-gold" href={mapsLink()} target="_blank" rel="noopener">Get Directions</a></p>
          <p>Phone: {parish.phone}<br />Email: {parish.email}</p>
          <p>Office hours: {parish.officeHours}</p>
          <p className="small">For a sick call or a death in the family, call the priest at any hour.</p>
          <p className="small">A problem with this website, or something to update? <a className="link-gold" href="#/support">Submit a ticket</a>.</p>
        </section>
        <section className="card">
          <h2>Send a message</h2>
          {sent ? (
            <p className="notice">Demo only: nothing was sent. On a parish's real site, this goes to the parish office email.</p>
          ) : (
            <form className="stack-form" onSubmit={(e) => { e.preventDefault(); setSent(true); }}>
              <label>Your name<input required /></label>
              <label>Email<input type="email" required /></label>
              <label>Message<textarea rows="5" required /></label>
              <button className="btn gold" type="submit">Send</button>
            </form>
          )}
        </section>
      </div>
      <PrayerRequest />
    </>
  );
}
