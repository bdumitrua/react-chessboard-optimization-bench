import { addons } from 'storybook/internal/manager-api';
import { create } from 'storybook/internal/theming/create';

addons.setConfig({
  theme: create({ base: 'light', brandTitle: 'React Chessboard | Optimized (37e6c0c)' }),
});
