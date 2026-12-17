import './lib/settings'; // apply the parish office's saved changes before anything renders
import { createRoot } from 'react-dom/client';
import App from './App';
import { seedDemo } from './lib/demo';

seedDemo(); // the sample site starts with a few things waiting for the clergy

createRoot(document.getElementById('root')).render(<App />);
