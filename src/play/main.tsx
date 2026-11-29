import { createRoot } from 'react-dom/client';

import PlayBoard from './PlayBoard.tsx';

const root = document.getElementById('play-board');
if (!root) throw new Error('The play board root was not found.');
createRoot(root).render(<PlayBoard />);
