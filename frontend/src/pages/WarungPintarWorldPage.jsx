import { Component,lazy,Suspense,useCallback,useEffect,useMemo,useState } from 'react';
import { useNavigate } from 'react-router-dom';
import { ArrowLeft,Pause,Play,RotateCcw } from 'lucide-react';
import { Button } from '@/components/ui/button';
import { getLenis } from '@/lib/smoothScroll';
import { hasWebGL,pickTier,prefersReducedMotion } from '@/worlds/_shared/quality';
import { createSimulation } from '@/worlds/warungpintar/sim/simulation';
import { warungPintarWorldContent as content } from '@/worlds/warungpintar/warungPintarWorldContent';
import { WARUNG_WORLD } from '@/constants/testIds/warungPintarWorld';
import '@/worlds/warungpintar/warungpintar.css';
const World=lazy(()=>import('@/worlds/warungpintar/WarungPintarWorld').then(m=>({default:m.WarungPintarWorld})));
class WorldBoundary extends Component {
  state={failed:false};static getDerivedStateFromError(){return {failed:true};}
  componentDidCatch(){this.props.onFailure();}
  render(){return this.state.failed?null:this.props.children;}
}
export default function WarungPintarWorldPage(){
  const navigate=useNavigate(),params=useMemo(()=>new URLSearchParams(window.location.search),[]),reduced=useMemo(prefersReducedMotion,[]),webgl=useMemo(hasWebGL,[]);
  const debug=params.get('debug')==='1',tierLocked=['high','medium','low'].includes(params.get('tier'));
  const [tier,setTier]=useState(()=>pickTier(params)),[mode,setMode]=useState(()=>!webgl?'error':reduced?'still':'3d'),[paused,setPaused]=useState(false),[ready,setReady]=useState(false),[notice,setNotice]=useState(false),[generation,setGeneration]=useState(0);
  const sim=useMemo(()=>{const s=createSimulation({seed:20260301});const skip=debug?Math.min(1200,Math.max(0,Number(params.get('t'))||0)):0;for(let i=0;i<skip*60;i++)s.tick();return s;},[debug,params]);
  const exit=useCallback(()=>navigate('/#companies'),[navigate]);const failure=useCallback(()=>{setMode('error');setReady(false);},[]);
  const loaded=useCallback(()=>setReady(true),[]),downgrade=useCallback(()=>{setTier(t=>t==='high'?'medium':'low');setNotice(true);},[]);
  useEffect(()=>{const old=document.title;document.title=content.pageTitle;const lenis=getLenis();lenis?.stop();return()=>{document.title=old;lenis?.start();};},[]);
  useEffect(()=>{if(!notice)return;const id=setTimeout(()=>setNotice(false),5000);return()=>clearTimeout(id);},[notice]);
  useEffect(()=>{const key=e=>{if(e.key==='Escape')exit();if(e.code==='Space'&&!e.repeat&&!['BUTTON','INPUT','A','TEXTAREA'].includes(e.target.tagName)){e.preventDefault();setPaused(p=>!p);}};window.addEventListener('keydown',key);return()=>window.removeEventListener('keydown',key);},[exit]);
  useEffect(()=>{if(mode!=='3d'||ready)return;const timeout=setTimeout(failure,45000);return()=>clearTimeout(timeout);},[mode,ready,failure,generation]);
  const start=()=>{setReady(false);setMode('3d');setGeneration(g=>g+1);};
  return <main className="wp-world" data-lenis-prevent data-testid={WARUNG_WORLD.page}>
    {mode==='3d'&&<WorldBoundary key={generation} onFailure={failure}><Suspense fallback={null}><World sim={sim} tierName={tier} tierLocked={tierLocked} debug={debug} reduced={reduced} paused={paused} setPaused={setPaused} onReady={loaded} onDowngrade={downgrade} onFailure={failure}/></Suspense></WorldBoundary>}
    {((mode==='3d'&&!ready)||mode!=='3d')&&<section className={`wp-poster ${mode!=='3d'?'is-still':''}`} data-testid={mode==='error'?WARUNG_WORLD.error:WARUNG_WORLD.loader} aria-busy={mode==='3d'}>
      <img src={content.images.overview} alt={mode==='3d'?'':content.sceneLabel} fetchPriority="high" data-testid={WARUNG_WORLD.poster}/>
      <div className="wp-poster-caption">
        {mode==='3d'?<><div className="wp-loading-track"/><p data-testid="warungpintar-loading-text" role="status">{content.loader}</p></>:<><p data-testid="warungpintar-fallback-message">{mode==='still'?content.reduced:content.unsupported}</p>{webgl&&<Button className="wp-button wp-primary" onClick={start} data-testid={WARUNG_WORLD.load}>{mode==='error'?<RotateCcw/>:<Play/>}{mode==='error'?content.retry:content.load3d}</Button>}</>}
      </div>
    </section>}
    <header className="wp-chrome">
      <Button variant="ghost" className="wp-button" onClick={exit} data-testid={WARUNG_WORLD.back}><ArrowLeft aria-hidden="true"/><span>{content.back}</span></Button>
      <div className="wp-wordmark" data-testid={WARUNG_WORLD.label}><span>{content.label}</span><span className="wp-subtitle">{content.subtitle}</span></div>
      {mode==='3d'?<Button variant="ghost" className="wp-button wp-pause" onClick={()=>setPaused(v=>!v)} aria-pressed={paused} aria-label={paused?content.play:content.pause} data-testid={WARUNG_WORLD.pause}>{paused?<Play aria-hidden="true"/>:<Pause aria-hidden="true"/>}<span>{paused?content.play:content.pause}</span></Button>:<span className="wp-control-spacer"/>}
    </header>
    {mode==='3d'&&ready&&<footer className="wp-footer"><p data-testid={WARUNG_WORLD.hint}>{content.hint}</p><span className="wp-live-dot" aria-hidden="true"/><p role="status" data-testid={WARUNG_WORLD.status}>{paused?content.paused:content.subtitle}</p></footer>}
    {notice&&<p className="wp-notice" role="status" data-testid="warungpintar-quality-notice">{content.lowerQuality}</p>}
  </main>;
}
