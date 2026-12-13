import * as THREE from 'three';
import { PAL } from '../palette';
import { parts,clay,mesh,rbox,box,glow,ball,pool,blob,tube,outline,icon,createCrate,plant,frameGeometry } from './kit';
import { bakeStatic } from '../../_shared/builders';
export function createPhone(size=1){
  const root=new THREE.Group();root.add(mesh(rbox(.58,1.08,.12,.13,3),clay(PAL.roof),0,.6));
  root.add(tube(outline(.57,1.07,.12,.6,.075),.024,PAL.glow,2.1,true));
  root.add(mesh(rbox(.17,.026,.018,.01),glow(PAL.glow,2),0,1.04,.075));root.add(mesh(rbox(.15,.026,.018,.01),glow(PAL.glow,1.7),0,.17,.075));
  const glyph=icon('store',.29);glyph.position.set(0,.64,.08);root.add(glyph);root.scale.setScalar(size);return root;
}
export function createGauge(){const root=new THREE.Group();root.add(mesh(new THREE.CylinderGeometry(.44,.44,.1,40).rotateX(Math.PI/2),clay(PAL.roof),0,0,0));
  root.add(mesh(new THREE.TorusGeometry(.42,.035,8,48),glow(PAL.glow,2.1)));
  root.add(mesh(new THREE.TorusGeometry(.34,.017,6,12,Math.PI*.35).rotateZ(Math.PI*.73),glow(PAL.low,1.3),0,0,.06));
  for(let i=0;i<6;i++){const a=(.17+i*.135)*Math.PI*2;const tick=mesh(rbox(.025,.065,.028,.012),glow(PAL.yellow,1.6),Math.sin(a)*.32,Math.cos(a)*.32,.07);tick.rotation.z=-a;root.add(tick);}
  const needle=new THREE.Group();needle.position.z=.09;needle.add(mesh(rbox(.038,.3,.03,.015),glow(PAL.glow,2.2),0,.13));needle.add(mesh(ball(.065),glow(PAL.yellow,2)));root.add(needle);return {root,needle};
}
const goodsGeometry=()=>{const p=parts();for(let i=0;i<4;i++){const x=(i%2-.5)*.12,z=(Math.floor(i/2)-.5)*.11;const h=.17+(i%3)*.03;
  if(i===3){p.add(new THREE.CylinderGeometry(.034,.04,.16,8),PAL.goods[5],x,.08,z);p.add(rbox(.045,.035,.045,.012),PAL.goods[3],x,.17,z);}else{p.add(rbox(.095,h,.09,.016),PAL.goods[i],x,h/2,z);p.add(box(.098,h*.18,.005),PAL.goods[(i+2)%6],x,h*.55,z+.047);}}
  return p.geometry();};
