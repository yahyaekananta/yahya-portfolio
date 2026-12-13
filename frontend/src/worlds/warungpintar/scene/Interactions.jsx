import { useEffect,useMemo,useRef,useState } from 'react';
import { useFrame,useThree } from '@react-three/fiber';
import * as THREE from 'three';
import { PAL } from '../palette';
import { LOOP } from '../sim/paths';
import { KIOSKS,SOURCES,L } from '../sim/layout';
import { exploreZones,targetPosition } from '../tour/warungTourStops';
const vec=new THREE.Vector3(),cameraSpace=new THREE.Vector3();
export const Interactions=({sim,scene,dynamics,view,anchorRef,pinRefs,inspectRef,reduced})=>{
  const {camera,size,gl}=useThree(),hitRefs=useRef([]),sourceRefs=useRef([]),ring=useRef(),dot=useRef(),[hover,setHover]=useState(null),started=useRef(sim.time);
  const entries=useMemo(()=>[...sim.kiosks.map(k=>({kind:'kiosk',id:k.id})),...sim.vehicles.map(v=>({kind:'vehicle',id:v.id})),...sim.agents.map(a=>({kind:'agent',id:a.id}))],[sim]);
  const geometries=useMemo(()=>{
    const planned=new THREE.BufferGeometry().setFromPoints(LOOP.samples.map(p=>new THREE.Vector3(p.x,.09,p.z)));
    const ghost=[];for(const k of KIOSKS){ghost.push(new THREE.Vector3(SOURCES.GUDANG.x,.1,SOURCES.GUDANG.z),new THREE.Vector3(k.delivery.x,.1,k.delivery.z),new THREE.Vector3(SOURCES.GUDANG.x,.1,SOURCES.GUDANG.z));}
    const separate=new THREE.BufferGeometry().setFromPoints(ghost);
    const points=[KIOSKS[1],L.signs[0],SOURCES.GUDANG,...LOOP.samples.filter((_,i)=>i%12===0),KIOSKS[1]].map(p=>new THREE.Vector3(p.x,.12,p.z));
    return {planned,separate,trace:new THREE.CatmullRomCurve3(points),ring:new THREE.TorusGeometry(1,.025,5,48).rotateX(-Math.PI/2)};
  },[]);
  const compareActive=view.step?.id==='route',selected=view.selection||hover;
  const beacon=view.step?.beacon||((selected||view.panel==='restock')?'ring':'none');
  const effectiveStep=view.panel==='restock'?{id:'order',anchor:null}:view.step;
  useEffect(()=>{started.current=sim.time;},[view.step?.id,sim]);
  useEffect(()=>()=>{geometries.planned.dispose();geometries.separate.dispose();geometries.ring.dispose();},[geometries]);
  // Highlight only the target, cloning shared materials so no unrelated object changes.
  useEffect(()=>{dynamics.highlight?.(selected?.kind==='agent'?selected.id:null);let root;if(selected)root=selected.kind==='kiosk'?scene.kiosks[selected.id].root:selected.kind==='vehicle'?dynamics.vehicles[selected.id].root:dynamics.figures[selected.id].root;else if(view.step?.id==='order')root=scene.kiosks[1].root;else if(view.step?.id==='delivery')root=scene.kiosks[3].root;else if(view.step?.id==='sources')root=scene.gudang.root;
    const originals=[];root?.traverse(o=>{if(o.isMesh&&o.material?.emissive){const old=o.material,m=old.clone();m.emissive.set(PAL.yellow);m.emissiveIntensity=(old.emissiveIntensity||.2)*1.25;originals.push([o,old,m]);o.material=m;}});return()=>originals.forEach(([o,m,clone])=>{o.material=m;clone.dispose();});
  },[selected?.kind,selected?.id,view.step?.id,scene,dynamics]);
  useEffect(()=>()=>{gl.domElement.style.cursor='';},[gl]);
  const project=p=>{vec.set(...p);cameraSpace.copy(vec).applyMatrix4(camera.matrixWorldInverse);vec.project(camera);return {x:(vec.x+1)*size.width/2,y:(1-vec.y)*size.height/2,on:cameraSpace.z<0&&vec.z>=-1&&vec.z<=1&&Math.abs(vec.x)<1&&Math.abs(vec.y)<1};};
  useFrame(()=>{
    const point=targetPosition(sim,effectiveStep,view.selection);if(point){const p=project(point),old=anchorRef.current;anchorRef.current={x:old?.on?old.x+(p.x-old.x)*.2:p.x,y:old?.on?old.y+(p.y-old.y)*.2:p.y,on:p.on};}else anchorRef.current={on:false};
    for(const zone of exploreZones){const el=pinRefs.current[zone.id];if(!el)continue;const p=project(targetPosition(sim,zone));el.style.transform=`translate3d(${p.x-22}px,${p.y-22}px,0)`;el.style.visibility=p.on?'visible':'hidden';}
    entries.forEach((entry,i)=>{const mesh=hitRefs.current[i];if(!mesh)return;const a=entry.kind==='kiosk'?sim.kiosks[entry.id]:entry.kind==='vehicle'?sim.vehicles[entry.id]:sim.agents[entry.id];mesh.position.set(a.x,entry.kind==='kiosk'?1:entry.kind==='vehicle'?.6:a.seated?.65:.6,a.z);mesh.rotation.y=a.yaw||0;mesh.visible=entry.kind!=='agent'||a.alpha>.05;});
    sourceRefs.current.forEach((m,i)=>{if(m){dynamics.cardIcons[i].getWorldPosition(m.position);m.visible=!!(sim.fx.hologram.on&&sim.visitor?.type==='restock'&&!sim.visitor.source);}});
    const target=targetPosition(sim,effectiveStep,selected)||point;
    if(ring.current){ring.current.visible=beacon!=='none'&&!!target;if(target){ring.current.position.set(target[0],.09,target[2]);const area=beacon==='area';if(area&&view.step.id==='sources')ring.current.position.set(.2,.09,-5.4);else if(area)ring.current.position.set(-.3,.09,2.3);const pulse=reduced?1:1+.07*Math.sin(sim.time*Math.PI*2/1.6);ring.current.scale.set(area?5:1,.8,area?2.1:1).multiplyScalar(pulse);}}
    if(dot.current){const age=sim.time-started.current;dot.current.visible=beacon==='tracer'&&!reduced&&age<8;if(dot.current.visible)dot.current.position.copy(geometries.trace.getPoint(Math.min(1,age/8)));}
  });
  const click=(e,s)=>{e.stopPropagation();inspectRef.current?.(s);};
  const over=(e,s)=>{e.stopPropagation();setHover(s);gl.domElement.style.cursor='pointer';};
  return <group>
    {entries.map((entry,i)=><mesh key={`${entry.kind}-${entry.id}`} ref={el=>{hitRefs.current[i]=el;}} onClick={e=>click(e,entry)} onPointerOver={e=>over(e,entry)} onPointerOut={()=>{setHover(null);gl.domElement.style.cursor='';}}><boxGeometry args={entry.kind==='kiosk'?[1.7,2,1.6]:entry.kind==='vehicle'?[1.05,1.15,2]:[.55,1.2,.55]}/><meshBasicMaterial visible={false}/></mesh>)}
    <mesh ref={ring} geometry={geometries.ring} visible={false}><meshBasicMaterial color={PAL.yellow} transparent opacity={.75} blending={THREE.AdditiveBlending} depthWrite={false} toneMapped={false}/></mesh>
    <line geometry={compareActive&&view.compare==='separate'?geometries.separate:geometries.planned} visible={compareActive||beacon==='tracer'} onUpdate={l=>l.computeLineDistances()}><lineDashedMaterial color={compareActive&&view.compare==='separate'?'#9A9272':PAL.yellow} dashSize={compareActive&&view.compare==='separate'||reduced?.2:20} gapSize={.16} transparent opacity={.75} toneMapped={false}/></line>
    <mesh ref={dot} visible={false}><sphereGeometry args={[.09,8,6]}/><meshBasicMaterial color={PAL.yellow} toneMapped={false}/></mesh>
    {view.panel==='restock'&&!sim.visitor?.source&&[-1,0,1].map((n,i)=><mesh key={n} ref={el=>{sourceRefs.current[i]=el;}} onClick={e=>{e.stopPropagation();sim.chooseVisitorSource(['GROSIR','GUDANG','DEPOT'][i]);}}><sphereGeometry args={[.24,8,6]}/><meshBasicMaterial visible={false}/></mesh>)}
  </group>;
};
