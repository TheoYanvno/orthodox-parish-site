import './lib/settings'; // apply the parish office's saved changes before anything renders
import { createRoot } from 'react-dom/client';
import App from './App';

createRoot(document.getElementById('root')).render(<App />);
