import * as THREE from 'three';
import { L,KIOSKS,SOURCES,local } from '../sim/layout';
import { LOOP,curve } from '../sim/paths';
import { PAL } from '../palette';
import { clay,mesh,rbox,parts,glow,pool,blob,lathe,ball,createCrate,plant,FX_LAYER } from './kit';
import { createKiosk,createWarehouse,createPhone } from './architecture';
import { createMotorbike } from './vehicles';
import { bakeStatic } from '../../_shared/builders';
export function bandGeometry(samples,width,y){
  const pos=[],uv=[],norm=[];for(let i=0;i<samples.length-1;i++){
    const a=samples[i],b=samples[i+1],n={x:Math.cos(a.yaw)*width/2,z:-Math.sin(a.yaw)*width/2},m={x:Math.cos(b.yaw)*width/2,z:-Math.sin(b.yaw)*width/2};
    const pts=[[a.x-n.x,y,a.z-n.z],[a.x+n.x,y,a.z+n.z],[b.x+m.x,y,b.z+m.z],[b.x-m.x,y,b.z-m.z]];
    for(const j of [0,2,1,0,3,2]){pos.push(...pts[j]);norm.push(0,1,0);uv.push(j<2?a.s:b.s,j===0||j===3?0:1);}
  }const g=new THREE.BufferGeometry();g.setAttribute('position',new THREE.Float32BufferAttribute(pos,3));g.setAttribute('normal',new THREE.Float32BufferAttribute(norm,3));g.setAttribute('uv',new THREE.Float32BufferAttribute(uv,2));return g;
}
function platform(){const root=new THREE.Group();const R=L.radius;
  const body=lathe([[0,-.55],[R-.06,-.55],[R+.07,-.47],[R+.1,-.35],[R+.07,-.13],[R-.02,-.025],[R-.14,0],[0,0]]);
  // More radial segments for the broad silhouette.
  const high=new THREE.LatheGeometry(body.parameters.points,96);root.add(mesh(high,clay(PAL.top,{sheen:true})));
  root.add(mesh(new THREE.CylinderGeometry(R+.1,R+.15,.1,96),clay(PAL.side),0,-.57));
  root.add(mesh(new THREE.TorusGeometry(R-.05,.06,8,96).rotateX(Math.PI/2),clay(PAL.rim),0,-.04));
  return root;
}
export function buildScene(tier){
  const root=new THREE.Group(),fixed=new THREE.Group();root.add(fixed);fixed.add(platform());
  const kiosks=KIOSKS.map(k=>{const a=createKiosk(k);root.add(a.root);return a;});
  const grosir=createKiosk({...SOURCES.GROSIR,id:9,color:'teal'},true);root.add(grosir.root);
  const gudang=createWarehouse(SOURCES.GUDANG),depot=createWarehouse(SOURCES.DEPOT,true);root.add(gudang.root,depot.root);
  const walkway=curve([L.entries[0],...KIOSKS.map(k=>local(k,0,2.25)),L.entries[1]]);
  const sidewalk=mesh(bandGeometry(walkway.samples,1.8,.045),clay(PAL.walk));fixed.add(sidewalk);
  const lane=mesh(bandGeometry(LOOP.samples,1.05,.012),clay(PAL.lane));lane.receiveShadow=true;fixed.add(lane);
  // Quiet inactive route. The bright moving ribbon is a separate preallocated pool.
  const ribbon=mesh(bandGeometry(LOOP.samples,.07,.03),glow(PAL.yellow,.45));ribbon.castShadow=false;fixed.add(ribbon);
  for(const k of KIOSKS){const p=curve([LOOP.at(LOOP.nearest(k.delivery)),k.delivery]);const pocket=mesh(bandGeometry(p.samples,1,.017),clay(PAL.lane));fixed.add(pocket);}
  const signs=[];for(let i=0;i<L.signs.length;i++){const p=L.signs[i],g=new THREE.Group();g.position.set(p.x,0,p.z);g.rotation.y=p.yaw;
    g.add(mesh(rbox(.09,1.75,.09,.04),clay(PAL.trim),0,.85));const ph=createPhone(i?1:1.35);ph.position.y=1.55;g.add(ph);if(!i){const second=createPhone(.65);second.position.set(-.56,1.1,.1);g.add(second);g.add(mesh(rbox(.07,1.25,.07,.03),clay(PAL.trim),-.56,.6,.1));}
    const spill=pool(PAL.yellow,2,2,.32);spill.position.y=.025;g.add(spill);root.add(g);signs.push(g);
  }
  for(const p of L.lamps){const g=new THREE.Group();g.position.set(p.x,0,p.z);const a=parts().add(rbox(.18,.12,.18,.06),PAL.trim,0,.06).add(new THREE.CylinderGeometry(.035,.045,1.75,10),PAL.trim,0,.9).add(rbox(.38,.1,.31,.05),PAL.roof,0,1.95);
    for(const s of [-1,1])for(const z of [-.1,.1])a.add(rbox(.022,.25,.022,.01),PAL.trim,s*.13,1.8,z);g.add(a.mesh());const bulb=mesh(ball(.11),glow(PAL.lamp,1.6),0,1.79);bulb.castShadow=false;g.add(bulb);const spill=pool(PAL.shop,2.7,2.7,.3);spill.position.y=.03;g.add(spill);fixed.add(g);}
  const bench=new THREE.Group();bench.position.set(L.bench.x,0,L.bench.z);const bp=parts();for(let i=0;i<4;i++)bp.add(rbox(1.15,.045,.1,.02),PAL.wood,0,.38,(i-1.5)*.12);for(let i=0;i<3;i++)bp.add(rbox(1.15,.09,.05,.024),PAL.wood,0,.56+i*.11,-.25);for(const x of [-.43,.43]){bp.add(rbox(.07,.4,.07,.03),PAL.trim,x,.2,.14);bp.add(rbox(.07,.85,.07,.03),PAL.trim,x,.42,-.23);}bench.add(bp.mesh());fixed.add(bench);const bs=blob(1.7,1.2,.5);bs.position.set(L.bench.x,.025,L.bench.z);fixed.add(bs);
  const bicycle=createMotorbike(true);bicycle.root.position.set(-6.4,.06,-.2);bicycle.root.rotation.y=-.35;fixed.add(bicycle.root);
  // Stock in source aprons, sacks, a weighing scale, and a small picker cart.
  for(let i=0;i<5;i++){const c=createCrate(.8);c.position.set(-2.1+(i%2)*.45,Math.floor(i/2)*.28,-3.9);fixed.add(c);}
  const sacks=parts();for(let i=0;i<4;i++)sacks.add(ball(.24,12,8).scale(1,1.3,.85),PAL.cream,-4.15+(i%2)*.35,.27+Math.floor(i/2)*.3,-5.0);fixed.add(sacks.mesh());
  const scale=parts().add(rbox(.44,.1,.35,.04),PAL.trim,-2.75,.43,-3.95).add(new THREE.CylinderGeometry(.2,.22,.04,16),PAL.band,-2.75,.52,-3.95);fixed.add(scale.mesh());
  const cart=parts().add(rbox(.7,.07,.5,.03),PAL.trim,1.6,.23,-3.7);for(const x of [1.3,1.9])for(const z of [-3.9,-3.5])cart.add(new THREE.CylinderGeometry(.07,.07,.07,8).rotateZ(Math.PI/2),PAL.tyre,x,.12,z);cart.add(rbox(.035,.6,.035,.015),PAL.band,1.93,.5,-3.7);fixed.add(cart.mesh());
  const ground=buildUniverse();root.add(ground);
  bakeStatic(fixed);
  return {root,kiosks,grosir,gudang,depot,signs,ribbon};
}
function buildUniverse(){
  const mat=new THREE.ShaderMaterial({transparent:true,depthWrite:false,uniforms:{},vertexShader:'varying vec2 vUv; void main(){vUv=uv;gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.);}',fragmentShader:'varying vec2 vUv; void main(){vec2 p=(vUv-.5)*2.; float a=atan(p.y,p.x);float r=length(p);float q=r+sin(a*5.+r*3.)*.014+sin(a*9.-r*4.)*.007;float ring=abs(fract(q*28.)-.5);float ink=1.-smoothstep(.015,.045,ring);float edge=smoothstep(.15,.3,r)*(1.-smoothstep(.72,1.,r));gl_FragColor=vec4(vec3(.23,.25,.31),ink*edge*.035);}'});
  const plane=new THREE.Mesh(new THREE.PlaneGeometry(70,70).rotateX(-Math.PI/2),mat);plane.position.y=-.75;return plane;
}
