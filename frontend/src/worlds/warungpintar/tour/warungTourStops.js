import { warungPintarWorldContent as content } from '../warungPintarWorldContent';
import { KIOSKS, SOURCES, L, local } from '../sim/layout';
const positions=[null,[KIOSKS[3].counter.x,1,KIOSKS[3].counter.z],[-3.5,1.6,2.5],[SOURCES.GUDANG.x,2,SOURCES.GUDANG.z],[0,1,0],[KIOSKS[3].delivery.x,.7,KIOSKS[3].delivery.z],[L.planner.x,1,L.planner.z]];
const images=['overview','delivery','order','overview','overview','delivery','order'];
const focus=[[50,39],[44,36],[43,39],[67,26],[58,40],[60,38],[68,32]];
export const warungTourStops=content.stops.map((s,i)=>({...s,cameraPose:s.id,anchor:positions[i],beacon:['none','area','ring','area','path','ring','tracer'][i],hint:['order','route','delivery'].includes(s.id)?s.id:null,mobileImage:images[i],mobileFocus:focus[i]}));
export function targetPosition(sim,step,selection){
  if(selection){const entity=selection.kind==='kiosk'?sim.kiosks[selection.id]:selection.kind==='vehicle'?sim.vehicles[selection.id]:sim.agents[selection.id];return entity?[entity.x,selection.kind==='kiosk'?1.7:1.05,entity.z]:null;}
  if(step?.id==='route'){const v=sim.vehicles.find(v=>v.kind==='van'&&v.job&&v.speed>.01)||sim.vehicles.find(v=>v.kind==='van'&&v.job);if(v)return [v.x,.9,v.z];}
  if(step?.id==='delivery'){const v=sim.vehicles.find(v=>v.state==='UNLOADING'&&v.job?.jobs.some(j=>j.kiosk===3));if(v){const a=sim.agents[16+v.id];return [a.x,.7,a.z];}}
  if(step?.id==='order'){const p=local(sim.kiosks[sim.visitor?.type==='restock'?sim.visitor.kiosk:1],.5,1.45);return [p.x,1.45,p.z];}
  return step?.anchor||null;
}
export const exploreZones=[...warungTourStops.slice(1),{id:'bench',short:content.inspect.bench,title:content.inspect.bench,body:content.inspect.benchBody,cameraPose:'street',anchor:[L.bench.x,.9,L.bench.z],beacon:'ring',mobileImage:'delivery',mobileFocus:[36,45]}];
