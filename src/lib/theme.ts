/**
 * Theme constants shared by the root layout (server) and the ThemeProvider (client).
 * Kept out of the client component module so the server can import plain strings.
 */

export type Theme = 'light' | 'dark';

/** The person's explicit choice. When absent, DocAsk follows the OS setting. */
export const THEME_STORAGE_KEY = 'docask-theme';

/**
 * Runs synchronously in <head> before the first paint, so a saved or system
 * dark theme never flashes light. Must stay dependency-free ES5.
 */
export const themeInitScript = `(function(){try{var s=localStorage.getItem('${THEME_STORAGE_KEY}');var d=s==='dark'||(s!=='light'&&window.matchMedia('(prefers-color-scheme: dark)').matches);document.documentElement.classList.toggle('dark',d);}catch(e){}})();`;
