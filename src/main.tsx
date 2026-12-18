import parish from './lib/settings'; // apply the parish office's saved changes before anything renders
import { createRoot } from 'react-dom/client';
import App from './App';
import { seedDemo, seedSafeguardingDemo } from './lib/demo';
import { startSync } from './lib/sync';

seedDemo(); // the sample site starts with a few things waiting for the clergy
startSync(); // a real parish's site: keep the page up to date with the parish server (src/lib/sync.ts)
seedSafeguardingDemo((parish as any).safeguarding?.outside?.name); // and a concern for the safeguarding person

createRoot(document.getElementById('root')).render(<App />);
