// Lower-hemisphere, equal-angle (Wulff) projection, north up and east right.
// Plane conventions: https://web.ics.purdue.edu/~nowack/geos557/lecture17-dir/lecture17.htm
// Projection: https://www.rocscience.com/help/dips/v9/documentation/stereonet-2d/projection/equal-area-equal-angle-projection-method
const rad=Math.PI/180;
export const normaliseBearing=n=>((n%360)+360)%360;
export const strikeFromDipDirection=dd=>normaliseBearing(dd-90);
export function projectVector([east,north,down]) {return {x:east/(1+down),y:-north/(1+down)};}
export function planeVectors(dipDirection,dip,samples=90){
 const dd=dipDirection*rad,s=(dipDirection-90)*rad,d=dip*rad;
 const strike=[Math.sin(s),Math.cos(s),0],slope=[Math.sin(dd)*Math.cos(d),Math.cos(dd)*Math.cos(d),Math.sin(d)];
 if(dip===0)return Array.from({length:samples+1},(_,i)=>{const t=2*Math.PI*i/samples;return [Math.sin(t),Math.cos(t),0];});
 return Array.from({length:samples+1},(_,i)=>{const t=Math.PI*i/samples;return strike.map((v,k)=>v*Math.cos(t)+slope[k]*Math.sin(t));});
}
export function poleVector(dipDirection,dip){const a=dipDirection*rad,d=dip*rad;return [-Math.sin(a)*Math.sin(d),-Math.cos(a)*Math.sin(d),Math.cos(d)];}
export function checkStereonet(step,{dip,direction,pole}){
 if(![dip,direction].every(Number.isFinite)||dip<0||dip>90||direction<0||direction>360)return {ok:false,reason:'readings'};
 const delta=Math.abs(normaliseBearing(direction)-normaliseBearing(step.dipDirection)),directionError=Math.min(delta,360-delta);
 const matched=Math.abs(dip-step.dip)<=step.tolerance&&directionError<=step.tolerance;
 return {ok:matched&&pole==='rim',reason:!matched?'orientation':pole!=='rim'?'pole':'matched'};
}
const point=({x,y})=>`${(200+x*160).toFixed(2)},${(200+y*160).toFixed(2)}`;
const path=vectors=>vectors.map((v,i)=>(i?'L':'M')+point(projectVector(v))).join(' ');
export function stereonetSVG(dipDirection,dip,targetDirection,targetDip){
 let grid='';
 for(let a=10;a<90;a+=10)for(const direction of [90,270])grid+=`<path d="${path(planeVectors(direction,a,50))}"/>`;
 for(let a=-80;a<=80;a+=10){const latitude=a*rad;grid+=`<path d="${path(Array.from({length:51},(_,i)=>{const t=Math.PI*i/50;return [Math.cos(latitude)*Math.cos(t),Math.sin(latitude),Math.cos(latitude)*Math.sin(t)];}))}"/>`;}
 const pole=projectVector(poleVector(dipDirection,dip)),target=projectVector(poleVector(targetDirection,targetDip));
 let ticks='';for(let a=0;a<360;a+=10){const t=a*rad;const x=200+160*Math.sin(t),y=200-160*Math.cos(t);ticks+=`<line x1="${x}" y1="${y}" x2="${200+155*Math.sin(t)}" y2="${200-155*Math.cos(t)}"/>`;}
 return `<svg viewBox="0 0 400 400" role="img" aria-label="Lower hemisphere equal-angle stereonet. Your plane has dip ${dip} degrees towards ${dipDirection} degrees. The green reference has dip ${targetDip} degrees towards ${targetDirection} degrees."><circle cx="200" cy="200" r="160" fill="#fff" stroke="#bdcdb4"/><g fill="none" stroke="#e0e7da" stroke-width=".7">${grid}</g><g stroke="#9aae8d">${ticks}</g><g font-size="15" font-weight="700" fill="#365845" text-anchor="middle"><text x="200" y="25">N</text><text x="382" y="206">E</text><text x="200" y="387">S</text><text x="17" y="206">W</text></g><path d="${path(planeVectors(targetDirection,targetDip))}" fill="none" stroke="#6b8d35" stroke-width="4" stroke-dasharray="7 5"/><circle cx="${200+target.x*160}" cy="${200+target.y*160}" r="7" fill="none" stroke="#6b8d35" stroke-width="2.5"/><path d="${path(planeVectors(dipDirection,dip))}" fill="none" stroke="#7955a6" stroke-width="2.8"/><circle cx="${200+pole.x*160}" cy="${200+pole.y*160}" r="5" fill="#7955a6" stroke="white" stroke-width="1.5"/><circle cx="200" cy="200" r="2" fill="#b5c5a8"/></svg>`;
}
