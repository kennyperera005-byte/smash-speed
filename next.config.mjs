// Builds to plain files in out/, so any static host can serve it, including GitHub Pages.
// BASE_PATH is the folder the site lives in, for example /smash-speed.
// HOST_NAME is who hosts it. The privacy page says so by name.
const base = process.env.BASE_PATH || '';
export default { output: 'export', trailingSlash: true, basePath: base, env: { NEXT_PUBLIC_BASE: base, NEXT_PUBLIC_HOST: process.env.HOST_NAME || 'GitHub' }, poweredByHeader: false };
