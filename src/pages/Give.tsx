import parish from '../data/parish.json';
import PageHead from './PageHead';

export default function Give() {
  return (
    <>
      <PageHead title="Give" lead="Thank you for supporting the life and ministries of the parish." icon="philaret-merciful" symbol="heart" />
      <div className="grid-2">
        <section className="card">
          <h2>Give online</h2>
          <p>Give securely through the parish's own online giving page. Every gift goes straight to the parish.</p>
          <button className="btn gold" type="button" title="This sample parish has no giving page; each parish links its own." disabled>Give online</button>
          <p className="small">This sample parish has no giving page. Each parish's button opens its own (for example its bank, Givelify, Vanco or PayPal Giving Fund page).</p>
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
