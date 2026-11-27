// Vercel Node function; no AI services. Only use a dedicated public-content sheet.
import { parseSheet } from '../lib/sheet-parser.mjs';
import {structured,peopleHeaders,eventHeaders} from '../lib/structured.mjs';
let cache, pending, retryAfter=0;
export default async function handler(req,res){
 const origin=process.env.CHATBOT_ALLOWED_ORIGIN;
 if(origin) res.setHeader('Access-Control-Allow-Origin',origin);
 res.setHeader('Cache-Control','no-store');
 if(req.method!=='GET') return res.status(405).json({error:'GET only'});
 try {
  if(Date.now()<retryAfter){
   if(cache) return res.status(200).json({rows:cache.rows,people:cache.people,events:cache.events,updatedAt:cache.time,stale:true});
   return res.status(503).json({error:"Knowledge temporarily unavailable"});
  }
  if(!cache || Date.now()-cache.time>=30000){
   pending ||= (async()=>{
    const id=process.env.BITCA_SHEET_ID,key=process.env.BITCA_SHEETS_KEY;
    if(!id||!key) throw Error('Missing sheet configuration');
    const url=`https://sheets.googleapis.com/v4/spreadsheets/${encodeURIComponent(id)}/values/Knowledge!A1%3AF?key=${encodeURIComponent(key)}`;
    const r=await fetch(url,{signal:AbortSignal.timeout(7000)});
    if(!r.ok) throw Error(`Sheets status ${r.status}`);
    const rows=parseSheet((await r.json()).values);
    const meta=await fetch(`https://sheets.googleapis.com/v4/spreadsheets/${encodeURIComponent(id)}?fields=sheets.properties.title&key=${encodeURIComponent(key)}`,{signal:AbortSignal.timeout(7000)});
    if(!meta.ok) throw Error('Sheet metadata unavailable');
    const titles=(await meta.json()).sheets.map(s=>s.properties.title);
    async function tab(name,headers){if(!titles.includes(name))return [];const resp=await fetch(`https://sheets.googleapis.com/v4/spreadsheets/${encodeURIComponent(id)}/values/${name}!A1:${name==='People'?'M':'O'}?key=${encodeURIComponent(key)}`,{signal:AbortSignal.timeout(7000)});if(!resp.ok)throw Error('Structured tab unavailable');return structured((await resp.json()).values,headers);}
    const [people,events]=await Promise.all([tab('People',peopleHeaders),tab('Events',eventHeaders)]);
    cache={time:Date.now(),rows,people,events};
   })().finally(()=>{pending=undefined});
   await pending;
  }
  return res.status(200).json({rows:cache.rows,people:cache.people,events:cache.events,updatedAt:cache.time,stale:false});
 }catch(e){retryAfter=Date.now()+10000;console.error('Knowledge refresh failed:',e.message); if(cache) return res.status(200).json({rows:cache.rows,people:cache.people,events:cache.events,updatedAt:cache.time,stale:true});return res.status(503).json({error:'Knowledge temporarily unavailable'});}
}
