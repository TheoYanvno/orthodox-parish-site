import './lib/settings.js'; // apply the parish office's saved changes before anything renders
import { createRoot } from 'react-dom/client';
import App from './App.jsx';

createRoot(document.getElementById('root')).render(<App />);
