import { addons } from 'storybook/internal/manager-api';
import { create } from 'storybook/internal/theming/create';

addons.setConfig({
  theme: create({ base: 'light', brandTitle: 'React Chessboard | Optimized (b86c3a9)' }),
});
