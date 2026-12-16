import parish from '../data/parish.json';
import PageHead from './PageHead.jsx';

export default function Give() {
  return (
    <>
      <PageHead title="Give" lead="Thank you for supporting the life and ministries of the parish." icon="philaret-merciful" symbol="heart" />
      <div className="grid-2">
        <section className="card">
          <h2>Give online</h2>
          <p>On a parish's real site, this button opens the parish's own online giving page (for example its bank, Givelify, Vanco or PayPal Giving Fund page). The parish keeps its giving account; the website only links to it.</p>
          <button className="btn gold" type="button" disabled>Give online (demo)</button>
        </section>
        <section className="card">
          <h2>Other ways to give</h2>
          <ul className="list">
            <li>In the offering basket at any service</li>
            <li>By check, payable to {parish.name}, mailed to the parish office</li>
            <li>Stewardship pledges: ask the parish treasurer</li>
          </ul>
        </section>
      </div>
    </>
  );
}
