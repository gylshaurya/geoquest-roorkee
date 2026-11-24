import { stereonetSVG, strikeFromDipDirection, checkStereonet } from './stereonet.js';
import { escapeHTML as esc, validateStations, loadProgress, saveProgress, arrivalValid, assessArrival, checkField, checkNumber, hitTarget, completeRecord } from './core.js';
import { createCampusMap } from './map.js';
const $ = selector => document.querySelector(selector);
const human = value => String(value ?? '').replace(/[\u2013\u2014]/g,'. ');
const photo = station => `<img class="level-photo" src="${esc(station.image)}" alt="Reference photo for ${esc(station.title)}" decoding="async">`;
const defaultLocate = () => new Promise((resolve,reject) => {
 if(!navigator.geolocation){reject({code:0});return;}
 navigator.geolocation.getCurrentPosition(resolve,reject,{enableHighAccuracy:true,maximumAge:15000,timeout:12000});
});
export async function createGame({ locate=defaultLocate, storage }={}) {
 if(!storage){try{storage=window.localStorage;}catch{storage={getItem:()=>null,setItem:()=>{throw Error('Storage unavailable');}};} }
 let stations=[],progress=loadProgress(storage),session=null,map,demoMode=false;
 let toastTimer;
 function toast(message){$('#toast').textContent=message;$('#toast').hidden=false;clearTimeout(toastTimer);toastTimer=setTimeout(()=>$('#toast').hidden=true,5000);}
 function renderTrail(){
  const complete=stations.filter(s=>progress[s.id]).length;
  $('#completedCount').textContent=`${complete} / ${stations.length}`;
  $('#xpCount').textContent=stations.reduce((sum,s)=>sum+(progress[s.id]?.xp||0),0);
  $('#stationList').innerHTML=stations.map((s,i)=>`<button class="station-card ${progress[s.id]?'is-complete':''}" data-station="${esc(s.id)}"><span class="station-number">${progress[s.id]?'✓':String(i+1).padStart(2,'0')}</span><img class="station-thumb" src="${esc(s.image)}" alt="" loading="lazy"><span class="station-label"><small class="checkpoint-label">${progress[s.id]?'DISCOVERED':'CHECKPOINT '+String(i+1).padStart(2,'0')}</small><strong>${esc(s.title)}</strong><small>${s.steps.length} short tasks${progress[s.id]?' · Completed':''}</small></span><span class="station-symbol" aria-hidden="true">◈</span></button>`).join('');
  $('#stationList').querySelectorAll('[data-station]').forEach(button=>button.onclick=()=>openStation(stations.find(s=>s.id===button.dataset.station)));
  map?.setStations(stations,progress);
 }
 function openStation(station){
  if(!station)return;
  session={station,index:-1,answers:[],arrival:null,attempts:{},busy:false};
  map?.focus(station);$('#missionTitle').textContent=station.title;renderIntro();$('#missionDialog').showModal();$('#missionDialog').scrollTop=0;
 }
 function renderIntro(message=''){
  const s=session.station;
  $('#missionStage').textContent='YOUR NEXT DISCOVERY';
  $('#missionBody').innerHTML=`<div class="arrival-card"><span class="arrival-icon">⌖</span><div><h3>Ready to explore?</h3><p>Get within about 80 m of the pin, then check your location.</p><button id="arrivalButton" class="primary">Check my location</button><p id="arrivalMessage" class="arrival-message" role="status">${esc(message)}</p></div></div><div class="level-cover">${photo(s)}</div><p class="level-story">${esc(s.story)}</p><div class="level-chips"><span>${s.steps.length} short tasks</span><span>Up to ${s.steps.length*40} points</span></div><button id="startLevel" class="primary full" disabled>Start this level</button>`;
  if(demoMode){$('#missionBody .arrival-card').innerHTML='<div><h3>Presenter demo</h3><p>Location checks are off. The puzzles and lessons work as usual.</p></div>';$('#startLevel').disabled=false;}else{$('#arrivalButton').onclick=checkLocation;}
  $('#startLevel').onclick=()=>{if(!demoMode&&!arrivalValid(session.arrival)){renderIntro('Please check your location first.');return;}session.index=Math.max(0,session.index);renderStep();};
 }
 async function checkLocation(){
  const active=session,button=$('#arrivalButton');if(active.busy)return;active.busy=true;
  button.disabled=true;button.textContent='Finding your location...';$('#arrivalMessage').textContent='Your browser may ask for location access.';
  try{
   const position=await locate(active.station);
   if(session!==active||!$('#missionDialog').open)return;
   const result=assessArrival(position,active.station);active.busy=false;
   if(!result.ok){button.disabled=false;button.textContent='Try location again';$('#arrivalMessage').textContent=result.reason==='accuracy'?`Your location is a little uncertain, about ±${Math.round(result.accuracy)} m. Try again in an open area.`:result.reason==='distance'?`You are about ${Math.round(result.distance)} m away. Get within about 80 m of the pin, then try again.`:'We could not read your location. Please try again.';return;}
   active.arrival=result;button.textContent='✓ Location checked';$('#arrivalMessage').textContent=`You are about ${Math.round(result.distance)} m from the pin. You’re ready to begin.`;button.closest('.arrival-card').classList.add('arrived');$('#startLevel').disabled=false;
  }catch(error){
   if(session!==active||!$('#missionDialog').open)return;
   active.busy=false;button.disabled=false;button.textContent='Try location again';$('#arrivalMessage').textContent=error.code===1?'Location access is off. Enable it for this site in your browser settings, then retry.':'We could not get your location. Check that location is on and try again.';
  }
 }
 function requireArrival(){if(demoMode||arrivalValid(session?.arrival))return true;renderIntro('Your location check has expired. Check again to continue where you left off.');$('#missionDialog').scrollTop=0;return false;}
 function renderStep(){
  if(!requireArrival())return;
  const a=session,s=a.station;if(a.index>=s.steps.length){finishLevel();return;}
  const step=s.steps[a.index];
  $('#missionStage').textContent=`TASK ${a.index+1} OF ${s.steps.length}`;
  const showPhoto=['choice','hotspot'].includes(step.type);
  $('#missionBody').innerHTML=`<div class="step-progress" aria-label="Task ${a.index+1} of ${s.steps.length}">${s.steps.map((_,i)=>`<span class="${i<=a.index?'filled':''}"></span>`).join('')}</div><h3 class="task-title">${esc(step.title)}</h3><p class="task-prompt">${esc(human(step.prompt))}</p>${showPhoto?`<div class="task-photo ${step.type==='hotspot'?'tap-photo':''}" id="taskPhoto">${photo(s)}</div>`:`<details class="photo-reference"><summary>Look at the reference photo</summary>${photo(s)}</details>`}<div id="answerControls"></div><button id="hintButton" class="hint-button">A small hint?</button><p id="hintText" class="hint-box" hidden></p><div id="answerFeedback" aria-live="polite"></div>`;
  const controls=$('#answerControls');
  if(step.type==='choice'){
   controls.innerHTML=`<div class="answer-choices">${step.options.map((option,i)=>`<button class="answer-choice" data-choice="${i}"><span>${String.fromCharCode(65+i)}</span>${esc(human(option))}</button>`).join('')}</div>`;
   controls.querySelectorAll('[data-choice]').forEach(button=>button.onclick=()=>{
    if(!requireArrival())return;
    const value=Number(button.dataset.choice),ok=value===step.correct;
    controls.querySelectorAll('button').forEach(b=>{b.disabled=true;if(Number(b.dataset.choice)===step.correct)b.classList.add('correct');if(b===button&&!ok)b.classList.add('incorrect');});
    feedback(ok,{choice:value},true,ok?'You found the match.':`The best match is ${step.options[step.correct]}.`);
   });
  }else if(step.type==='field'){
   const earlier=a.answers.find(answer=>answer.stepId===step.prefillFrom)?.value?.readings?.[0]?.value;
   controls.innerHTML=`<div class="field-note">Use a rough reading. The calculation uses the numbers you enter.</div><form id="answerForm" novalidate>${step.inputs.map((input,i)=>`<label>${esc(input.label)}${input.unit?' ('+esc(input.unit)+')':''}<input id="reading${i}" type="number" inputmode="decimal" step="${input.integer?'1':'any'}" min="${input.min}" max="${input.max}" autocomplete="off" required placeholder="Your reading" value="${i===0&&Number.isFinite(earlier)?earlier:''}"></label>`).join('')}<div class="work-it-out"><b>Work it out</b><p>${esc(step.formula)}</p></div><label>${esc(step.resultLabel)}<input id="calculatedAnswer" type="number" inputmode="decimal" step="any" required placeholder="Your result"></label><button class="primary full">Check my field result</button></form>`;
   $('#answerForm').onsubmit=e=>{e.preventDefault();if(!requireArrival())return;const values=step.inputs.map((_,i)=>$('#reading'+i).value.trim()),result=$('#calculatedAnswer').value.trim();const readings=values.map(Number),number=Number(result);const check=values.some(x=>x==='')||result===''?{ok:false,reason:'empty'}:checkField(step,readings,number);
    const comparison=Number.isFinite(step.measuredDip)?`Your reading is ${readings[0]}°. Our measured tilt was ${step.measuredDip}°. The difference is ${Number(Math.abs(readings[0]-step.measuredDip).toFixed(2))}°. Different readings are fine; you worked out the comparison correctly.`:null;
    const message=check.ok?(comparison||'Your calculation fits your readings.'):check.reason==='empty'?'Fill in the readings and the result first.':check.reason==='reference'?'Count both sides of the tower. The full photo shows 10 complete V frames.':check.reason==='readings'?'Check the readings and units, then try again.':`Using your readings, the result is about ${Number(check.expected.toFixed(2))}. Try that calculation again.`;
    feedback(check.ok,{readings:readings.map((value,i)=>({label:step.inputs[i].label,value,unit:step.inputs[i].unit})),result:number},check.ok,message);
   };
  }else if(step.type==='stereonet'){
   const previous=a.answers.find(answer=>answer.stepId===step.prefillFrom)?.value?.readings?.[0]?.value;
   const startingDip=Number.isFinite(previous)?previous:20;
   controls.innerHTML=`<p class="field-note">${esc(step.convention)}</p><div class="stereonet-legend"><span><i class="reference-line"></i>Our measured reference</span><span><i class="your-line"></i>Your trial plane</span></div><div id="stereonetPlot" class="stereonet-plot"></div><p class="net-caption">Lower hemisphere · Equal-angle net. The arc shows a plane. The dot is its pole, a line at a right angle to the plane.</p><p id="stereonetReadout" class="net-readout" aria-live="polite"></p><form id="stereonetForm" novalidate><div class="net-controls"><div><label for="netDip">Dip in degrees</label><input id="netDip" type="number" inputmode="decimal" min="0" max="90" step="1" value="${startingDip}"><input id="netDipSlider" aria-label="Change dip with the slider" type="range" min="0" max="90" value="${startingDip}"></div><div><label for="netDirection">Dip direction in degrees</label><input id="netDirection" type="number" inputmode="decimal" min="0" max="360" step="1" value="90"><input id="netDirectionSlider" aria-label="Change dip direction with the slider" type="range" min="0" max="360" value="90"></div></div><label for="poleQuestion">As dip increases, where does the pole move?</label><select id="poleQuestion"><option value="">Choose what you noticed</option><option value="centre">Towards the centre</option><option value="rim">Towards the rim</option><option value="same">It stays in the same place</option></select><button class="primary full">Check my stereonet</button></form>`;
   function drawNet(){const dip=Number($('#netDip').value),direction=Number($('#netDirection').value);if(![dip,direction].every(Number.isFinite)||$('#netDip').value===''||$('#netDirection').value===''||dip<0||dip>90||direction<0||direction>360){$('#stereonetReadout').textContent='Use a dip from 0° to 90° and a direction from 0° to 360°.';return;}$('#stereonetPlot').innerHTML=stereonetSVG(direction,dip,step.dipDirection,step.dip);$('#stereonetReadout').textContent=`Your trial: strike ${Number(strikeFromDipDirection(direction).toFixed(1))}° · dip ${dip}° · dip direction ${direction}°`;}
   for(const name of ['Dip','Direction']){const number=$('#net'+name),slider=$('#net'+name+'Slider');number.oninput=()=>{slider.value=number.value;drawNet();};slider.oninput=()=>{number.value=slider.value;drawNet();};}drawNet();
   $('#stereonetForm').onsubmit=e=>{e.preventDefault();if(!requireArrival())return;const dipRaw=$('#netDip').value.trim(),directionRaw=$('#netDirection').value.trim();const value={dip:dipRaw===''?NaN:Number(dipRaw),direction:directionRaw===''?NaN:Number(directionRaw),pole:$('#poleQuestion').value};const check=checkStereonet(step,value);feedback(check.ok,value,check.ok,check.ok?'Your plane matches the measured reference. Its pole moves towards the rim as dip increases.':check.reason==='readings'?'Check the dip and direction ranges, then try again.':check.reason==='orientation'?'Match the measured reference: dip 36° towards 276°. Adjust the purple arc until it follows the green one.':'The plane matches. Now increase dip and watch the purple dot. Which way does it move?');};
  }else if(step.type==='number'){
   controls.innerHTML='<form id="answerForm" novalidate><label>Your answer'+(step.unit?' ('+esc(step.unit)+')':'')+'<input id="numberAnswer" type="number" inputmode="decimal" step="any" required placeholder="Enter your answer"></label><button class="primary full">Check my answer</button></form>';
   $('#answerForm').onsubmit=e=>{e.preventDefault();if(!requireArrival())return;const raw=$('#numberAnswer').value.trim(),value=Number(raw),ok=raw!==''&&checkNumber(step,value);feedback(ok,{number:value},ok,ok?'That adds up.':'Not quite. Check the numbers and try again.');};
  }else if(step.type==='hotspot'){
   controls.innerHTML='<p class="tap-tip">Tap the part of the photo that matches the clue.</p><button id="keyboardTarget" class="quiet full">Use a keyboard pointer</button><div id="keyboardHelp" hidden><p class="muted">Use the arrow keys to move the pointer, then press Enter.</p></div>';
   const target=$('#taskPhoto');let pointer={x:50,y:50};
   function pick(x,y){if(!requireArrival())return;const ok=hitTarget(step,x,y);feedback(ok,{point:{x,y}},ok,ok?'You spotted the feature.':'Look a little closer. Try the hint and tap again.');}
   target.onclick=e=>{const r=target.getBoundingClientRect();pick((e.clientX-r.left)/r.width*100,(e.clientY-r.top)/r.height*100);};
   $('#keyboardTarget').onclick=()=>{const button=$('#keyboardTarget');button.hidden=true;$('#keyboardHelp').hidden=false;target.tabIndex=0;target.setAttribute('role','button');target.setAttribute('aria-label','Image pointer. Arrow keys move. Enter checks.');target.insertAdjacentHTML('beforeend','<span class="image-pointer" aria-hidden="true"></span>');const marker=target.querySelector('.image-pointer');function draw(){marker.style.left=pointer.x+'%';marker.style.top=pointer.y+'%';}draw();target.focus();target.onkeydown=e=>{if(['ArrowLeft','ArrowRight','ArrowUp','ArrowDown','Enter'].includes(e.key))e.preventDefault();if(e.key==='ArrowLeft')pointer.x=Math.max(0,pointer.x-2);if(e.key==='ArrowRight')pointer.x=Math.min(100,pointer.x+2);if(e.key==='ArrowUp')pointer.y=Math.max(0,pointer.y-2);if(e.key==='ArrowDown')pointer.y=Math.min(100,pointer.y+2);if(e.key==='Enter')pick(pointer.x,pointer.y);draw();};};
  }else{
   controls.innerHTML='<form id="answerForm" novalidate><label>Your field note<textarea id="fieldNote" rows="4" placeholder="Describe what you saw in one or two sentences."></textarea></label><p class="muted">This is your observation. The app saves it for your journal, rather than checking it as a right or wrong diagnosis.</p><button class="primary full">Save my observation</button></form>';
   $('#answerForm').onsubmit=e=>{e.preventDefault();if(!requireArrival())return;const value=$('#fieldNote').value.trim(),ok=value.length>=20;feedback(ok,{note:value},ok,ok?'Your observation is in the journal.':'Add a little more detail. One full sentence is enough.');};
  }
  $('#hintButton').onclick=()=>{$('#hintText').hidden=false;$('#hintText').textContent=human(step.hint||'Use the photo to check the shape. Separate what you see from what you think it means.');$('#hintButton').hidden=true;};
  $('#missionDialog').scrollTop=0;
 }
 function feedback(ok,value,canContinue,message){
  const a=session,step=a.station.steps[a.index];const attempt=a.attempts[step.id]||0;a.attempts[step.id]=attempt+1;
  const lesson=step.type==='stereonet'||Number.isFinite(step.measuredDip)||attempt===0?step.lesson:a.station.steps[(a.index+attempt)%a.station.steps.length].lesson;
  const reveal=canContinue&&step.measurementReveal;
  const measuredComparison=reveal&&Number.isFinite(step.measuredDip)&&value.readings?.length?`<p class="reading-comparison"><b>Your reading: ${esc(value.readings[0].value)}°</b><br>Our measured tilt: ${step.measuredDip}°<br>Difference: ${esc(value.result)}°</p>`:'';
  const measurement=reveal?`<section class="measurement-reveal"><span class="eyebrow">YOUR FIELD RECORD</span><h4>${esc(reveal.title)}</h4>${measuredComparison}<figure><img src="${esc(reveal.image)}" alt="${esc(reveal.alt)}" loading="lazy"><figcaption>Your original screenshot</figcaption></figure><dl>${reveal.items.map(item=>`<div><dt>${esc(item.label)}</dt><dd>${esc(item.text)}</dd></div>`).join('')}</dl></section>`:'';
  $('#answerFeedback').innerHTML=`<section class="answer-feedback ${ok?'success':'retry'}"><div class="feedback-status">${ok?'✓ Nice work':'Let’s learn from this'}</div><p class="answer-message">${esc(human(message))}</p><div class="geology-bite"><span class="eyebrow">A LITTLE GEOLOGY</span><h4>${esc(human(lesson.title))}</h4><p>${esc(human(lesson.text))}</p></div></section>${measurement}${canContinue?'<button id="continueButton" class="primary full">'+(a.index===a.station.steps.length-1?'Collect my discovery':'Continue')+'</button>':''}`;
  if(canContinue){
   a.answers[a.index]={stepId:step.id,title:step.title,type:step.type,correct:ok,attempts:attempt+1,value};
   $('#answerControls').querySelectorAll('button,input,textarea,select').forEach(el=>el.disabled=true);const image=$('#taskPhoto');if(image){image.onclick=null;image.onkeydown=null;}$('#hintButton').hidden=true;
   $('#continueButton').onclick=()=>{a.index++;renderStep();};
  }
  $('#answerFeedback').scrollIntoView({block:'nearest',behavior:window.matchMedia('(prefers-reduced-motion: reduce)').matches?'auto':'smooth'});
 }
 function finishLevel(){
  if(!requireArrival())return;const a=session,record=completeRecord(a,Date.now(),{demo:demoMode});progress[a.station.id]=record;
  try{saveProgress(storage,progress);}catch{toast('This browser could not save your progress. Keep this tab open for now.');}
  renderTrail();$('#missionStage').textContent='DISCOVERY COMPLETE';
  $('#missionBody').innerHTML=`<div class="reward-card"><div class="reward-mark" aria-hidden="true">✦</div><span class="eyebrow">YOU FOLLOWED THE EVIDENCE</span><h3>${esc(a.station.title)}</h3><div class="points-earned">+${record.xp} points</div><p>You made an observation, worked out a result, and learned something new.</p><div class="reward-lesson"><b>${esc(a.station.steps[0].lesson.title)}</b><p>${esc(a.station.steps[0].lesson.text)}</p></div></div><button id="backToTrail" class="primary full">Find my next stop</button><button id="seeJournal" class="quiet full">See my field journal</button>`;
  $('#backToTrail').onclick=()=>{const next=stations[stations.indexOf(a.station)+1];$('#missionDialog').close();if(next){map?.focus(next);const card=[...document.querySelectorAll('[data-station]')].find(el=>el.dataset.station===next.id);card?.scrollIntoView({block:'center',behavior:window.matchMedia('(prefers-reduced-motion: reduce)').matches?'auto':'smooth'});card?.focus({preventScroll:true});}};$('#seeJournal').onclick=()=>{$('#missionDialog').close();openJournal();};$('#missionDialog').scrollTop=0;
 }
 function openJournal(){
  const found=stations.filter(s=>progress[s.id]);
  $('#journalBody').innerHTML=found.length?found.map(s=>{const record=progress[s.id];return `<article class="journal-entry"><span class="eyebrow">DISCOVERY ${stations.indexOf(s)+1}</span><h3>${esc(s.title)}</h3><b>${esc(s.featureLabel)}</b><p>${esc(s.steps[0].lesson.text)}</p>${(record.answers||[]).filter(a=>['field','fieldnote','stereonet'].includes(a.type)).map(a=>`<div class="journal-note"><strong>${esc(a.title)}</strong><p>${a.type==='fieldnote'?esc(a.value.note):a.type==='stereonet'?esc('Dip: '+a.value.dip+'°; dip direction: '+a.value.direction+'°; pole moves towards the rim as dip increases.'):esc(a.value.readings.map(r=>r.label+': '+r.value+' '+r.unit).join('; ')+'; result: '+a.value.result)}</p></div>`).join('')}</article>`;}).join(''):'<div class="empty-journal"><span>◈</span><h3>Your first page is waiting.</h3><p>Complete a stop to collect your lesson and field notes here.</p></div>';
  $('#journalDialog').showModal();
 }
 document.querySelectorAll('[data-close]').forEach(button=>button.onclick=()=>$('#'+button.dataset.close).close());
 $('#demoButton').onclick=()=>{demoMode=!demoMode;$('#demoButton').textContent=demoMode?'Leave demo mode':'Presenter demo';$('#demoButton').setAttribute('aria-pressed',String(demoMode));toast(demoMode?'Demo mode is on. Location checks are skipped.':'Demo mode is off. Visit each stop to play.');};
 $('#helpButton').onclick=()=>$('#helpDialog').showModal();$('#journalButton').onclick=openJournal;
 $('#missionDialog').addEventListener('close',()=>{session=null;});
 try{
  const response=await fetch('stations.json');if(!response.ok)throw Error('Could not load the trail');
  const data=await response.json();stations=validateStations(data.stations);map=createCampusMap(openStation);renderTrail();
  $('#showAll').onclick=()=>map.showAll();$('#campusView').onclick=()=>map.showAll();$('#zoomIn').onclick=()=>map.zoom(1);$('#zoomOut').onclick=()=>map.zoom(-1);
 }catch(error){$('#stationList').innerHTML='<div class="load-error"><h3>The trail could not load.</h3><p>Check your connection and reload the page.</p><button id="reloadPage" class="primary">Try again</button></div>';$('#reloadPage').onclick=()=>location.reload();}
 return {openStation};
}
