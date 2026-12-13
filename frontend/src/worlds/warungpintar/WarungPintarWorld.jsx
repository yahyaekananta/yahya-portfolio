import { useEffect,useLayoutEffect,useMemo,useRef,useState } from 'react';
import { Canvas,useFrame,useThree } from '@react-three/fiber';
import { OrbitControls } from '@react-three/drei/core/OrbitControls';
import { Environment } from '@react-three/drei/core/Environment';
import { Lightformer } from '@react-three/drei/core/Lightformer';
import { EffectComposer,Bloom,ToneMapping,Vignette } from '@react-three/postprocessing';
import { ToneMappingMode } from 'postprocessing';
import * as THREE from 'three';
import { Button } from '@/components/ui/button';
import { WARUNG_WORLD } from '@/constants/testIds/warungPintarWorld';
import { PAL,TIERS } from './palette';
import { FX_LAYER } from '../_shared/clay';
import { CAMERA_POSES,MOVE_SECONDS } from './cameraPoses';
import { buildScene } from './scene/buildScene';
import { createDynamics } from './scene/createDynamics';
import { createSimulation } from './sim/simulation';
import { KIOSKS,SOURCES,L,local } from './sim/layout';
import { warungPintarWorldContent as content } from './warungPintarWorldContent';
import { Interactions } from './scene/Interactions';
const radians=Math.PI/180,FOV=32,TAN=Math.tan(FOV/2*radians);
const ease=t=>t<.5?4*t*t*t:1-Math.pow(-2*t+2,3)/2;
const CameraRig=({pose,reduced,paused,locked,onMoving,sim,follow})=>{
  const {camera,size}=useThree(),controls=useRef(),state=useRef({last:performance.now(),drag:false,mounted:false,from:new THREE.Vector3(),to:new THREE.Vector3(),look:new THREE.Vector3(),oldLook:new THREE.Vector3(),t:0,base:0});
  useLayoutEffect(()=>{const s=state.current,c=controls.current,p=CAMERA_POSES[pose]||CAMERA_POSES.overview,aspect=size.width/size.height;
    const look=new THREE.Vector3(...p.target),to=new THREE.Vector3(...p.position);const minDistance=pose==='overview'?Math.max(22.5,8.4/(TAN*aspect)):to.distanceTo(look)*Math.max(1,1.05/aspect);
    to.sub(look).normalize().multiplyScalar(minDistance).add(look);s.from.copy(camera.position);s.oldLook.copy(c?.target||look);s.to.copy(to);s.look.copy(look);s.t=reduced||!s.mounted?1:0;s.mounted=true;onMoving(s.t<1);
    if(locked&&size.width<900)camera.setViewOffset(size.width,size.height,0,size.height*.2,size.width,size.height);else camera.clearViewOffset();
    const offset=to.clone().sub(look);s.base=Math.atan2(offset.x,offset.z);
    if(c){c.enabled=false;c.minAzimuthAngle=s.base-(locked?12:25)*radians;c.maxAzimuthAngle=s.base+(locked?12:25)*radians;c.minPolarAngle=42*radians;c.maxPolarAngle=68*radians;c.minDistance=minDistance*.55;c.maxDistance=minDistance*1.08;}
  },[pose,size,camera,reduced,locked,onMoving]);
  useFrame((_,dt)=>{const s=state.current,c=controls.current;if(!c)return;
    if(s.t<1){s.t=Math.min(1,s.t+dt/MOVE_SECONDS);const k=ease(s.t);camera.position.lerpVectors(s.from,s.to,k);c.target.lerpVectors(s.oldLook,s.look,k);camera.lookAt(c.target);if(s.t===1){c.enabled=true;c.update();s.last=performance.now();onMoving(false);}}
    else if(!c.enabled){camera.position.copy(s.to);c.target.copy(s.look);camera.lookAt(c.target);c.enabled=true;c.update();}
    else if(follow&&!reduced){const v=sim.vehicles.find(v=>v.job?.jobs.some(j=>j.id===sim.visitor?.job));if(v&&v.speed>.01){const dx=(v.x-c.target.x)*Math.min(.025,dt*.2),dz=(v.z-c.target.z)*Math.min(.025,dt*.2);c.target.x+=dx;c.target.z+=dz;camera.position.x+=dx;camera.position.z+=dz;c.update();}}
    else if(!locked&&!reduced&&!paused&&!s.drag&&performance.now()-s.last>8000&&pose==='overview')c.setAzimuthalAngle(s.base+Math.sin((performance.now()-s.last-8000)*.0002)*4*radians);
  });
  return <OrbitControls ref={controls} makeDefault enablePan={false} enableZoom={!locked} enableDamping dampingFactor={.08} rotateSpeed={.5} zoomSpeed={.6} onStart={()=>{state.current.drag=true;}} onEnd={()=>{state.current.drag=false;state.current.last=performance.now();state.current.base=controls.current.getAzimuthalAngle();}} />;
};
const Lights=({tier})=><>
  <Environment resolution={256} frames={1} environmentIntensity={.8}>
    <Lightformer form="rect" color="#36406E" intensity={1.2} position={[0,6,0]} rotation-x={Math.PI/2} scale={[10,10,1]}/>
    <Lightformer form="rect" color="#FFB454" intensity={2.4} position={[-6,3,4]} scale={[5,3,1]} target={[0,0,0]}/>
    <Lightformer form="rect" color={PAL.glow} intensity={.9} position={[6,2.5,-5]} scale={[4,2,1]} target={[0,0,0]}/>
    <Lightformer form="rect" color="#7C8BC4" intensity={.5} position={[-5,4,-6]} scale={[4,2,1]} target={[0,0,0]}/>
  </Environment>
  <hemisphereLight args={['#687299',PAL.bg,.85]}/>
  <directionalLight color="#DDE3FF" intensity={1.65} position={[7,12,8]} castShadow={tier.shadows} shadow-mapSize={[tier.shadowMap,tier.shadowMap]} shadow-camera-left={-10} shadow-camera-right={10} shadow-camera-top={10} shadow-camera-bottom={-10} shadow-camera-far={40} shadow-normalBias={.025} shadow-bias={-.0003} shadow-radius={4}/>
  <directionalLight color="#FFB454" intensity={.85} position={[-8,5,4]}/>
  {tier.lights>0&&[local(KIOSKS[1],0,.9),local(KIOSKS[3],0,.9),SOURCES.GUDANG,L.lamps[1],L.signs[0],L.signs[1]].slice(0,tier.lights).map((p,i)=><pointLight key={i} color={i<3?PAL.shop:PAL.glow} position={[p.x,i<2?1.15:2,p.z]} intensity={i<2?2.2:1.5} distance={4} decay={2}/>)}
