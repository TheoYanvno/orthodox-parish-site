import parish from './lib/settings'; // apply the parish office's saved changes before anything renders
import { createRoot } from 'react-dom/client';
import App from './App';
import { seedDemo, seedSafeguardingDemo } from './lib/demo';

seedDemo(); // the sample site starts with a few things waiting for the clergy
seedSafeguardingDemo((parish as any).safeguarding?.outside?.name); // and a concern for the safeguarding person

createRoot(document.getElementById('root')).render(<App />);
