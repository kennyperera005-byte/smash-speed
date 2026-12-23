// Builds to plain files in out/, so any static host can serve it, including GitHub Pages.
// BASE_PATH is the folder the site lives in, for example /smash-speed.
const base = process.env.BASE_PATH || '';
export default { output: 'export', trailingSlash: true, basePath: base, env: { NEXT_PUBLIC_BASE: base }, poweredByHeader: false };
