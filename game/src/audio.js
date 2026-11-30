// Original WebAudio synthesis
window.KUTUB = window.KUTUB || {};
var K = window.KUTUB;
let audioCtx = null;
let muted = false;
K.audioInit = function(){
  try { audioCtx = new (window.AudioContext||window.webkitAudioContext)(); if(audioCtx.state==='suspended') audioCtx.resume(); } catch(e){ audioCtx=null; }
};
K.resumeAudio = function(){ if(audioCtx && audioCtx.state==='suspended') audioCtx.resume(); };
K.toggleMute = function(){ muted = !muted; };
K.isMuted = function(){ return muted; };
function tone(freq,dur,type,gain,slide){
  if(muted||!audioCtx) return;
  const o = audioCtx.createOscillator();
  const g = audioCtx.createGain();
  o.type = type||'square';
  o.frequency.value = freq;
  if(slide) o.frequency.exponentialRampToValueAtTime(slide, audioCtx.currentTime+dur);
  g.gain.value = gain||0.1;
  g.gain.exponentialRampToValueAtTime(0.001, audioCtx.currentTime+dur);
  o.connect(g); g.connect(audioCtx.destination);
  o.start(); o.stop(audioCtx.currentTime+dur);
}
K.playPlace = function(){ tone(220,0.08,'square',0.08,180); };
K.playMine = function(){ tone(120,0.1,'sawtooth',0.1,80); };
K.playBlast = function(){ tone(600,0.15,'sawtooth',0.12,120); setTimeout(()=>tone(80,0.2,'square',0.1,40),80); };
K.playLock = function(){ tone(523,0.12,'sine',0.12); setTimeout(()=>tone(659,0.12,'sine',0.12),120); setTimeout(()=>tone(784,0.18,'sine',0.12),240); };
K.playStorm = function(){ tone(100,0.6,'sawtooth',0.15,60); };
K.playWin = function(){ [523,659,784,1046].forEach((f,i)=>setTimeout(()=>tone(f,0.2,'sine',0.12),i*150)); };
K.playFail = function(){ [300,220,150].forEach((f,i)=>setTimeout(()=>tone(f,0.25,'sawtooth',0.12),i*200)); };
K.playHit = function(){ tone(180,0.12,'square',0.12,90); };