import { s } from './sb_tmp.mjs';
for (const t of ['comune_catasto','varie']) console.log(t, (await s.from(t).select('rate').limit(1)).error?.message || 'ok');
