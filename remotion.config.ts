import path from 'node:path';
import { Config } from '@remotion/cli/config';

Config.setVideoImageFormat('png');
Config.setColorSpace('bt709');
Config.setOverwriteOutput(true);
Config.overrideWebpackConfig((current) => ({
  ...current,
  resolve: {
    ...current.resolve,
    alias: {
      ...current.resolve?.alias,
      '@': path.resolve(process.cwd(), 'src'),
    },
  },
}));
