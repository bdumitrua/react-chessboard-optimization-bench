import type { StorybookConfig } from '@storybook/react-vite';
import { mergeConfig } from 'vite';

export function storybookConfig(
  title: string,
  boardPackage: 'react-chessboard-stock' | 'react-chessboard-handlers',
): StorybookConfig & { title: string } {
  return {
    title,
    stories: ['../stories/*.stories.tsx'],
    addons: [],
    framework: '@storybook/react-vite',
    async viteFinal(config) {
      return mergeConfig(config, {
        resolve: {
          alias: [
            { find: /^react-chessboard$/, replacement: boardPackage },
            // Storybook's preview root must use the profiling renderer in production.
            { find: /^react-dom\/client$/, replacement: 'react-dom/profiling' },
          ],
        },
      });
    },
  };
}
