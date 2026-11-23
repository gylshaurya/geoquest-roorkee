import { CAMPUS_OUTLINE } from './campus.js';
const TILE_URL='https://server.arcgisonline.com/ArcGIS/rest/services/World_Imagery/MapServer/tile/{z}/{y}/{x}';
export function createCampusMap(onSelect){
 const L=window.L,bounds=L.latLngBounds(CAMPUS_OUTLINE),options={zoomControl:false,attributionControl:false,zoomSnap:.25,zoomDelta:1,maxZoom:22,zoomAnimation:false,fadeAnimation:false,markerZoomAnimation:false};
 const base=L.map('map',{...options,maxBounds:bounds.pad(.6),maxBoundsViscosity:.6,wheelPxPerZoomLevel:24,wheelDebounceTime:16,keyboardPanDelta:160,inertiaDeceleration:1500,bounceAtZoomLimits:false});
 const focus=L.map('mapFocus',{...options,dragging:false,touchZoom:false,doubleClickZoom:false,scrollWheelZoom:false,boxZoom:false,keyboard:false});
 const tiles={maxNativeZoom:18,maxZoom:22,noWrap:true,updateWhenIdle:false,keepBuffer:3};L.tileLayer(TILE_URL,tiles).addTo(base);L.tileLayer(TILE_URL,tiles).addTo(focus);
 L.polygon(CAMPUS_OUTLINE,{color:'#b9d88b',weight:2,opacity:.85,fill:false,interactive:false,lineJoin:'round',lineCap:'round'}).addTo(base);
 const baseMarkers=L.layerGroup().addTo(base),focusMarkers=L.layerGroup().addTo(focus),canvas=document.createElement('canvas');let frame=0,ready=false;
 function update(){
  frame=0;if(!ready)return;const size=base.getSize();focus.setView(base.getCenter(),base.getZoom(),{animate:false});
  if(canvas.width!==size.x||canvas.height!==size.y){canvas.width=size.x;canvas.height=size.y;}
  const ctx=canvas.getContext('2d');ctx.clearRect(0,0,size.x,size.y);ctx.save();ctx.filter='blur(14px)';ctx.fillStyle='#fff';ctx.beginPath();
  CAMPUS_OUTLINE.forEach((latlng,i)=>{const p=base.latLngToContainerPoint(latlng);if(i===0)ctx.moveTo(p.x,p.y);else ctx.lineTo(p.x,p.y);});ctx.closePath();ctx.fill();ctx.restore();
  const mask=`url("${canvas.toDataURL()}")`,element=document.getElementById('mapFocus');element.style.maskImage=mask;element.style.webkitMaskImage=mask;
  document.getElementById('zoomIn').disabled=base.getZoom()>=22;document.getElementById('zoomOut').disabled=base.getZoom()<=base.getMinZoom();document.getElementById('zoomNote').hidden=base.getZoom()<=18;
 }
 function schedule(){if(!frame)frame=requestAnimationFrame(update);}
 function showAll(){base.invalidateSize();focus.invalidateSize();base.setMinZoom(0);const z=base.getBoundsZoom(bounds,false,[25,25]);base.setMinZoom(z);base.fitBounds(bounds,{padding:[25,25],animate:false});ready=true;update();}
 base.on('move zoom resize',schedule);showAll();
 const observer=new ResizeObserver(()=>{base.invalidateSize();focus.invalidateSize();schedule();});observer.observe(document.getElementById('map'));
 function setStations(stations,progress){baseMarkers.clearLayers();focusMarkers.clearLayers();stations.forEach((station,i)=>{const done=!!progress[station.id],icon=L.divIcon({className:'field-marker',html:`<span class="map-pin ${done?'complete':''}"><b>${done?'✓':i+1}</b></span>`,iconSize:[38,38],iconAnchor:[19,38]});L.marker([station.lat,station.lng],{icon,keyboard:true,title:station.title,alt:station.title}).addTo(baseMarkers).on('click',()=>onSelect(station));L.marker([station.lat,station.lng],{icon,interactive:false,keyboard:false,alt:''}).addTo(focusMarkers);});}
 return {setStations,showAll,focus:station=>{base.setView([station.lat,station.lng],Math.max(base.getZoom(),18),{animate:false});schedule();},zoom:delta=>{base.setZoom(Math.max(base.getMinZoom(),Math.min(22,base.getZoom()+delta)));schedule();}};
}
