import { Component,lazy,Suspense,useCallback,useEffect,useMemo,useRef,useState } from 'react';
import { useNavigate } from 'react-router-dom';
import { getLenis } from '@/lib/smoothScroll';
import { hasWebGL,pickTier,prefersReducedMotion } from '@/worlds/_shared/quality';
import { createSimulation } from '@/worlds/warungpintar/sim/simulation';
import { warungPintarWorldContent as content } from '@/worlds/warungpintar/warungPintarWorldContent';
import { WorldUI } from '@/worlds/warungpintar/ui/WorldUI';
import { PlainArticle } from '@/worlds/warungpintar/ui/Content';
import '@/worlds/warungpintar/warungpintar.css';
const World=lazy(()=>import('@/worlds/warungpintar/WarungPintarWorld').then(m=>({default:m.WarungPintarWorld})));
class WorldBoundary extends Component { state={failed:false};static getDerivedStateFromError(){return {failed:true};}componentDidCatch(){this.props.onFailure();}render(){return this.state.failed?null:this.props.children;} }
export default function WarungPintarWorldPage(){
  const navigate=useNavigate(),params=useMemo(()=>new URLSearchParams(window.location.search),[]),reduced=useMemo(prefersReducedMotion,[]),webgl=useMemo(hasWebGL,[]);
  const debug=params.get('debug')==='1',tierLocked=['high','medium','low'].includes(params.get('tier'));
  const lowPower=useMemo(()=>innerWidth<768||(navigator.deviceMemory&&navigator.deviceMemory<=2)||(navigator.hardwareConcurrency&&navigator.hardwareConcurrency<=2),[]);
  const [tier,setTier]=useState(()=>pickTier(params)),[mode,setMode]=useState(()=>params.get('plain')==='1'?'plain':(!webgl||reduced||lowPower)?'still':'3d'),[paused,setPaused]=useState(false),[ready,setReady]=useState(false),[notice,setNotice]=useState(false),[generation,setGeneration]=useState(0),[moving,setMoving]=useState(false),[view,setView]=useState({}),[leaving,setLeaving]=useState(false),[transitionDone,setTransitionDone]=useState(false);
  const anchorRef=useRef({on:false}),pinRefs=useRef({}),inspectRef=useRef(null),posterRef=useRef(null),exitTimer=useRef(null);
  const entry=useMemo(()=>{try{const e=JSON.parse(sessionStorage.getItem('warungEntry'));sessionStorage.removeItem('warungEntry');return e&&Date.now()-e.at<10000?e:null;}catch{return null;}},[]);
  const sim=useMemo(()=>{const s=createSimulation({seed:20260301});const skip=debug?Math.min(1200,Math.max(0,Number(params.get('t'))||0)):0;for(let i=0;i<skip*60;i++)s.tick();return s;},[debug,params]);
  const exit=useCallback(()=>{if(leaving)return;setLeaving(true);const el=posterRef.current;if(el&&entry&&!reduced){el.style.opacity='1';el.animate([{transform:'none',opacity:1},{transform:`translate(${entry.x}px,${entry.y}px) scale(${entry.width/innerWidth},${entry.height/innerHeight})`,opacity:.7}],{duration:500,fill:'forwards',easing:'ease-in-out'});}exitTimer.current=setTimeout(()=>entry&&window.history.state?.idx>0?navigate(-1):navigate('/#companies'),reduced?150:500);},[entry,leaving,navigate,reduced]);
  const failure=useCallback(()=>{setMode('still');setReady(false);setMoving(false);},[]),loaded=useCallback(()=>setReady(true),[]),downgrade=useCallback(()=>{setTier(t=>t==='high'?'medium':'low');setNotice(true);},[]);
  useEffect(()=>{const old=document.title;document.title=content.pageTitle;const lenis=getLenis();lenis?.stop();return()=>{document.title=old;lenis?.start();clearTimeout(exitTimer.current);};},[]);
  useEffect(()=>{if(!notice)return;const id=setTimeout(()=>setNotice(false),5000);return()=>clearTimeout(id);},[notice]);
  useEffect(()=>{if(mode!=='3d'||ready)return;const timeout=setTimeout(failure,45000);return()=>clearTimeout(timeout);},[mode,ready,failure,generation]);
  useEffect(()=>{const el=posterRef.current;if(!entry||reduced||!el){setTransitionDone(true);return;}const animation=el.animate([{transform:`translate(${entry.x}px,${entry.y}px) scale(${entry.width/innerWidth},${entry.height/innerHeight})`},{transform:'none'}],{duration:1200,easing:'cubic-bezier(.65,0,.35,1)',fill:'both'});animation.onfinish=()=>setTransitionDone(true);return()=>animation.cancel();},[entry,reduced]);
  const start=()=>{setTier('low');setReady(false);setMode('3d');setGeneration(g=>g+1);setTransitionDone(true);};
  const readText=()=>{sim.endVisitor();setMode('plain');};
  return <main className={`wp-world ${leaving?'is-leaving':''}`} data-lenis-prevent data-testid="warungpintar-world-page" data-mode={mode} data-tier={tier}>
    {mode==='plain'?<PlainArticle debug={debug} onBack={()=>setMode('still')}/>:<>
      {mode==='3d'&&<WorldBoundary key={generation} onFailure={failure}><Suspense fallback={null}><World sim={sim} tierName={tier} tierLocked={tierLocked} debug={debug} reduced={reduced} paused={paused} setPaused={setPaused} onReady={loaded} onDowngrade={downgrade} onFailure={failure} view={view} anchorRef={anchorRef} pinRefs={pinRefs} inspectRef={inspectRef} onMoving={setMoving}/></Suspense></WorldBoundary>}
      <WorldUI sim={sim} mode={mode} ready={ready} debug={debug} reduced={reduced} paused={paused} setPaused={setPaused} onExit={exit} onLoad={start} onPlain={readText} onView={setView} anchorRef={anchorRef} pinRefs={pinRefs} moving={moving} onInspectRef={inspectRef} webgl={webgl} notice={notice}/>
    </>}
    <div ref={posterRef} className={`wp-poster wp-transition ${(mode!=='3d'||ready&&transitionDone)&&!leaving?'is-done':''}`} data-testid="warungpintar-world-loading" aria-hidden={mode!=='3d'||ready} aria-busy={mode==='3d'&&!ready} onClick={()=>{posterRef.current?.getAnimations().forEach(a=>a.finish());setTransitionDone(true);}}><img src={content.images.overview} alt="" fetchPriority="high" data-testid="warungpintar-world-poster"/><div className="wp-poster-caption"><div className="wp-loading-track"/><p role="status" data-testid="warungpintar-loading-text">{content.loader}</p></div></div>
  </main>;
}
