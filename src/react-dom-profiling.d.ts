// @types/react-dom has no entry for the profiling renderer; it exports the same root API as react-dom/client.
declare module 'react-dom/profiling' {
  export { createRoot, hydrateRoot } from 'react-dom/client';
}
