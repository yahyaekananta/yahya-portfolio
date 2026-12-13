import * as THREE from 'three';
import { PAL } from '../palette';
import { parts,clay,mesh,rbox,box,ball,glow,pool,blob } from './kit';
const H=Math.PI/2;
let wheelGeo;
function wheel(){if(!wheelGeo)wheelGeo=parts().add(new THREE.CylinderGeometry(.16,.16,.11,14),PAL.tyre,0,0,0,0,0,H).add(new THREE.CylinderGeometry(.085,.085,.118,12),PAL.band,0,0,0,0,0,H).add(new THREE.CylinderGeometry(.035,.035,.125,8),PAL.trim,0,0,0,0,0,H).geometry();return wheelGeo;}
export function createVan(){
  const root=new THREE.Group(),body=new THREE.Group();root.add(body);const p=parts();
  p.add(rbox(.85,.15,1.7,.07,2),PAL.band,0,.31,0);
  // Hollow cargo shell with rear opening; cab has a sloping hood and rounded pillars.
  for(const s of [-1,1]){p.add(rbox(.09,.62,1.12,.045,2),PAL.van,s*.38,.66,-.24);p.add(rbox(.055,.38,.065,.025),PAL.van,s*.375,.78,.55,.2);p.add(rbox(.12,.065,.47,.03),PAL.band,s*.4,.38,.5);p.add(rbox(.07,.12,.045,.022),PAL.trim,s*.485,.74,.53);p.add(rbox(.12,.025,.03,.01),PAL.band,s*.38,.63,.25);}
  p.add(rbox(.85,.12,1.25,.06,3),PAL.van,0,.99,-.16);p.add(rbox(.85,.12,.47,.06,3),PAL.van,0,.99,.4);p.add(rbox(.84,.37,.6,.09,3),PAL.van,0,.49,.53);
  p.add(rbox(.82,.08,.37,.04,2),PAL.van,0,.69,.62,.22);p.add(rbox(.85,.11,.12,.05),PAL.band,0,.3,.83);p.add(rbox(.8,.09,.08,.035),PAL.band,0,.28,-.84);
  p.add(rbox(.63,.055,1.06,.02),PAL.wood,0,.39,-.28);
  for(let i=0;i<3;i++)p.add(rbox(.3,.018,.02,.008),PAL.glass,0,.47+i*.043,.841);
  body.add(p.mesh());
  const glassMat=clay(PAL.glass).clone();glassMat.roughness=.38;glassMat.transparent=true;glassMat.opacity=.66;glassMat.depthWrite=false;
  body.add(mesh(rbox(.73,.31,.018,.045,2),glassMat,0,.82,.61,-.2));body.children[body.children.length-1].rotation.x=.22;
  for(const s of [-1,1])body.add(mesh(rbox(.018,.28,.3,.04),glassMat,s*.4,.81,.42));
  const doors=[];for(const s of [-1,1]){const pivot=new THREE.Group();pivot.position.set(s*.4,.67,-.82);const door=parts().add(rbox(.4,.55,.06,.035,2),PAL.van,-s*.2,0,0).add(rbox(.13,.16,.02,.025),PAL.glass,-s*.2,.12,-.04).add(rbox(.028,.08,.023,.009),PAL.band,-s*.32,-.08,-.045);pivot.add(door.mesh());body.add(pivot);doors.push(pivot);}
  const wheels=[];for(const x of [-.4,.4])for(const z of [-.55,.53]){const steer=new THREE.Group();steer.position.set(x,.16,z);const w=mesh(wheel(),clay('#ffffff',{vertexColors:true}));steer.add(w);root.add(steer);wheels.push({steer,w,front:z>0});}
  const headlights=parts();for(const s of [-1,1])headlights.add(new THREE.CylinderGeometry(.055,.055,.018,12),PAL.lamp,s*.29,.48,.847,H);
  const headMat=glow(PAL.lamp,1.9,false),head=headlights.mesh(headMat);head.castShadow=false;body.add(head);
  const tails=[];for(const s of [-1,1]){const t=mesh(rbox(.055,.15,.025,.023),glow(PAL.shop,.6,false),s*.38,.54,-.856);t.castShadow=false;body.add(t);tails.push(t);}
  const spill=pool(PAL.lamp,1.2,2.1,.4);spill.position.set(0,.025,1.55);root.add(spill);const shade=blob(1.5,2.35,.5);shade.position.y=.01;root.add(shade);
  return {root,body,wheels,doors,headMat,spill,tails,bike:false};
}
export function createMotorbike(bicycle=false){
  const root=new THREE.Group(),body=new THREE.Group();root.add(body);const p=parts();
  p.add(rbox(.33,.26,.53,.1,2),PAL.bike,0,.32,-.1);p.add(rbox(.35,.08,.48,.04),PAL.glass,0,.54,-.15);
  if(!bicycle){p.add(rbox(.31,.32,.14,.07,2),PAL.panel,0,.49,.27,-.3);p.add(rbox(.38,.06,.32,.025),PAL.band,0,.4,-.45);p.add(rbox(.39,.34,.36,.06,2),PAL.backpack,0,.65,-.45);p.add(rbox(.4,.06,.37,.03),PAL.wood,0,.83,-.45);}
  for(const s of [-1,1]){p.add(new THREE.CylinderGeometry(.018,.018,.48,6),PAL.band,s*.1,.35,.38,-.22);p.add(rbox(.13,.027,.04,.012),PAL.glass,s*.15,.73,.3);}
  p.add(new THREE.CylinderGeometry(.025,.025,.35,8),PAL.band,0,.71,.3,0,0,H);body.add(p.mesh());
  const wheels=[-.4,.4].map(z=>{const steer=new THREE.Group();steer.position.set(0,.16,z);const w=mesh(wheel().clone().scale(.7,1,1),clay('#ffffff',{vertexColors:true}));steer.add(w);root.add(steer);return {steer,w,front:z>0};});
  const headMat=glow(PAL.lamp,1.8,false);body.add(mesh(new THREE.CylinderGeometry(.07,.07,.04,12).rotateX(H),headMat,0,.66,.35));const spill=pool(PAL.lamp,.8,1.5,.35);spill.position.set(0,.02,1.05);root.add(spill);
  const sh=blob(.9,1.7,.5);sh.position.y=.01;root.add(sh);return {root,body,wheels,doors:[],headMat,spill,tails:[],bike:true};
}
export function updateVehicle(r,v,time,dt){r.root.position.set(v.x,.025,v.z);r.root.rotation.y=v.yaw;
  r.body.rotation.z=THREE.MathUtils.damp(r.body.rotation.z,Math.max(-.035,Math.min(.035,-v.curv*v.speed*.02))*(r.bike?3:1),8,dt);
  r.body.rotation.x=THREE.MathUtils.damp(r.body.rotation.x,Math.max(-.026,Math.min(.026,-v.accel*.015)),8,dt);
  r.wheels.forEach(({steer,w,front})=>{w.rotation.x=v.dist/.16;if(front)steer.rotation.y=Math.max(-.35,Math.min(.35,v.curv*.4));});
  r.doors.forEach((d,i)=>{d.rotation.y=THREE.MathUtils.damp(d.rotation.y,(i?1:-1)*v.door*1.75,8,dt);});
  const driving=v.speed>.02;r.headMat.color.set(PAL.lamp).multiplyScalar(driving?1.8:.5);r.spill.material.opacity=driving?.4:.08;
  for(const m of r.tails)m.material.color.set(PAL.shop).multiplyScalar(time-v.brakeAt<.6?2:.4);
}
