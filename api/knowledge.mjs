// Vercel Node function; no AI services. Only use a dedicated public-content sheet.
import { parseSheet } from '../lib/sheet-parser.mjs';
let cache, pending, retryAfter=0;
export default async function handler(req,res){
 const origin=process.env.CHATBOT_ALLOWED_ORIGIN;
 if(origin) res.setHeader('Access-Control-Allow-Origin',origin);
 res.setHeader('Cache-Control','no-store');
 if(req.method!=='GET') return res.status(405).json({error:'GET only'});
 try {
  if(Date.now()<retryAfter){
   if(cache) return res.status(200).json({rows:cache.rows,updatedAt:cache.time,stale:true});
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
    cache={time:Date.now(),rows};
   })().finally(()=>{pending=undefined});
   await pending;
  }
  return res.status(200).json({rows:cache.rows,updatedAt:cache.time,stale:false});
 }catch(e){retryAfter=Date.now()+10000;console.error('Knowledge refresh failed:',e.message); if(cache) return res.status(200).json({rows:cache.rows,updatedAt:cache.time,stale:true});return res.status(503).json({error:'Knowledge temporarily unavailable'});}
}
