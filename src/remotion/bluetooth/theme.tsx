import React, {createContext, useContext} from 'react';

// Visual identity for the Bluetooth Classic vs LE video, based on the brief's
// "amber-explainer" theme: near-black canvas, amber accent, warm ink.
// Classic gets a cool blue, LE carries the amber accent, so every diagram uses
// the same two colours for the two technologies.
export type BtTheme = {
  readonly background: string;
  readonly surface: string;
  readonly border: string;
  readonly ink: string;
  readonly muted: string;
  readonly leColor: string;
  readonly classicColor: string;
  readonly captionFontSize: number;
  readonly title: string;
  readonly subtitle: string;
  /** On-screen language for diagram text; narration/captions come from narration.<lang>.json. */
  readonly lang: BtLang;
};

export type BtLang = 'zh' | 'en';
/** A bilingual string for module-level constants: resolve with useTr(). */
export type Bi = {readonly zh: string; readonly en: string};

export const DEFAULT_BT_THEME: BtTheme = {
  title: '傳統藍牙 vs 低功耗藍牙',
  subtitle: 'Bluetooth Classic (BR/EDR) × Bluetooth Low Energy：全面比較',
  background: '#070707',
  surface: 'rgba(17,16,13,0.94)',
  border: 'rgba(255,173,66,0.32)',
  ink: '#f3eadc',
  muted: 'rgba(243,234,220,0.62)',
  leColor: '#ffad42',
  classicColor: '#5ab0ff',
  captionFontSize: 60,
  lang: 'zh',
};

export const FONT_FAMILY = '"IBM Plex Sans", "Noto Sans TC", "Microsoft JhengHei", "PingFang TC", system-ui, sans-serif';
export const MONO_FAMILY = '"IBM Plex Mono", Consolas, "Microsoft JhengHei", monospace';

const ThemeContext = createContext<BtTheme>(DEFAULT_BT_THEME);

export const BtThemeProvider: React.FC<{theme: BtTheme; children: React.ReactNode}> = ({theme, children}) => (
  <ThemeContext.Provider value={theme}>{children}</ThemeContext.Provider>
);

export const useBtTheme = () => useContext(ThemeContext);

export const withAlpha = (hex: string, alpha: number) => {
  const h = hex.replace('#', '');
  if (h.length !== 6) return hex;
  const n = parseInt(h, 16);
  return `rgba(${(n >> 16) & 255}, ${(n >> 8) & 255}, ${n & 255}, ${alpha})`;
};

/**
 * Translator for diagram text. Usage inside a component:
 *   const tr = useTr();  tr('中文', 'English')  or  tr({zh: '中文', en: 'English'})
 */
export const useTr = () => {
  const {lang} = useContext(ThemeContext);
  function tr(zh: string, en: string): string;
  function tr(pair: Bi): string;
  function tr(a: string | Bi, b?: string): string {
    if (typeof a === 'string') return lang === 'en' ? (b ?? a) : a;
    return lang === 'en' ? a.en : a.zh;
  }
  return tr;
};
