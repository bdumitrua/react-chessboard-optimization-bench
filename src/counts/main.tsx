// The profiling renderer reports Profiler durations in a production build; the benchmark page keeps the regular one.
import { createRoot } from 'react-dom/profiling';

import CountsView from './CountsView.tsx';

const root = document.getElementById('root');
if (!root) throw new Error('The counts root was not found.');
createRoot(root).render(<CountsView />);
