// Pure-JS deterministic street simulation. No renderer, DOM, timers or Three imports.
// All pools are fixed. Customers, vehicles and workers own explicit state machines.
import { L, KIOSKS, SOURCES, local } from './layout';
import { T } from './timings';
import { LOOP, curve, routeBetween, angle, clamp, pointBoxDist, boxGap } from './paths';
export function mulberry32(a){return ()=>{let t=a+=0x6D2B79F5;t=Math.imul(t^t>>>15,t|1);t^=t+Math.imul(t^t>>>7,t|61);return ((t^t>>>14)>>>0)/4294967296;};}
const D=Math.hypot;
const WALK_STATES=['ENTER','WALK_TO_KIOSK','WALK_OUT','TO_BENCH','CARRY','WALK'];
const STOPS=KIOSKS.map(k=>LOOP.nearest(k.delivery));
export const getSources = kioskId => ['GROSIR','GUDANG','DEPOT'].map((id,i)=>({id,kioskId,fit:['nearby','routed','brand'][i]}));
export function chooseSource(order){if(order.promotion && order.sequence%3===0)return 'DEPOT';if(order.batchSize>=2)return 'GUDANG';return order.kioskId<2?'GROSIR':'GUDANG';}
function actor(id,kind,home,extra={}){return {id,kind,x:home.x,z:home.z,yaw:home.yaw||0,home:{...home},state:'IDLE',pose:'IDLE',poseT:0,speed:0,phase:0,visible:true,alpha:1,bag:false,carry:null,seed:id*1.713,timer:0,target:null,waypoints:[],path:null,pathS:0,seated:false, ...extra};}
export function createSimulation({seed=20260301,lite=false}={}){
  const rand=mulberry32(seed),listeners=new Map();let accumulator=0,orderId=0,routeId=0,lastDepot=-T.depotCooldown,customerCursor=0;
  const kiosks=KIOSKS.map((k,i)=>({...k,stock:[4,3,4,3,4,4][i],pending:null,restocks:0,sales:0,saleAt:-100,refillAt:-100,refillTimer:0,refilling:false,promoUntil:0}));
  const owners=kiosks.map(k=>actor(k.id,'owner',k.owner,{kiosk:k.id,yaw:k.yaw,phone:true}));
  const customers=Array.from({length:6},(_,i)=>actor(6+i,'customer',L.entries[i%2],{state:'ENTER',timer:i*2,kiosk:i,visit:0,alpha:0,walkSpeed:(i===2?T.elder:T.walk)*(0.96+rand()*0.08)}));
  const staff=[actor(12,'grosir',SOURCES.GROSIR.worker),actor(13,'picker',SOURCES.GUDANG.worker),actor(14,'planner',L.planner),actor(15,'rep',local(kiosks[5],-0.65,1.5),{kiosk:5})];
  const homes=[{...SOURCES.GUDANG.bay,yaw:0},{...SOURCES.DEPOT.bay,yaw:0},{...L.overflow,yaw:0},{x:-3.65,z:-4.2,yaw:0},{x:-5.45,z:-3.7,yaw:0}];
  const vehicles=homes.map((h,i)=>({id:i,kind:i<3?'van':'bike',source:i===1?'DEPOT':i<3?'GUDANG':'GROSIR',...h,home:h,hl:i<3?0.85:0.52,hw:i<3?0.43:0.25,state:'PARKED',speed:0,dist:0,curv:0,accel:0,door:0,signal:0,brakeAt:-100,route:null,segment:0,pathS:0,timer:0,job:null,waiting:0,trips:0,crates:[]}));
  const couriers=vehicles.map(v=>actor(16+v.id,'courier',v,{vehicle:v.id,seated:true,pose:v.kind==='van'?'SIT_DRIVE':'RIDE'}));
  const agents=[...owners,...customers,...staff,...couriers];
  const crates=Array.from({length:24},(_,id)=>({id,state:'SOURCE',vehicle:null,kiosk:null,holder:null}));
  const sim={seed,lite,time:0,steps:0,timeScale:1,timeScaleTarget:1,kiosks,agents,customers,owners,vehicles,crates,jobs:[],history:[],routes:[],reservations:{},
    stats:{visits:0,entered:6,left:0,jobsDone:0,routesDone:0,watchdog:0,mergeMaxWait:0,sourceUses:{GROSIR:0,GUDANG:0,DEPOT:0},minFigure:Infinity,minFigureVehicle:Infinity,minVehicle:Infinity},
    fx:{hologram:{on:false,kiosk:1,source:'GUDANG',at:-100},glyphs:Array.from({length:4},()=>({kind:'sale',at:-100,from:{x:0,z:0},to:{x:0,z:0},kiosk:0})),glyphCursor:0},
    on(event,fn){if(!listeners.has(event))listeners.set(event,new Set());listeners.get(event).add(fn);return ()=>listeners.get(event)?.delete(fn);},
    getSources, requestRestock(kioskId){const k=kiosks[kioskId];if(!k||k.pending!=null)return false;k.stock=Math.min(k.stock,T.low);return true;},
    setPaused(p){sim.timeScaleTarget=p?0:1;},
    tick,advance(dt){sim.timeScale+=(sim.timeScaleTarget-sim.timeScale)*Math.min(1,dt/0.3);if(sim.timeScaleTarget===0&&sim.timeScale<0.001)sim.timeScale=0;accumulator+=Math.min(dt,0.25)*sim.timeScale;while(accumulator>=T.step){tick();accumulator-=T.step;}},
    counts:()=>({agents:agents.length,vehicles:vehicles.length,crates:crates.length,slots:60,bags:6}),
    snapshot:()=>({time:sim.time,kiosks:kiosks.map(k=>({stock:k.stock,sales:k.sales,restocks:k.restocks})),vehicles:vehicles.map(v=>({state:v.state,x:v.x,z:v.z,trips:v.trips})),stats:JSON.parse(JSON.stringify(sim.stats))}),
  };
  function emit(type,data={}){const ev={type,time:sim.time,...data};listeners.get(type)?.forEach(fn=>fn(ev));return ev;}
  function event(job,type){job.events.push({type,time:sim.time});emit(type,{job:job.id,kiosk:job.kiosk,source:job.source});}
  function reserve(key,id){if(sim.reservations[key]!=null && sim.reservations[key]!==id)return false;sim.reservations[key]=id;return true;}
  function release(key,id){if(sim.reservations[key]===id)delete sim.reservations[key];}
  function glyph(kind,from,to,kiosk=0){const f=sim.fx.glyphs[sim.fx.glyphCursor++%4];Object.assign(f,{kind,from:{x:from.x,z:from.z},to:{x:to.x,z:to.z},kiosk,at:sim.time});}
  function pose(a,p){if(a.pose!==p){a.pose=p;a.poseT=0;}}
  function state(a,s,duration=0){a.state=s;a.timer=duration;a.poseT=0;}
  function walk(a,target,next='IDLE'){
    a.waypoints=[];
    if(a.kind==='customer'||a.kind==='rep'){
      const direction=target.x>=a.x?1:-1;
      const frontage=kiosks.map(k=>local(k,0,2.9+direction*0.38));
      const near=p=>{let id=0,d=Infinity;frontage.forEach((q,i)=>{const v=D(q.x-p.x,q.z-p.z);if(v<d){id=i;d=v;}});return id;};
      const start=near(a),end=near(target),dir=start<=end?1:-1;
      for(let i=start;;i+=dir){a.waypoints.push({...frontage[i]});if(i===end)break;}
    }
    a.waypoints.push({...target});a.target=a.waypoints.shift();a.next=next;a.stall=0;a.progressAt={x:a.x,z:a.z};pose(a,'WALK');
  }
  function advanceWalker(a,dt){
    if(!a.target){a.speed=0;return true;}
    const dx=a.target.x-a.x,dz=a.target.z-a.z,d=D(dx,dz),v=a.walkSpeed||T.walk;
    if(d<(a.waypoints.length?0.42:0.16)){a.target=a.waypoints.shift()||null;a.speed=0;return !a.target;}
    let ux=dx/d,uz=dz/d,avoid=0;
    for(const b of agents){if(b===a||b.seated||b.alpha<0.1)continue;const bx=b.x-a.x,bz=b.z-a.z,dist=D(bx,bz);if(dist<1.0&&dist>0.01&&(bx*ux+bz*uz)/dist>0.25)avoid=Math.max(avoid,(1-dist)*4);}
    // Both approaching pedestrians keep right; asymmetric side steering prevents the
    // head-on equilibrium that a distance-only projection solver cannot escape.
    if(avoid>0){const x=ux+uz*avoid,z=uz-ux*avoid,n=D(x,z);ux=x/n;uz=z/n;}
    let step=Math.min(d,v*dt);const nx=a.x+ux*step,nz=a.z+uz*step;
    if(vehicles.some(v=>v.speed>0.03&&D(nx-v.x,nz-v.z)<3&&pointBoxDist(nx,nz,v)<0.85))step=0;
    a.x+=ux*step;a.z+=uz*step;a.speed=step/dt;a.phase+=step*5.5;a.yaw+=clamp(angle(Math.atan2(ux,uz)-a.yaw),-dt*6,dt*6);return false;
  }
  function pickKiosk(a){let options=kiosks.filter(k=>(!sim.visitor||k.id!==sim.visitor.kiosk)&&k.stock>=2&&(sim.reservations['counter'+k.id]==null||k.queue.some((_,i)=>sim.reservations['queue'+k.id+'-'+i]==null)));if(!options.length)return false;
    const demand=k=>k.id===1?26:k.id===3?24:0;
    options.sort((a,b)=>(a.sales-demand(a))-(b.sales-demand(b)));
    const k=options[Math.min(options.length-1,Math.floor(rand()*Math.min(2,options.length)))];
    a.kiosk=k.id;a.queueSlot=null;
    if(!reserve('counter'+k.id,a.id)){
      const q=k.queue.findIndex((_,i)=>sim.reservations['queue'+k.id+'-'+i]==null);
      if(q<0)return false;reserve('queue'+k.id+'-'+q,a.id);a.queueSlot=q;
    }
    state(a,'WALK_TO_KIOSK');walk(a,a.queueSlot==null?k.counter:k.queue[a.queueSlot]);return true;
  }
  function updateCustomer(a,dt){a.timer-=dt;const k=kiosks[a.kiosk];
    switch(a.state){
      case 'ENTER':if(a.timer<=0){a.alpha=Math.min(1,a.alpha+dt/T.fade);if(a.alpha===1)pickKiosk(a);}break;
      case 'WALK_TO_KIOSK':if(advanceWalker(a,dt)){if(a.queueSlot!=null){state(a,'QUEUE');pose(a,'IDLE');}else{state(a,'BROWSE',T.browse);a.yaw=k.yaw+Math.PI;pose(a,'BROWSE');pose(owners[k.id],'WAVE');}}break;
      case 'QUEUE':if(reserve('counter'+k.id,a.id)){release('queue'+k.id+'-'+a.queueSlot,a.id);a.queueSlot=null;state(a,'WALK_TO_KIOSK');a.waypoints=[];a.target={...k.counter};pose(a,'WALK');}break;
      case 'BROWSE':if(a.timer<=0){state(a,'ORDER',T.order);pose(owners[k.id],'TAKE_FROM_SHELF');}break;
      case 'ORDER':if(a.timer<=0){state(a,'PAY',T.pay);pose(a,'PAY');pose(owners[k.id],'HAND_OVER');}break;
      case 'PAY':if(a.timer<=0){if(k.stock>1||(sim.visitor?.type==='serve'&&sim.visitor.customer===a.id&&k.stock>0)){k.stock--;k.sales++;k.saleAt=sim.time;sim.stats.visits++;glyph('sale',k.owner,k.owner,k.id);emit('SALE',{kiosk:k.id});}a.bag=true;state(a,'RECEIVE_BAG',T.bag+T.record);pose(a,'HAND_OVER');pose(owners[k.id],'TAP_PHONE');}break;
      case 'RECEIVE_BAG':if(a.timer<=0){release('counter'+k.id,a.id);pose(owners[k.id],'IDLE');const seat=rand()<0.4?L.seats.findIndex((_,i)=>sim.reservations['seat'+i]==null):-1;
          if(seat>=0){reserve('seat'+seat,a.id);a.seat=seat;state(a,'TO_BENCH');walk(a,L.seats[seat]);}else leave(a);
        }break;
      case 'TO_BENCH':if(advanceWalker(a,dt)){state(a,'SIT_CHAT',8+rand()*6);a.yaw=0.25;pose(a,'SIT_CHAT');}break;
      case 'SIT_CHAT':if(a.timer<=0){release('seat'+a.seat,a.id);leave(a);}break;
      case 'WALK_OUT':if(advanceWalker(a,dt)){state(a,'LEAVE',T.fade);pose(a,'IDLE');}break;
      case 'LEAVE':a.alpha=Math.max(0,a.timer/T.fade);if(a.timer<=0){sim.stats.left++;a.visit++;a.bag=false;state(a,'ENTER',1+rand()*2);sim.stats.entered++;}break;
      default:break;
    }
  }
  function leave(a){state(a,'WALK_OUT');const end=a.kiosk<3?0:1;a.exit=end;walk(a,L.entries[end]);}
  function newOrder(k){const j={id:++orderId,kiosk:k.id,source:null,status:'PENDING',created:sim.time,events:[],vehicle:null,crate:null};k.pending=j.id;sim.jobs.push(j);event(j,'LOW');event(j,'ORDER');pose(owners[k.id],'TAP_PHONE');return j;}
  function chooseJobs(){if(sim.visitor)return;for(const k of kiosks){if(k.stock<=T.low&&k.pending==null&&!k.refilling)newOrder(k);}
    const pending=sim.jobs.filter(j=>j.status==='PENDING');if(!pending.length||sim.time-pending[0].created<T.batch)return;
    const eligible=pending.filter(j=>sim.time-j.created>=T.batch);
    for(const j of eligible){const k=kiosks[j.kiosk];j.source=chooseSource({kioskId:k.id,sequence:j.id,promotion:k.promoUntil>sim.time||j.id%3===0,batchSize:eligible.filter(x=>Math.abs(x.created-j.created)<=T.batch).length});
      if(j.source==='DEPOT'&&sim.time-lastDepot<T.depotCooldown)j.source=k.id<2?'GROSIR':'GUDANG';
      j.status='QUEUED';event(j,'SOURCE_CHOSEN');glyph('order',k.owner,SOURCES[j.source],k.id);if(k.hero)Object.assign(sim.fx.hologram,{on:true,kiosk:k.id,source:j.source,at:sim.time});}
  }
  function launch(){
    for(const source of ['GUDANG','GROSIR','DEPOT']){
      if(vehicles.some(v=>v.source===source&&v.job))continue;
      if(source==='DEPOT'&&sim.time-lastDepot<T.depotCooldown&&!sim.jobs.some(j=>j.source==='DEPOT'&&j.visitor&&j.status==='QUEUED'))continue;
      const jobs=sim.jobs.filter(j=>j.status==='QUEUED'&&j.source===source).slice(0,source==='GROSIR'?1:4);if(!jobs.length)continue;
      const v=vehicles.filter(v=>v.source===source&&!v.job).sort((a,b)=>a.trips-b.trips)[0];if(!v)continue;
      // Sources prepare in parallel. The merge is reserved only at departure, so a
      // loaded bike/van never holds the road while another source is still packing.
      reserve('bay'+source,v.id);
      jobs.sort((a,b)=>STOPS[a.kiosk]-STOPS[b.kiosk]);
      v.job={id:++routeId,jobs,source,stop:0,events:[],created:sim.time};sim.routes.push(v.job);if(sim.routes.length>80)sim.routes.shift();
      v.timer=source==='GROSIR'?T.pack:T.pick+T.load;v.state=source==='GROSIR'?'PACKING':'LOADING';v.door=1;
      for(const j of jobs){j.status='ACTIVE';j.vehicle=v.id;const c=crates.find(c=>c.state==='SOURCE');c.state='VEHICLE';c.vehicle=v.id;c.kiosk=j.kiosk;j.crate=c.id;v.crates.push(c.id);event(j,source==='GROSIR'?'PACK':'PICK');}
      if(source==='DEPOT')lastDepot=sim.time;
    }
  }
  function buildRoute(v){const route=[];const begin=LOOP.at(0);route.push({path:curve([v.home,{x:v.home.x,z:-1.9},{x:-2.8,z:-2.15},begin]),type:'ENTRY'});
    let at=0;
    for(const job of v.job.jobs){let s=STOPS[job.kiosk];if(s<at)s+=LOOP.len;const pts=[];for(let n=at;n<s;n+=0.15)pts.push({...LOOP.at(n%LOOP.len)});pts.push({...LOOP.at(s%LOOP.len)});
      if(pts.length>=2)route.push({path:curve(pts),type:'LANE'});
      const stop=kiosks[job.kiosk].delivery;route.push({path:routeBetween(LOOP.at(s%LOOP.len),stop),type:'DOCK',job});route.push({wait:true,type:'UNLOAD',job});route.push({path:routeBetween(stop,LOOP.at((s+0.7)%LOOP.len)),type:'UNDOCK'});at=s+0.7;
    }
    const pts=[];for(let n=at;n<LOOP.len;n+=0.15)pts.push({...LOOP.at(n)});pts.push({...LOOP.at(LOOP.len)});if(pts.length>=2)route.push({path:curve(pts),type:'LANE'});
    route.push({path:curve([LOOP.at(LOOP.len),{x:-2.8,z:-2.15},{x:v.home.x,z:-1.9},v.home]),type:'RETURN'});return route;
  }
  const sample={x:0,z:0,yaw:0};
  function updateVehicle(v,dt){
    const courier=couriers[v.id];
    if(!v.job){v.speed=0;return;}
    v.timer-=dt;
    if(v.state==='LOADING'||v.state==='PACKING'){
      pose(staff[v.source==='GROSIR'?0:1],v.timer>3?'SCAN':'LIFT');
      if(v.timer<=0){for(const j of v.job.jobs){if(v.kind==='van'){event(j,'LOAD');event(j,'ROUTE');}}pose(staff[2],'TAP_TABLET');v.state='ROUTE_PLANNED';v.timer=T.route+T.signal;v.route=buildRoute(v);v.segment=0;v.pathS=0;}return;
    }
    if(v.state==='ROUTE_PLANNED'){v.door=Math.max(0,v.door-dt*2);v.signal=1;if(v.timer<=0&&reserve('loop',v.id)){v.state='DEPARTING';v.signal=0;release('bay'+v.source,v.id);for(const j of v.job.jobs)event(j,'DEPART');}return;}
    const seg=v.route[v.segment];
    if(!seg){finishRoute(v);return;}
    if(seg.wait){
      const job=seg.job,k=kiosks[job.kiosk],elapsed=T.unload-v.timer;
      v.speed=0;v.door=Math.min(1,v.door+dt*2);courier.seated=false;
      const side={x:v.x-Math.cos(v.yaw)*1.1,z:v.z+Math.sin(v.yaw)*1.1};
      // Carry beside the stationary vehicle (never through its OBB).
      if(!courier.target && elapsed<0.1){courier.x=side.x;courier.z=side.z;courier.yaw=k.yaw;courier.carry=job.crate;crates[job.crate].state='CARRIED';crates[job.crate].holder=courier.id;}
      pose(courier,elapsed<1?'OPEN_DOORS':elapsed<3.5?'HAND_OVER':'TAP_PHONE');pose(owners[k.id],elapsed<3.5?'HAND_OVER':'NOD');
      if(v.timer<=0){event(job,'HANDOVER');event(job,'DELIVERY_CHECK');glyph('check',courier,SOURCES[v.source],k.id);k.refilling=true;k.refillTimer=T.refill;k.refillAt=sim.time;job.status='REFILLING';crates[job.crate].state='KIOSK';courier.carry=null;courier.seated=true;v.door=0;release('stop'+k.id,v.id);v.segment++;v.pathS=0;v.state='TO_STOP';}
      return;
    }
    courier.seated=true;
    const remaining=seg.path.len-v.pathS,ending=seg.type==='DOCK'||seg.type==='RETURN';
    const max=v.kind==='van'?T.van:T.bike;
    let target=Math.min(max,ending?Math.sqrt(Math.max(0,2*T.brake*remaining)):max);
    const ahead=seg.path.at(Math.min(seg.path.len,v.pathS+0.3),sample),turn=angle(ahead.yaw-v.yaw);if(Math.abs(turn)>0.35)target=Math.min(target,0.8);
    const old=v.speed;v.speed+=clamp(target-v.speed,-T.brake*dt,T.accel*dt);v.accel=(v.speed-old)/dt;
    const move=Math.min(remaining,Math.max(0.08,v.speed)*dt);v.pathS+=move;v.dist+=move;seg.path.at(v.pathS,sample);
    v.x=sample.x;v.z=sample.z;v.curv=angle(sample.yaw-v.yaw)/Math.max(0.1,move);v.yaw+=clamp(angle(sample.yaw-v.yaw),-dt*3,dt*3);
    v.state=seg.type==='RETURN'?'RETURNING':seg.type==='ENTRY'?'DEPARTING':'TO_STOP';
    if(v.pathS>=seg.path.len-0.001){v.segment++;v.pathS=0;const next=v.route[v.segment];if(next?.wait){reserve('stop'+next.job.kiosk,v.id);v.state='UNLOADING';v.timer=T.unload;v.brakeAt=sim.time;v.speed=0;event(next.job,'ARRIVE');}}
  }
  function finishRoute(v){for(const j of v.job.jobs){event(j,'RETURNED');j.returned=true;const c=crates[j.crate];Object.assign(c,{state:'SOURCE',vehicle:null,kiosk:null,holder:null});if(j.status==='DONE')archive(j);}
    v.trips++;sim.stats.routesDone++;v.state='PARKED';v.job=null;v.route=null;v.crates.length=0;v.speed=0;v.door=0;v.x=v.home.x;v.z=v.home.z;v.yaw=v.home.yaw;release('loop',v.id);pose(staff[0],'IDLE');pose(staff[1],'IDLE');pose(staff[2],'IDLE');}
  function archive(j){sim.history.push(j);if(sim.history.length>300)sim.history.shift();sim.jobs=sim.jobs.filter(a=>a.id!==j.id);}
  function refill(dt){for(const k of kiosks){if(!k.refilling)continue;pose(owners[k.id],'RESTOCK');k.refillTimer-=dt;if(k.refillTimer<=0){k.refillTimer+=T.refill;k.stock=Math.min(10,k.stock+1);k.refillAt=sim.time;if(k.stock>=10){k.refilling=false;k.restocks++;const j=sim.jobs.find(j=>j.id===k.pending);k.pending=null;if(j){k.lastSource=j.source;event(j,'RESTOCK');j.status='DONE';sim.stats.jobsDone++;sim.stats.sourceUses[j.source]++;if(j.returned)archive(j);}pose(owners[k.id],'IDLE');}}}}
  function staffUpdate(dt){const rep=staff[3];rep.timer-=dt;if(rep.target){if(advanceWalker(rep,dt)){rep.timer=4;pose(rep,'TAP_TABLET');kiosks[rep.kiosk].promoUntil=sim.time+10;}}else if(rep.timer<=0){rep.kiosk=(rep.kiosk+1)%6;walk(rep,local(kiosks[rep.kiosk],-0.7,1.55));rep.timer=6;}
    for(const v of vehicles){const a=couriers[v.id];if(a.seated){a.x=v.x;a.z=v.z;a.yaw=v.yaw;pose(a,v.kind==='van'?'SIT_DRIVE':'RIDE');a.speed=0;}}
  }
  function separation(){
    const active=agents.filter(a=>a.visible&&!a.seated&&a.alpha>0.05);
    // Small deterministic projected constraints; a carrier has priority over a walker.
    for(let pass=0;pass<12;pass++){
      for(const a of active)for(const v of vehicles){const d=pointBoxDist(a.x,a.z,v);if(d<0.455){let dx=a.x-v.x,dz=a.z-v.z;let sx=dx*Math.cos(v.yaw)-dz*Math.sin(v.yaw),fz=dx*Math.sin(v.yaw)+dz*Math.cos(v.yaw);const cx=clamp(sx,-v.hw,v.hw),cz=clamp(fz,-v.hl,v.hl);let nx=sx-cx,nz=fz-cz,m=D(nx,nz);if(m<0.0001){nx=sx>=0?1:-1;nz=0;m=1;}sx=cx+nx/m*0.46;fz=cz+nz/m*0.46;a.x=v.x+Math.cos(v.yaw)*sx+Math.sin(v.yaw)*fz;a.z=v.z-Math.sin(v.yaw)*sx+Math.cos(v.yaw)*fz;}}
      for(let i=0;i<active.length;i++)for(let j=i+1;j<active.length;j++){const a=active[i],b=active[j];let dx=b.x-a.x,dz=b.z-a.z,d=D(dx,dz);if(d<0.56){if(d<1e-5){dx=1;dz=0;d=1;}const m=(0.561-d)/2;a.x-=dx/d*m;a.z-=dz/d*m;b.x+=dx/d*m;b.z+=dz/d*m;}}
    }
  }
  function monitorProgress(dt){
    for(const a of agents){if(!a.target){a.stall=0;continue;}const p=a.progressAt||a;
      if(D(a.x-p.x,a.z-p.z)>0.12){a.progressAt={x:a.x,z:a.z};a.stall=0;}
      else a.stall=(a.stall||0)+dt;
      if(a.stall>8){sim.stats.watchdog++;a.stall=0;const t=a.target;a.target={x:t.x+0.2,z:t.z+0.15};a.waypoints.unshift(t);}
    }
    for(const v of vehicles){v.waiting=v.job&&v.speed<0.03&&['TO_STOP','DEPARTING','RETURNING'].includes(v.state)?v.waiting+dt:0;sim.stats.mergeMaxWait=Math.max(sim.stats.mergeMaxWait,v.waiting);}
  }
  function tick(){const dt=T.step;sim.steps++;sim.time=sim.steps*T.step;for(const a of agents)a.poseT+=dt;
    visitorUpdate();customers.forEach(a=>updateCustomer(a,dt));refill(dt);chooseJobs();launch();vehicles.forEach(v=>updateVehicle(v,dt));staffUpdate(dt);separation();monitorProgress(dt);
    sim.fx.hologram.on=sim.time-sim.fx.hologram.at<2.2;
  }
  // Public geometry inspection for the independent accelerated safety tests.
  sim.safety=()=>{const active=agents.filter(a=>a.visible&&!a.seated&&a.alpha>0.05);let ff=Infinity,fv=Infinity,vv=Infinity;
    for(let i=0;i<active.length;i++){for(let j=i+1;j<active.length;j++)ff=Math.min(ff,D(active[i].x-active[j].x,active[i].z-active[j].z));for(const v of vehicles)fv=Math.min(fv,pointBoxDist(active[i].x,active[i].z,v));}
    for(let i=0;i<vehicles.length;i++)for(let j=i+1;j<vehicles.length;j++)vv=Math.min(vv,boxGap(vehicles[i],vehicles[j]));return {ff,fv,vv};};
  // Visitor hooks are dormant in the background simulation. They reuse the same
  // reservations, routes and state machines rather than teleporting any actors.
  sim.visitor=null;
  sim.beginRestock=(kiosk=1)=>{sim.endVisitor();sim.visitor={type:'restock',kiosk,source:null,job:null,stage:0,waiting:false};};
  sim.chooseVisitorSource=source=>{if(sim.visitor?.type!=='restock'||!SOURCES[source]||sim.visitor.source)return false;sim.visitor.source=source;return true;};
  sim.beginServe=()=>{sim.endVisitor();sim.visitor={type:'serve',kiosk:3,customer:null,stage:'walking',count:0,handed:false};};
  sim.handOver=()=>{const v=sim.visitor;if(v?.type!=='serve'||v.stage!=='ready')return false;v.handed=true;v.stage='serving';return true;};
  sim.serveAnother=()=>{const v=sim.visitor;if(v?.type!=='serve'||v.stage!=='served'||v.count>=3)return false;v.customer=null;v.handed=false;v.stage='walking';return true;};
  sim.endVisitor=()=>{sim.visitor=null;};
  function forcedOrder(k,source){const j=newOrder(k);j.source=source;j.status='QUEUED';j.visitor=true;event(j,'SOURCE_CHOSEN');glyph('order',k.owner,SOURCES[source],k.id);return j;}
  function visitorUpdate(){
    const v=sim.visitor;if(!v)return;
    const k=kiosks[v.kiosk];
    if(v.type==='restock'){
      if(!v.job){const other=kiosks[k.id===4?3:4];v.waiting=k.pending!=null||k.refilling||(v.source==='GUDANG'&&(other.pending!=null||other.refilling));if(v.waiting)return;k.stock=Math.min(k.stock,T.low);pose(owners[k.id],'TAP_PHONE');Object.assign(sim.fx.hologram,{on:true,kiosk:k.id,source:v.source||'GUDANG',at:sim.time});
        if(v.source){const j=forcedOrder(k,v.source);v.job=j.id;v.stage=1;if(v.source==='GUDANG'){const other=kiosks[k.id===4?3:4];if(other.pending==null&&!other.refilling){other.stock=Math.min(other.stock,T.low);forcedOrder(other,'GUDANG');}}}}
      else{const job=sim.jobs.find(j=>j.id===v.job)||sim.history.find(j=>j.id===v.job);if(job){const events=job.events.map(e=>e.type);v.stage=events.includes('RESTOCK')?5:events.includes('DELIVERY_CHECK')?4:events.includes('DEPART')?3:events.some(e=>['PICK','PACK'].includes(e))?2:1;}}
    }else if(v.type==='serve'){
      if(v.customer==null&&sim.reservations['counter'+k.id]==null){const a=customers.find(a=>['ENTER','WALK_OUT','LEAVE','SIT_CHAT'].includes(a.state));if(a){if(a.seat!=null)release('seat'+a.seat,a.id);a.alpha=1;a.bag=false;a.kiosk=k.id;a.queueSlot=null;reserve('counter'+k.id,a.id);state(a,'WALK_TO_KIOSK');walk(a,k.counter);v.customer=a.id;}}
      if(v.customer!=null){const a=agents[v.customer];if(a.state==='BROWSE'&&!v.handed){v.stage='ready';a.timer=T.browse;}if(v.handed&&a.state==='RECEIVE_BAG'&&v.stage!=='served'){v.stage='served';v.count++;}}
    }
  }
  sim.director={hint(id){
    if(id==='order'){const k=kiosks[1];if(k.pending==null)k.stock=Math.min(k.stock,T.low);Object.assign(sim.fx.hologram,{on:true,kiosk:1,source:'GUDANG',at:sim.time+3});}
    if(id==='route'||id==='delivery'){const k=kiosks[id==='route'?4:3];if(!vehicles.some(v=>v.kind==='van'&&v.job?.jobs.some(j=>id==='route'||j.kiosk===3))&&k.pending==null&&!k.refilling){k.stock=Math.min(k.stock,T.low);forcedOrder(k,'GUDANG');}}
  }};
  return sim;
}
