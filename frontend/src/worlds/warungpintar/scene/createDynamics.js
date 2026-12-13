import * as THREE from 'three';
import { PAL } from '../palette';
import { L,SOURCES,local } from '../sim/layout';
import { createFigure,animateFigure } from '../agents/createFigure';
import { createVan,createMotorbike,updateVehicle } from './vehicles';
import { batchFigures } from './optimizedGeometry';
import { createCrate,mesh,rbox,glow,clay,tube,outline,icon,ball,FX_LAYER } from './kit';
export function createDynamics(sim,scene,tier){
  const root=new THREE.Group(),figures=sim.agents.map(a=>{const r=createFigure(a.id);root.add(r.root);return r;}),vehicles=sim.vehicles.map(v=>{const r=v.kind==='van'?createVan():createMotorbike();root.add(r.root);return r;});
  const crateModel=createCrate(.75),crateBatch=new THREE.InstancedMesh(crateModel.geometry,crateModel.material,sim.crates.length);crateBatch.castShadow=crateBatch.receiveShadow=true;crateBatch.frustumCulled=false;root.add(crateBatch);
  const crates=sim.crates.map(()=>{const c=new THREE.Object3D();c.scale.setScalar(.75);return c;});
  const figureBatch=batchFigures(figures,root,clay('#ffffff',{vertexColors:true}));
  const card=new THREE.Group();const glass=clay(PAL.glass).clone();glass.transparent=true;glass.opacity=.85;
  card.add(mesh(rbox(1.6,.76,.065,.12,3),glass));card.add(tube(outline(1.6,.76,.12,0,.05),.018,PAL.glow,1.8,true));
  const cardIcons=['store','warehouse','truck'].map((name,i)=>{const m=icon(name,.37);m.position.set((i-1)*.5,0,.06);card.add(m);return m;});
  const ring=mesh(new THREE.TorusGeometry(.22,.018,6,28),glow(PAL.yellow,1.8),0,0,.07);ring.scale.y=.7;card.add(ring);root.add(card);
  const glyphs=sim.fx.glyphs.map(()=>{const g=new THREE.Group();const sale=icon('list',.24),check=icon('check',.26),dot=mesh(ball(.045,8,6),glow(PAL.glow,2.1));g.add(sale,check,dot);root.add(g);return {g,sale,check,dot};});
  const pulses=sim.kiosks.map(k=>{const m=mesh(new THREE.TorusGeometry(.34,.018,5,32).rotateX(-Math.PI/2),glow(PAL.low,1.4,false));m.castShadow=false;const p=local(k,0,1.25);m.position.set(p.x,.1,p.z);m.visible=false;root.add(m);return m;});
  // One pooled, bounded ribbon buffer: rewriting its attributes does not allocate meshes.
  const N=36000,pos=new Float32Array(N*3),uv=new Float32Array(N*2),norm=new Float32Array(N*3);for(let i=0;i<N;i++)norm[i*3+1]=1;
  const geometry=new THREE.BufferGeometry();geometry.setAttribute('position',new THREE.BufferAttribute(pos,3).setUsage(THREE.DynamicDrawUsage));geometry.setAttribute('uv',new THREE.BufferAttribute(uv,2).setUsage(THREE.DynamicDrawUsage));geometry.setAttribute('normal',new THREE.BufferAttribute(norm,3));geometry.setDrawRange(0,0);
  const material=new THREE.ShaderMaterial({uniforms:{uTime:{value:0},uColor:{value:new THREE.Color(PAL.glow).multiplyScalar(2)}},toneMapped:false,side:THREE.DoubleSide,vertexShader:'varying vec2 vUv;void main(){vUv=uv;gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.);}',fragmentShader:'varying vec2 vUv;uniform float uTime;uniform vec3 uColor;void main(){float f=smoothstep(.55,.7,fract(vUv.x*.75-uTime*.3));gl_FragColor=vec4(uColor*(.55+f*.45),1.);}'});
  const ribbon=new THREE.Mesh(geometry,material);ribbon.frustumCulled=false;ribbon.layers.set(FX_LAYER);root.add(ribbon);let routeKey='',ribbonVertices=0,ribbonAt=0;
  const matrix=new THREE.Matrix4(),scale=new THREE.Vector3(),position=new THREE.Vector3(),quat=new THREE.Quaternion();
  const stock=(building,k,reduced=false)=>{for(let i=0;i<10;i++){const p=building.slots[i];const on=i<k.stock;const age=sim.time-k.refillAt;const pop=!reduced&&k.refilling&&i===k.stock-1?1+Math.sin(Math.min(1,age/.25)*Math.PI)*.16:1;scale.setScalar(on?p.scale*pop:.00001);position.set(p.x,p.y,p.z);matrix.compose(position,quat,scale);building.goods.setMatrixAt(i,matrix);}building.goods.count=Math.max(0,Math.min(10,k.stock));building.goods.instanceMatrix.needsUpdate=true;};
  function update(dt,camera,reduced=false){const t=sim.time;
    sim.vehicles.forEach((v,i)=>updateVehicle(vehicles[i],v,t,dt));sim.agents.forEach((a,i)=>animateFigure(figures[i],a,t,dt,a.vehicle!=null?sim.vehicles[a.vehicle]:null));
    sim.kiosks.forEach((k,i)=>{const b=scene.kiosks[i];stock(b,k,reduced);b.labelMat.color.set(PAL.yellow).multiplyScalar(k.refilling?2.2:k.stock<=3?.35:.7+Math.max(0,1-(t-k.refillAt)/6));
      b.spill.material.opacity=.38*(reduced?1:1+Math.sin(t*1.5+i)*.04);
      if(b.gauge)b.gauge.needle.rotation.z=THREE.MathUtils.damp(b.gauge.needle.rotation.z,1.8-k.stock*.34,5,dt);
      if(b.phone&&!reduced)b.phone.position.y=2.25+Math.sin(t*1.57)*.012;
      b.promo.visible=k.promoUntil>t;const low=pulses[i];low.visible=k.stock<=3&&(reduced||Math.floor(t)%4<2);low.scale.setScalar(reduced?1:1+(t%1)*.35);
    });stock(scene.grosir,{stock:10});
    for(const [name,b] of [['GUDANG',scene.gudang],['DEPOT',scene.depot]]){const open=sim.vehicles.some(v=>v.source===name&&['LOADING','ROUTE_PLANNED'].includes(v.state));b.open=THREE.MathUtils.damp(b.open,open?1:.12,4,dt);b.doors.forEach((m,i)=>{const home=.14+(i+.5)*(b.h-.3)/7;m.position.y=home+(b.h-home)*b.open;m.scale.y=1-b.open*.75;});}
    const h=sim.fx.hologram;card.visible=h.on; if(h.on){const k=sim.kiosks[h.kiosk],p=local(k,.5,1.45);card.position.set(p.x,1.45,p.z);card.quaternion.copy(camera.quaternion);const index=['GROSIR','GUDANG','DEPOT'].indexOf(h.source);ring.position.x=(index-1)*.5;cardIcons.forEach((m,i)=>m.scale.setScalar(i===index?1.15:1));}
    for(let i=0;i<glyphs.length;i++){const f=sim.fx.glyphs[i],r=glyphs[i],duration=f.kind==='order'?1.2:.8,p=(t-f.at)/duration;r.g.visible=p>=0&&p<1;if(!r.g.visible)continue;r.sale.visible=f.kind==='sale';r.check.visible=f.kind==='check';r.dot.visible=f.kind==='order';r.g.position.set(f.from.x+(f.to.x-f.from.x)*p,1.1+Math.sin(p*Math.PI)*(f.kind==='sale'?.35:1.7)+p*.25,f.from.z+(f.to.z-f.from.z)*p);r.g.quaternion.copy(camera.quaternion);}
    for(let i=0;i<crates.length;i++){const c=sim.crates[i],m=crates[i];m.visible=true;
      if(c.state==='CARRIED'){const a=sim.agents[c.holder];m.position.set(a.x+Math.sin(a.yaw)*.36,.55,a.z+Math.cos(a.yaw)*.36);m.rotation.y=a.yaw;}
      else if(c.state==='VEHICLE'){const v=sim.vehicles[c.vehicle],n=v.crates.indexOf(c.id),p=local(v,(n%2-.5)*.32,-.35-Math.floor(n/2)*.3);m.position.set(p.x,.45,p.z);m.rotation.y=v.yaw;}
      else if(c.state==='KIOSK'){const p=local(sim.kiosks[c.kiosk],.7,-.7);m.position.set(p.x,.08,p.z);}
      else {m.position.set(-1.35+(i%4)*.4,.1+Math.floor((i%12)/4)*.29,-5.65+Math.floor(i/12)*.45);m.rotation.y=0;}
    }
    figureBatch.update();
    for(let i=0;i<crates.length;i++){crates[i].updateMatrix();crateBatch.setMatrixAt(i,crates[i].matrix);}crateBatch.instanceMatrix.needsUpdate=true;
    const active=sim.vehicles.find(v=>v.job&&v.route&&(sim.reservations.loop===v.id||v.state==='ROUTE_PLANNED'));
    const key=active?String(active.job.id):'';
    if(key!==routeKey){routeKey=key;ribbonAt=t;ribbonVertices=0;if(active){let distance=0;for(const segment of active.route){if(!segment.path)continue;const ss=segment.path.samples;for(let j=0;j<ss.length-1&&ribbonVertices<N-6;j++){const a=ss[j],b=ss[j+1],width=.055;const pts=[[a.x-Math.cos(a.yaw)*width,.035,a.z+Math.sin(a.yaw)*width],[a.x+Math.cos(a.yaw)*width,.035,a.z-Math.sin(a.yaw)*width],[b.x+Math.cos(b.yaw)*width,.035,b.z-Math.sin(b.yaw)*width],[b.x-Math.cos(b.yaw)*width,.035,b.z+Math.sin(b.yaw)*width]];for(const q of [0,1,2,0,2,3]){pos.set(pts[q],ribbonVertices*3);uv[ribbonVertices*2]=distance+(q<2?a.s:b.s);uv[ribbonVertices*2+1]=q===0||q===3?0:1;ribbonVertices++;}}distance+=segment.path.len;}}geometry.attributes.position.needsUpdate=true;geometry.attributes.uv.needsUpdate=true;}
    material.uniforms.uTime.value=reduced?0:t;geometry.setDrawRange(0,Math.floor(ribbonVertices*(reduced?1:Math.min(1,(t-ribbonAt)/.9))/3)*3);
  }
  return {root,figures,vehicles,crates,update,card,cardIcons,ribbon,highlight:figureBatch.highlight,dispose:figureBatch.dispose};
}
