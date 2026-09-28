/**
 * Inline <head> script: applies the saved language to <html> before first
 * paint. A plain module (not "use client") so the server layout can inline
 * the string. Keep the key in sync with LANG_STORAGE_KEY in language.tsx.
 */
export const LANG_SCRIPT = `try{var l=localStorage.getItem("mtn:lang");if(l==="my"){document.documentElement.dataset.lang="my";document.documentElement.lang="my"}}catch(e){}`;
