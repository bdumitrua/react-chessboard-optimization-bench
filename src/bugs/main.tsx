import { createRoot } from 'react-dom/client';

import BugPage from './BugPage.tsx';
import BugsIndex from './BugsIndex.tsx';
import { bugById } from './catalog.ts';

// Each bug page's HTML names its bug in data-bug; the index page has none.
const root = document.getElementById('root');
if (!root) throw new Error('The page root was not found.');
const id = root.dataset.bug;
const bug = id ? bugById(id) : undefined;
if (id && !bug) throw new Error(`Unknown bug ${id}.`);
createRoot(root).render(bug ? <BugPage bug={bug} /> : <BugsIndex />);
