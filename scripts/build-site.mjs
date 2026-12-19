await import('../build.mjs');
const {applyCmsRouting}=await import('../helpers/cms-routing.mjs');
const {REDIRECTS}=await import('../helpers/content-files.mjs');
// Old addresses of pieces that moved (data/content-redirects.json) become redirect pages in the preview.
applyCmsRouting(process.env.SITE_ENV==='production'?'docs':'dist',REDIRECTS.map(r=>({...r,kind:'redirect'})));
