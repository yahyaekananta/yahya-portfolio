import * as THREE from 'three';
import { PAL } from '../palette';
import { parts,clay,rbox,ball as sphere,lathe,mesh,glow,blob,fabric } from '../scene/kit';
const ball=(r,w=10,h=6)=>sphere(r,Math.min(w,10),Math.min(h,6));
const H=Math.PI/2;
export const OUTFITS=[
  {hat:'hijab',hatColor:PAL.hijab,top:PAL.shirt,apron:PAL.dark},
  {hat:'peci',top:PAL.grey,apron:PAL.dark},
  {hat:'peci',top:PAL.shirt,apron:PAL.brownApron},
  {hat:'peci',top:PAL.shirt,apron:PAL.redApron},
  {hat:'crop',top:PAL.olive,apron:PAL.brownApron},
  {hat:'peci',top:PAL.indigo,apron:PAL.dark,batik:true},
  {hat:'peci',top:PAL.brown,batik:true,sarong:true},
  {hat:'peci',top:PAL.navy,jacket:true},
  {hat:'crop',hatColor:PAL.hair,top:PAL.shirt,sarong:true},
  {hat:'hijab',hatColor:PAL.hijabBrown,top:PAL.brownApron},
  {hat:'hood',hatColor:PAL.navy,top:PAL.navy,jacket:true},
  {hat:'peci',top:PAL.shirt,vest:PAL.brown},
  {hat:'peci',top:PAL.shirt,vest:PAL.brown},
  {hat:'cap',top:PAL.dark,vest:PAL.dark,trim:true},
  {hat:'crop',top:PAL.dark,jacket:true,badge:true},
  {hat:'cap',top:PAL.navy,badge:true,backpack:true},
  {hat:'helmet',hatColor:PAL.helmet,top:PAL.jacket,jacket:true},
  {hat:'helmet',hatColor:PAL.helmet,top:PAL.navy,jacket:true,backpack:true},
  {hat:'helmet',hatColor:PAL.helmet,top:PAL.olive,jacket:true},
  {hat:'full',hatColor:PAL.helmetNavy,top:PAL.navy,jacket:true,backpack:true},
  {hat:'full',hatColor:PAL.helmetNavy,top:PAL.navy,jacket:true,backpack:true},
];
export function createFigure(id){
  const o=OUTFITS[id],skin=PAL.skin[id%5],root=new THREE.Group(),body=new THREE.Group();root.add(body);
  const mat=clay('#ffffff',{vertexColors:true}).clone();
  const torso=new THREE.Group();torso.position.y=.4;body.add(torso);
  const tp=parts().add(lathe([[0,0],[.13,0],[.17,.05],[.15,.2],[.19,.32],[.155,.39],[.06,.42],[0,.42]]).scale(1,1,.8),o.top).add(new THREE.CylinderGeometry(.055,.06,.06,10),skin,0,.43,0);
  for(const s of [-1,1])tp.add(rbox(.065,.09,.025,.016),o.apron?PAL.shirt:o.top,s*.055,.355,.14,0,0,s*.42);
  if(o.jacket){tp.add(rbox(.014,.28,.016,.006),PAL.trim,0,.18,.145);for(const s of [-1,1])tp.add(rbox(.075,.065,.02,.012),PAL.trim,s*.1,.13,.138);}
  if(o.vest){tp.add(rbox(.105,.27,.05,.035),o.vest,-.1,.21,.105);tp.add(rbox(.105,.27,.05,.035),o.vest,.1,.21,.105);if(o.trim)tp.add(rbox(.32,.025,.03,.01),PAL.yellow,0,.15,.14);}
  if(o.apron){tp.add(rbox(.2,.24,.045,.035),o.apron,0,.25,.145);tp.add(lathe([[.162,-.02],[.172,.03],[.17,.16],[.15,.23]]).scale(1,1,.86),o.apron,0,0,0);for(const s of [-1,1])tp.add(rbox(.02,.18,.025,.01),o.apron,s*.09,.37,.115,0,0,-s*.2);tp.add(rbox(.08,.065,.018,.01),PAL.wood,0,.12,.167);}
  if(o.badge){tp.add(new THREE.TorusGeometry(.085,.009,4,14).scale(1,1.3,1),PAL.yellow,0,.31,.105);tp.add(rbox(.06,.08,.018,.012),PAL.shirt,0,.2,.15);}
  if(o.backpack){tp.add(rbox(.29,.31,.14,.06,2),PAL.backpack,0,.2,-.21);tp.add(rbox(.3,.09,.15,.04),PAL.wood,0,.31,-.22);for(const s of [-1,1])tp.add(rbox(.035,.3,.025,.015),PAL.backpack,s*.135,.24,.12);}
  const torsoMesh=tp.mesh(mat);torso.add(torsoMesh);
  if(o.batik){const shirt=mesh(lathe([[.151,.06],[.154,.2],[.181,.31],[.154,.36]]).scale(1,1,.82),fabric(o.top,'batik'),0,0,0);torso.add(shirt);}
  let skirt=null;if(o.sarong){skirt=mesh(lathe([[.17,0],[.172,.05],[.18,.33],[.15,.38]]).scale(1,1,.9),fabric(PAL.sarong,'check'),0,.075,0);body.add(skirt);}
  const legs=[-1,1].map(s=>{const p=new THREE.Group();p.position.set(s*.09,.4,0);p.add(parts().add(new THREE.CapsuleGeometry(.062,.2,2,6),PAL.navy,0,-.16).add(ball(.09,10,6).scale(.83,.6,1.3),PAL.wood,0,-.34,.035).mesh(mat));body.add(p);return p;});
  const arms=[-1,1].map(s=>{const p=new THREE.Group();p.position.set(s*.21,.33,0);p.add(parts().add(ball(.065,10,6),o.top).add(new THREE.CapsuleGeometry(.053,.1,2,6),o.top,0,-.085).mesh(mat));
    const fore=new THREE.Group();fore.position.y=-.17;fore.add(parts().add(new THREE.CapsuleGeometry(.048,.09,2,6),o.top,0,-.065).add(new THREE.CylinderGeometry(.055,.055,.027,8),o.jacket?PAL.trim:o.top,0,-.12).add(ball(.056,8,6),skin,0,-.18).add(ball(.024,6,4),skin,-s*.025,-.167,.04).mesh(mat));p.add(fore);torso.add(p);return {pivot:p,fore};});
  const head=new THREE.Group();head.position.y=.54;head.scale.setScalar(1.2);torso.add(head);const hp=parts().add(ball(.167,18,12).scale(1,1.08,.96),skin);
  if(o.hat==='peci'){hp.add(lathe([[.15,.025],[.17,.04],[.165,.17],[.15,.19],[0,.19]]),PAL.peci);}
  else if(o.hat==='helmet'||o.hat==='full'){
    hp.add(new THREE.SphereGeometry(.192,12,6,0,Math.PI*2,0,H+.3),o.hatColor,0,.018,0);hp.add(rbox(.24,.025,.115,.012),o.hatColor,0,.055,.15);
    if(o.hat==='full'){hp.add(ball(.18,16,8).scale(1,.44,.55),PAL.glass,0,.02,.095);hp.add(rbox(.22,.075,.09,.032),o.hatColor,0,-.11,.11);}
    for(const s of [-1,1])hp.add(ball(.04,8,5).scale(.6,1,1),PAL.glass,s*.17,-.065,.01);
  }else if(o.hat==='hijab'||o.hat==='hood'){
    hp.add(new THREE.SphereGeometry(.18,12,6,0,Math.PI*2,0,2.4),o.hatColor,0,.015,-.045);
    hp.add(lathe([[.1,-.12],[.22,-.24],[.225,-.3],[.16,-.3]]).scale(1,1,.75),o.hatColor,0,0,-.04);
    hp.add(ball(.15,16,10).scale(.86,1.03,.7),skin,0,-.005,.075);
  }else{
    hp.add(new THREE.SphereGeometry(.175,12,6,0,Math.PI*2,0,1.25).rotateX(-.3),o.hatColor||PAL.peci);
    if(o.hat==='cap')hp.add(rbox(.23,.025,.18,.012),PAL.navy,0,.075,.13,.15);
  }
  head.add(hp.mesh(mat));
  const phone=new THREE.Group();phone.add(mesh(rbox(.085,.145,.018,.015),clay(PAL.glass)));phone.add(mesh(rbox(.065,.107,.006,.009),glow(PAL.yellow,1.4),0,0,.012));phone.position.set(.03,-.21,.04);phone.rotation.x=-.3;arms[0].fore.add(phone);
  const tablet=id===14||id===15;if(tablet)phone.scale.set(2.1,1.3,1);if(id===13)phone.scale.set(1.1,.8,1.8);
  const bag=parts().add(rbox(.2,.27,.12,.025),PAL.bag,0,-.17,0).add(new THREE.TorusGeometry(.047,.009,4,10),PAL.wood,0,0,0).mesh(mat);bag.position.set(0,-.21,0);arms[1].fore.add(bag);bag.visible=false;
  const shade=blob(.65,.65,.5);shade.material=shade.material.clone();shade.position.y=.012;root.add(shade);
  return {root,body,torso,head,legs,arms,phone,bag,mat,skirt,shade,tablet,id,seat:1,ready:false,pose:{armL:0,armR:0,elL:-.2,elR:-.2,pitch:0,head:0}};
}
export function animateFigure(r,a,time,dt,vehicle){
  const k=1-Math.exp(-Math.min(dt,.1)*12),p=r.pose;let l=0,rr=0,el=-.2,er=-.2,pitch=0,head=0;
  const act=a.pose,t=a.poseT;
  if(['TAP_PHONE','TAP_TABLET','PAY','SCAN'].includes(act)||r.tablet){l=-.45;el=-1.2;rr=-.5;er=-1.1-Math.sin(t*9)*.12;head=.2;}
  if(['HAND_OVER','RESTOCK','TAKE_FROM_SHELF','LIFT','CARRY','PLACE','OPEN_DOORS'].includes(act)){l=rr=-.85;el=er=-.55;pitch=.1;if(act==='RESTOCK'){rr-=Math.sin(t*5)*.3;head=.15;}}
  if(act==='BROWSE'){pitch=.2;rr=-.6;er=-.4;head=.15;}
  if(act==='WAVE'){rr=-1.5;er=-1.5+Math.sin(t*8)*.2;}
  if(act==='NOD')head=Math.sin(t*8)*.22;
  if(act==='SIT_CHAT'){rr=-.6;er=-.6-Math.sin(t*3)*.15;head=Math.sin(t*2)*.1;}
  const seated=a.seated; if(seated){l=rr=-.8;el=er=-.55;}
  for(const [key,target] of Object.entries({armL:l,armR:rr,elL:el,elR:er,pitch,head}))p[key]+=(target-p[key])*k;
  const walking=Math.min(1,a.speed/.5),sw=Math.sin(a.phase),sit=seated||act==='SIT_CHAT';
  r.legs[0].rotation.x=sit?-1.35:sw*.5*walking;r.legs[1].rotation.x=sit?-1.35:-sw*.5*walking;
  r.arms[0].pivot.rotation.set(p.armL-sw*.3*walking,0,-.08);r.arms[1].pivot.rotation.set(p.armR+sw*.3*walking,0,.08);
  r.arms[0].fore.rotation.x=p.elL;r.arms[1].fore.rotation.x=p.elR;
  r.torso.rotation.set(p.pitch,Math.sin(time*.4+a.seed)*.035,sw*.04*walking);r.head.rotation.x=p.head;
  r.torso.scale.y=1+Math.sin(time*1.9+a.seed)*.007;
  r.body.position.y=Math.abs(sw)*.03*walking+(act==='SIT_CHAT'?.15:0);
  r.bag.visible=a.bag;r.phone.visible=['TAP_PHONE','TAP_TABLET','PAY','SCAN'].includes(act)||r.tablet;
  const seatTarget=seated?1:0;r.seat+=(seatTarget-r.seat)*Math.min(1,dt*5);
  const scale=vehicle?.kind==='van'?.55:.9;r.root.scale.setScalar(1.05*(1-r.seat*(1-scale)));
  const y=vehicle?(vehicle.kind==='van'?.25:.33)*r.seat:.03;
  const x=a.x+(seated&&vehicle?Math.cos(a.yaw)*-.13+Math.sin(a.yaw)*.42:0),z=a.z+(seated&&vehicle?-Math.sin(a.yaw)*-.13+Math.cos(a.yaw)*.42:0);
  if(!r.ready){r.root.position.set(x,y,z);r.ready=true;}r.root.position.x+=(x-r.root.position.x)*k;r.root.position.y+=(y-r.root.position.y)*k;r.root.position.z+=(z-r.root.position.z)*k;
  r.root.rotation.y+=Math.atan2(Math.sin(a.yaw-r.root.rotation.y),Math.cos(a.yaw-r.root.rotation.y))*k;
  r.root.visible=a.alpha>.01;r.mat.transparent=a.alpha<.99;r.mat.opacity=a.alpha;r.mat.depthWrite=a.alpha>.99;r.shade.material.opacity=.5*a.alpha;r.shade.visible=!seated;
}
