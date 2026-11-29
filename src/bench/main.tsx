import { createRoot } from 'react-dom/client';

import BoardBenchView from './BoardBenchView.tsx';

const root = document.getElementById('root');
if (!root) throw new Error('The benchmark root was not found.');
createRoot(root).render(<BoardBenchView />);