</>;
const Driver=({sim,scene,dynamics,debug,tierName,tierLocked,onReady,onDowngrade,onFailure,api,reduced})=>{
  const {gl,camera,get}=useThree();const stats=useRef({fps:60,calls:0,triangles:0}),watch=useRef({start:0,time:0,frames:0,drawn:0,low:0,ready:false});
  useEffect(()=>{const lost=e=>{e.preventDefault();onFailure();};gl.domElement.addEventListener('webglcontextlost',lost);return()=>gl.domElement.removeEventListener('webglcontextlost',lost);},[gl,onFailure]);
  useEffect(()=>{if(!debug)return;window.__warung={sim,stats:stats.current,three:get,tier:tierName,poses:Object.keys(CAMERA_POSES),...api};return()=>{delete window.__warung;};},[debug,sim,get,tierName,api]);
  useFrame((_,dt)=>{const w=watch.current,now=performance.now();if(!w.start)w.start=w.time=now;
    sim.advance(dt);dynamics.update(Math.min(.1,dt)*Math.max(.001,sim.timeScale),camera,reduced);
    stats.current.calls=gl.info.render.calls;stats.current.triangles=gl.info.render.triangles;w.frames++;
    if(++w.drawn>2&&!w.ready){w.ready=true;onReady();}
    if(now-w.time>1000){stats.current.fps=w.frames*1000/(now-w.time);w.frames=0;w.time=now;
      if(!tierLocked&&tierName!=='low'&&now-w.start>6000){w.low=stats.current.fps<45?w.low+1:0;if(w.low>=2){w.low=-999;onDowngrade();}}
    }
  });
  return null;
};
const DebugOverlay=({sim,tierName,pose,setPose})=>{
  const [,force]=useState(0);useEffect(()=>{const id=setInterval(()=>force(x=>x+1),350);return()=>clearInterval(id);},[]);
  const s=window.__warung?.stats;return <aside className="wp-debug" data-testid={WARUNG_WORLD.debug} aria-label="Simulation diagnostics">
    <p data-testid="warungpintar-debug-stats">{tierName} · {s?.fps.toFixed(0)||'—'} fps · {s?.calls||0} calls · {s?.triangles||0} triangles · {sim.time.toFixed(1)}s</p>
    <div className="wp-debug-poses">{Object.keys(CAMERA_POSES).map(p=><Button size="sm" variant="ghost" key={p} onClick={()=>setPose(p)} aria-pressed={pose===p} data-testid={`warungpintar-pose-${p}`}>{p}</Button>)}</div>
    <p data-testid="warungpintar-debug-pools">Pools {sim.agents.length} people · {sim.vehicles.length} vehicles · {sim.crates.length} crates · watchdog {sim.stats.watchdog}</p>
    <p data-testid="warungpintar-debug-stock">Stock {sim.kiosks.map(k=>`W${k.id+1}: ${k.stock} (${k.restocks})`).join(' · ')}</p>
    <table data-testid="warungpintar-debug-vehicles"><tbody>{sim.vehicles.map(v=><tr key={v.id}><td>{v.kind} {v.id}</td><td>{v.state}</td><td>{v.source}</td><td>{v.trips} trips</td></tr>)}</tbody></table>
  </aside>;
};
export const WarungPintarWorld=({tierName,sim,paused,setPaused,tierLocked,debug,reduced,onReady,onDowngrade,onFailure,view,anchorRef,pinRefs,inspectRef,onMoving})=>{
  const tier=TIERS[tierName],params=useMemo(()=>new URLSearchParams(window.location.search),[]);
  const [pose,setPose]=useState(()=>CAMERA_POSES[params.get('pose')]?params.get('pose'):'overview');
  const [hidden,setHidden]=useState(document.hidden);
  const scene=useMemo(()=>buildScene(tier),[tier]);
  const dynamics=useMemo(()=>createDynamics(sim,scene,tier),[sim,scene,tier]);
  const api=useMemo(()=>({setPose,setPaused}),[setPaused]);
  useEffect(()=>{const changed=()=>setHidden(document.hidden);document.addEventListener('visibilitychange',changed);return()=>document.removeEventListener('visibilitychange',changed);},[]);
  useEffect(()=>{sim.timeScaleTarget=paused||hidden?0:reduced?.5:1;},[sim,paused,reduced,hidden]);
  // Discard owned geometries only. Shared material/texture caches remain available to other worlds.
  useEffect(()=>{clearTimeout(dynamics.cleanupTimer);return()=>{dynamics.cleanupTimer=setTimeout(()=>{const geos=new Set();for(const root of [scene.root,dynamics.root])root.traverse(o=>{if(o.geometry)geos.add(o.geometry);});geos.forEach(g=>g.dispose());dynamics.dispose?.();},0);};},[scene,dynamics]);
  return <>
    <div className="wp-stage" data-testid={WARUNG_WORLD.canvas} role="img" aria-label={content.sceneLabel}>
      <Canvas onPointerMissed={()=>view.selection&&inspectRef.current?.(null)} shadows={tier.shadows?{type:THREE.PCFShadowMap}:false} flat={tier.bloom} dpr={[1,tier.dpr]} frameloop={hidden?'never':'always'} camera={{fov:FOV,near:.25,far:180,position:CAMERA_POSES.overview.position}} gl={{antialias:true,powerPreference:'high-performance'}} onCreated={({gl,camera})=>{gl.toneMapping=tier.bloom?THREE.NoToneMapping:THREE.ACESFilmicToneMapping;gl.toneMappingExposure=1.1;gl.outputColorSpace=THREE.SRGBColorSpace;camera.layers.enable(FX_LAYER);}}>
        <color attach="background" args={[PAL.bg]}/><fogExp2 attach="fog" args={[PAL.bg,.008]}/>
        <CameraRig pose={view.pose||pose} paused={paused} reduced={reduced} locked={view.cardOpen} onMoving={onMoving} sim={sim} follow={view.panel==='restock'&&sim.visitor?.stage===3}/><Lights tier={tier}/>
        <primitive object={scene.root}/><primitive object={dynamics.root}/>
        <Interactions sim={sim} scene={scene} dynamics={dynamics} view={view} anchorRef={anchorRef} pinRefs={pinRefs} inspectRef={inspectRef} reduced={reduced}/>
        <Driver sim={sim} scene={scene} dynamics={dynamics} debug={debug} tierName={tierName} tierLocked={tierLocked} onReady={onReady} onDowngrade={onDowngrade} onFailure={onFailure} api={api} reduced={reduced}/>
        {tier.bloom&&<EffectComposer multisampling={4}><Bloom mipmapBlur luminanceThreshold={1.05} intensity={.45} radius={.65}/><Vignette offset={.25} darkness={.55}/><ToneMapping mode={ToneMappingMode.ACES_FILMIC}/></EffectComposer>}
      </Canvas>
    </div>
    {debug&&<DebugOverlay sim={sim} tierName={tierName} pose={pose} setPose={setPose}/>}
  </>;
};
export { createSimulation };
