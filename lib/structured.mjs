export const peopleHeaders=['id','full_name','aliases','position','department','category','biography','responsibilities','personality','achievements','skills','photo_url','status'];
export const eventHeaders=['id','name','aliases','universe','description','date','time','venue','eligibility','fee','prizes','rules','registration_url','interests','status'];
export function structured(values,headers){
 if(!values?.length)return [];
 if(headers.some((h,i)=>String(values[0][i]??'').trim().toLowerCase()!==h))throw Error('Invalid structured headers');
 const seen=new Set(), out=[];
 for(const line of values.slice(1)){const r=Object.fromEntries(headers.map((h,i)=>[h,String(line[i]??'').trim()]));if(r.status.toUpperCase()!=='APPROVED')continue;if(!r.id||!r[headers[1]]||seen.has(r.id))throw Error('Invalid structured record');seen.add(r.id);out.push(r);}return out;
}
