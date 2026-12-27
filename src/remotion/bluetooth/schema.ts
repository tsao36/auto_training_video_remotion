import {zColor} from '@remotion/zod-types';
import {z} from 'zod';

// Editable inputs requested by the brief: Title & Chapter Headings (title/subtitle
// here, chapter headings on each <BtChapter>), Captions & Font Size, Accent & Theme
// Colors, Background Music Volume.
export const btVideoSchema = z.object({
  title: z.string(),
  subtitle: z.string(),
  accentColor: zColor(),
  classicColor: zColor(),
  backgroundColor: zColor(),
  inkColor: zColor(),
  captionFontSize: z.number().min(40).max(80).step(1),
  bgmVolume: z.number().min(0).max(1).step(0.01),
});

export type BtVideoProps = z.infer<typeof btVideoSchema>;
