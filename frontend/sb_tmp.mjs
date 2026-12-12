import { createClient } from '@supabase/supabase-js';
import fs from 'fs';
const env = Object.fromEntries(fs.readFileSync('/app/frontend/.env','utf8').split('\n').filter(l=>l.includes('=')).map(l=>[l.slice(0,l.indexOf('=')),l.slice(l.indexOf('=')+1).trim().replace(/^['"]|['"]$/g,'')]));
export const s = createClient(env.VITE_SUPABASE_URL, env.VITE_SUPABASE_ANON_KEY);
export const { data: auth } = await s.auth.signInWithPassword({ email: 'andrea.zucaro10@gmail.com', password: 'Geometra00.gest' });
