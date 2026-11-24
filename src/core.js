export const ARRIVAL_RADIUS = 80;
export const MAX_ACCURACY = 100;
export const ARRIVAL_AGE = 15 * 60 * 1000;
export const PROGRESS_VERSION = 1;
export const escapeHTML = value => String(value ?? '').replace(/[&<>"']/g, c => ({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c]));
export function distanceMetres(a,b) {
 const r=Math.PI/180,dlat=(b.lat-a.lat)*r,dlon=(b.lng-a.lng)*r;
 const h=Math.min(1,Math.max(0,Math.sin(dlat/2)**2+Math.cos(a.lat*r)*Math.cos(b.lat*r)*Math.sin(dlon/2)**2));
 return 6371000*2*Math.atan2(Math.sqrt(h),Math.sqrt(1-h));
}
export function assessArrival(position,station,now=Date.now()) {
 const {latitude,longitude,accuracy}=position.coords||{};
 if(![latitude,longitude,accuracy].every(Number.isFinite)||accuracy<0) return {ok:false,reason:'unavailable'};
 const distance=distanceMetres({lat:latitude,lng:longitude},station);
 if(accuracy>MAX_ACCURACY)return {ok:false,reason:'accuracy',accuracy,distance};
 if(distance>ARRIVAL_RADIUS)return {ok:false,reason:'distance',accuracy,distance};
 return {ok:true,accuracy,distance,at:now};
}
export function arrivalValid(arrival,now=Date.now()) {return !!arrival?.ok&&now>=arrival.at&&now-arrival.at<=ARRIVAL_AGE;}
export function fieldExpected(step,v) {
 switch(step.operation){case 'multiply':return v[0]*step.factor;case 'referenceDifference':return Math.abs(v[0]-step.measuredDip);case 'difference':return Math.abs(v[0]-v[1]);case 'complement':return 90-v[0];case 'ratio':return v[0]/v[1];case 'average':return v[1]/v[0];case 'spacing':return (v[0]-1)*step.factor;default:throw Error('Unknown calculation');}
}
export function checkField(step,readings,answer) {
 if(readings.length!==step.inputs.length||readings.some((v,i)=>!Number.isFinite(v)||v<step.inputs[i].min||v>step.inputs[i].max||(step.inputs[i].integer&&!Number.isInteger(v)))) return {ok:false,reason:'readings'};
 if(readings.some((v,i)=>step.inputs[i].reference!==undefined&&Math.abs(v-step.inputs[i].reference)>(step.inputs[i].referenceTolerance??0)))return {ok:false,reason:'reference'};
 const expected=fieldExpected(step,readings);
 return {ok:Number.isFinite(answer)&&Number.isFinite(expected)&&Math.abs(answer-expected)<=step.tolerance+1e-9,reason:'calculation',expected};
}
export function checkNumber(step,value){let difference=Math.abs(value-step.answer);if(step.circular){difference%=180;difference=Math.min(difference,180-difference);}return Number.isFinite(value)&&difference<=(step.tolerance??0)+1e-9;}
export function hitTarget(step,x,y){return Math.hypot(x-step.x,y-step.y)<=step.radius;}
export function validateStations(stations) {
 if(!Array.isArray(stations)||!stations.length)throw Error('No stations found');
 const ids=new Set();
 for(const s of stations){
  if(ids.has(s.id)||!s.id||!s.title||!s.image||![s.lat,s.lng].every(Number.isFinite))throw Error('Invalid station');ids.add(s.id);
  if(!Array.isArray(s.steps)||s.steps[0]?.type!=='choice'||!s.steps.some(x=>x.type==='field'))throw Error('Missing level task');
  for(const x of s.steps){
   if(!x.lesson?.title||!x.lesson?.text||!x.prompt||!x.id)throw Error('Missing lesson');
   if(x.type==='choice'&&(!Number.isInteger(x.correct)||x.correct<0||x.correct>=x.options.length))throw Error('Invalid choice');
   if(x.type==='field'&&(!x.inputs.length||x.inputs.some(i=>!Number.isFinite(i.min)||!Number.isFinite(i.max)||i.min>i.max)))throw Error('Invalid field task');
   if(x.type==='stereonet'&&(!Number.isFinite(x.dip)||x.dip<0||x.dip>90||!Number.isFinite(x.dipDirection)||x.dipDirection<0||x.dipDirection>=360))throw Error('Invalid stereonet reference');
   if(x.type==='hotspot'&&![x.x,x.y,x.radius].every(Number.isFinite))throw Error('Invalid image target');
   if(!['field','choice','number','hotspot','fieldnote','stereonet'].includes(x.type))throw Error('Unknown step');
  }
 }
 return stations;
}
// Keep the original storage key so the app rename preserves players' progress.
export function saveProgress(storage,progress){storage.setItem('geoquest-progress-v1',JSON.stringify({version:PROGRESS_VERSION,completed:progress}));}
export function loadProgress(storage){try{const p=JSON.parse(storage.getItem('geoquest-progress-v1'));return p?.version===PROGRESS_VERSION&&p.completed&&typeof p.completed==='object'?p.completed:{};}catch{return {};}}
export function completeRecord(session,now=Date.now(),{demo=false}={}) {
 if((!demo&&!arrivalValid(session.arrival,now))||session.index<session.station.steps.length||session.answers.length!==session.station.steps.length)throw Error('Finish the on-site tasks first');
 return {at:new Date(now).toISOString(),xp:session.answers.reduce((sum,a)=>sum+(a.correct&&a.attempts===1?40:20),0),answers:session.answers,demo,arrival:demo?null:{distance:Math.round(session.arrival.distance),accuracy:Math.round(session.arrival.accuracy)}};
}
