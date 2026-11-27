export function parseSheet(values){
 if(!Array.isArray(values)||['id','sheet','question','answer','status','aliases'].some((v,i)=>String(values[0]?.[i]??'').trim().toLowerCase()!==v)) throw Error('Invalid headers');
 const rows=[], ids=new Set();
 for(const row of values.slice(1)){
  const [id,sheet,question,answer,status,aliases]=Array.from({length:6},(_,i)=>String(row[i]??'').trim());
  if(!['APPROVED','PENDING'].includes(status.toUpperCase())) continue;
  if(!id||!sheet||!question||!id.startsWith(sheet+':')||ids.has(id)||(!answer&&status.toUpperCase()==='APPROVED')) throw Error('Invalid or duplicate public record');
  ids.add(id); rows.push({id,sheet,question,answer:status.toUpperCase()==='PENDING'?'This information has not yet been confirmed. Please check official announcements.':answer,status,aliases});
 }
 if(!rows.length) throw Error('Empty knowledge'); return rows;
}