let goodsGeo;
export function createKiosk(spec,large=false){
  const root=new THREE.Group(),shell=new THREE.Group();root.add(shell);const w=large?2.15:1.65,h=large?2.05:1.75,d=large?1.65:1.35;
  const p=parts();p.add(rbox(w+.2,.16,d+.25,.09,2),PAL.trim,0,.08,0);
  // Open front: walls and pilasters, not a box with a picture pasted on it.
  p.add(rbox(w,h,.16,.08,2),PAL.kiosk,0,h/2+.16,-d/2+.06);
  for(const s of [-1,1]){p.add(rbox(.17,h,d,.08,2),PAL.kiosk,s*(w/2-.07),h/2+.16,0);p.add(rbox(.11,h-.1,.1,.045),PAL.trim,s*(w/2-.18),h/2+.16,d/2+.015);}
  p.add(rbox(w+.23,.32,d+.24,.14,3),PAL.roof,0,h+.22,0);
  for(const s of [-1,1]){p.add(rbox(.09,.1,d+.2,.045,2),PAL.trim,s*(w/2+.07),h+.37,0);p.add(rbox(w+.13,.1,.09,.045,2),PAL.trim,0,h+.37,s*(d/2+.07));}
  p.add(rbox(w-.22,.055,d-.25,.025),PAL.roof,0,h+.34,0);
  const shelfY=[.4,.82,1.24];for(const y of shelfY)p.add(rbox(w-.27,.055,.59,.025),PAL.wood,0,y,d/2-.25);
  p.add(rbox(w-.2,.18,.4,.06),PAL.wood,0,.4,d/2+.15);p.add(rbox(w-.15,.055,.44,.026),PAL.goods[0],0,.51,d/2+.15);
  p.add(rbox(.15,.1,.13,.035),PAL.roof,.48,.58,d/2+.12);p.add(rbox(.075,.14,.02,.018),PAL.glass,.48,.68,d/2+.1,-.2);
  shell.add(p.mesh(clay('#ffffff',{vertexColors:true,sheen:true})));
  for(const y of shelfY){const strip=mesh(rbox(w-.32,.025,.04,.012),glow(PAL.shop,1.7),0,y+.25,d/2-.52);strip.castShadow=false;shell.add(strip);}
  // Seven individually sculpted fabric ribs. Arc profile and rounded valance scallops.
  const aw=parts();const n=8,sw=(w+.1)/n;
  for(let i=0;i<n;i++){
    const shape=new THREE.Shape();shape.moveTo(-.13,0);shape.bezierCurveTo(.12,-.01,.43,-.1,.51,-.32);shape.lineTo(.51,-.38);shape.bezierCurveTo(.37,-.18,.1,-.11,-.13,-.1);shape.closePath();
    const g=new THREE.ExtrudeGeometry(shape,{depth:sw-.012,bevelEnabled:true,bevelSize:.012,bevelThickness:.012,bevelSegments:2,curveSegments:8});g.rotateY(-Math.PI/2);g.translate(sw/2,0,0);
    const c=i%2?new THREE.Color(PAL.cream).multiplyScalar(.5):PAL[spec.color||'teal'];const x=-w/2+(i+.5)*sw;
    aw.add(g,c,x,h+.02,d/2-.1);aw.add(ball(sw*.5,10,6).scale(1,.8,.33),c,x,h-.33,d/2+.41);
  }shell.add(aw.mesh());
  const labelMat=glow(PAL.yellow,.65,false),label=mesh(rbox(w-.3,.037,.025,.018),labelMat,0,h+.08,d/2+.105);label.castShadow=false;root.add(label);
  const win=mesh(rbox(.02,.38,.58,.05),glow(PAL.shop,1.5),w/2+.008,1.05,-.1);win.castShadow=false;shell.add(win);
  for(const z of [-.38,-.1,.18])shell.add(mesh(rbox(.035,.44,.035,.016),clay(PAL.wood),w/2+.025,1.05,z));
  const promo=icon('star',.3,PAL.yellow);promo.rotation.y=Math.PI/2;promo.position.set(w/2+.05,1.1,-.1);promo.visible=false;root.add(promo);
  if(!goodsGeo)goodsGeo=goodsGeometry();
  const goods=new THREE.InstancedMesh(goodsGeo,clay('#ffffff',{vertexColors:true}),10);goods.castShadow=goods.receiveShadow=true;root.add(goods);
  const slots=[];for(let i=0;i<10;i++){const row=i<4?0:i<7?1:2;const col=row===0?i:row===1?i-4:i-7;const count=row===0?4:3;slots.push({x:(col-(count-1)/2)*((w-.4)/count),y:shelfY[row]+.035,z:d/2-.18,scale:large?1.2:1});}
  const pot=plant();pot.position.set(-w/2-.16,.1,d/2+.17);shell.add(pot);
  for(let i=0;i<(large?5:2);i++){const c=createCrate(large?.9:.67);c.position.set(w/2+.13+(i%2)*.35,.1+Math.floor(i/2)*.3,d/2-.1);shell.add(c);}
  const spill=pool(PAL.shop,w+1,2.3,.45);spill.position.set(0,.035,d/2+.8);root.add(spill);const shade=blob(w+1,d+1,.5);shade.position.y=.01;root.add(shade);
  let gauge=null,phone=null;
  if(spec.id===1){gauge=createGauge();gauge.root.position.set(0,h+1.05,0);root.add(gauge.root);shell.add(mesh(rbox(.075,.6,.075,.035),clay(PAL.trim),0,h+.55,0));}
  if(spec.id===3){phone=createPhone(1.1);phone.position.set(0,h+.5,0);root.add(phone);shell.add(mesh(rbox(.075,.35,.075,.035),clay(PAL.trim),0,h+.52,0));}
  bakeStatic(shell);root.position.set(spec.x,0,spec.z);root.rotation.y=spec.yaw||0;
  return {root,goods,slots,labelMat,spill,gauge,phone,promo};
}
export function createWarehouse(spec,small=false){
  const root=new THREE.Group(),shell=new THREE.Group();root.add(shell);const w=small?2.2:2.65,h=small?2:2.3,d=small?1.9:2.2;
  const p=parts();p.add(rbox(w+.2,.13,d+.2,.06),PAL.trim,0,.065,0);
  p.add(rbox(w,h,.18,.09,2),PAL.warehouse,0,h/2,-d/2);for(const s of [-1,1])p.add(rbox(.22,h,d,.1,2),PAL.warehouse,s*(w/2-.1),h/2,0);
  const roof=new THREE.Shape();roof.moveTo(-w/2,h-.1);roof.lineTo(-w/2,h+.13);roof.quadraticCurveTo(-w/2,h+.25,-w/2+.16,h+.33);roof.lineTo(-.13,h+.83);roof.quadraticCurveTo(0,h+.9,.13,h+.83);roof.lineTo(w/2-.16,h+.33);roof.quadraticCurveTo(w/2,h+.25,w/2,h+.13);roof.lineTo(w/2,h-.1);roof.closePath();
  const rg=new THREE.ExtrudeGeometry(roof,{depth:d+.12,bevelEnabled:true,bevelThickness:.08,bevelSize:.08,bevelSegments:3,curveSegments:10});rg.translate(0,0,-d/2-.06);p.add(rg,PAL.warehouseRoof);
  for(const s of [-1,1])p.add(rbox(.15,h+.04,.2,.07),PAL.trim,s*(w/2-.07),h/2,d/2+.06);
  p.add(rbox(w-.13,.16,.24,.06),PAL.trim,0,h-.1,d/2+.08);
  shell.add(p.mesh(clay('#ffffff',{vertexColors:true,sheen:true})));
  // Gable front inset and roof seams are sculpted, never printed.
  for(let i=0;i<5;i++){
    const seam=parts();for(const s of [-1,1])seam.add(rbox(w*.55,.025,.025,.012),PAL.trim,s*w*.25,h+.5,-d/2+i*d/4,0,0,-s*.43);
    shell.add(seam.mesh());
  }
  for(const side of [-1,1])for(let i=0;i<3;i++){
    const m=mesh(rbox(.025,.28,.32,.045),glow(PAL.shop,1.6),side*(w/2+.02),1,-.65+i*.55);m.castShadow=false;shell.add(m);
    shell.add(mesh(rbox(.04,.3,.027,.012),clay(PAL.wood),side*(w/2+.04),1,-.65+i*.55));
  }
  const inside=parts();for(const x of [-.65,.65]){for(const y of [.4,.85,1.3]){inside.add(rbox(.6,.06,1.2,.02),PAL.wood,x,y,-.15);for(let i=0;i<3;i++)inside.add(rbox(.22,.24,.25,.035),PAL.goods[i],x,y+.15,-.6+i*.35);}for(const z of [-.75,.45])inside.add(rbox(.045,1.4,.045,.02),PAL.trim,x-.3,.7,z);}
  shell.add(inside.mesh());
  const doors=[];for(let i=0;i<7;i++){const m=mesh(rbox(w-.44,(h-.3)/7-.012,.09,.035),clay(PAL.door),0,.14+(i+.5)*(h-.3)/7,d/2+.03);root.add(m);doors.push(m);}
  const lamp=mesh(rbox(.3,.08,.12,.04),glow(PAL.lamp,2),0,h+.01,d/2+.23);lamp.castShadow=false;shell.add(lamp);
  const spill=pool(PAL.shop,3,3.4,.45);spill.position.set(0,.025,d/2+.6);root.add(spill);
  const sh=blob(w+1,d+1,.5);sh.position.y=.005;root.add(sh);const pot=plant();pot.position.set(-w/2-.15,0,d/2);shell.add(pot);
  bakeStatic(shell);root.position.set(spec.x,0,spec.z);root.rotation.y=spec.yaw||0;return {root,doors,h,spill,open:0};
}
