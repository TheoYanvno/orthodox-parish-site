// Used only by tools/prerender.mjs: renders one page of the site to plain HTML.
import { renderToString } from 'react-dom/server';
import App from './App.jsx';

export const render = (route) => renderToString(<App initialRoute={route} />);
export { ROUTES, TABS } from './App.jsx';
export { default as parish } from './data/parish.json';
