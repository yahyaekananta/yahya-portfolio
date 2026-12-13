// No audio context exists until the visitor explicitly enables sound.
export function createSound(sim){
  const Audio=window.AudioContext||window.webkitAudioContext;if(!Audio)return null;
  const ctx=new Audio(),master=ctx.createGain();master.gain.value=0;master.connect(ctx.destination);let on=false,timer;
  const tone=(frequency,duration=.12,gain=.015,delay=0)=>{if(!on)return;const oscillator=ctx.createOscillator(),volume=ctx.createGain(),t=ctx.currentTime+delay;oscillator.frequency.value=frequency;volume.gain.setValueAtTime(.0001,t);volume.gain.exponentialRampToValueAtTime(gain,t+.015);volume.gain.exponentialRampToValueAtTime(.0001,t+duration);oscillator.connect(volume).connect(master);oscillator.start(t);oscillator.stop(t+duration+.05);oscillator.onended=()=>{oscillator.disconnect();volume.disconnect();};};
  const buffer=ctx.createBuffer(1,ctx.sampleRate*4,ctx.sampleRate),samples=buffer.getChannelData(0);for(let i=0;i<samples.length;i++)samples[i]=(Math.random()*2-1)*.2;
  const breeze=ctx.createBufferSource(),filter=ctx.createBiquadFilter(),breezeGain=ctx.createGain();breeze.buffer=buffer;breeze.loop=true;filter.frequency.value=350;breezeGain.gain.value=.025;breeze.connect(filter).connect(breezeGain).connect(master);breeze.start();
  const hum=ctx.createOscillator(),humGain=ctx.createGain();hum.frequency.value=70;humGain.gain.value=.003;hum.connect(humGain).connect(master);hum.start();
  const cricket=()=>{tone(3200,.035,.004);timer=setTimeout(cricket,4000+Math.random()*5000);};timer=setTimeout(cricket,4000);
  const offs=[sim.on('LOW',()=>tone(520,.15)),sim.on('DEPART',()=>{for(let i=0;i<3;i++)tone(250,.025,.009,i*.25);}),sim.on('RESTOCK',()=>[523,659,784].forEach((f,i)=>tone(f,.32,.014,i*.12)))];
  return {setOn(value){on=value;if(on&&ctx.state==='suspended')ctx.resume().catch(()=>{});master.gain.cancelScheduledValues(ctx.currentTime);master.gain.setValueAtTime(master.gain.value,ctx.currentTime);master.gain.linearRampToValueAtTime(on?1:0,ctx.currentTime+.4);},dispose(){offs.forEach(off=>off());clearTimeout(timer);breeze.stop();hum.stop();ctx.close().catch(()=>{});}};
}
