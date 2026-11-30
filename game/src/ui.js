// UI: title, HUD, death, win
window.KUTUB = window.KUTUB || {};
var K = window.KUTUB;
K.uiReady = false;
K.createUI = function(){
  const root = document.body;
  // HUD
  const hud = document.createElement('div');
  hud.id='hud';
  hud.style.cssText='position:fixed;top:10px;left:10px;color:#eee;font-family:monospace;font-size:14px;z-index:10;pointer-events:none;text-shadow:1px 1px 2px #000;';
  hud.innerHTML = '<div id="hud-keys">Keystones: 0/3</div><div id="hud-hearts">Hearts: 3</div><div id="hud-storm">Storm: 3:00</div><div id="hud-pole">Pole: North</div><div id="hud-warn" style="color:#ff6b6b;display:none;">STORM INCOMING</div>';
  root.appendChild(hud);
  const cross = document.createElement('div');
  cross.id='crosshair';
  cross.style.cssText='position:fixed;top:50%;left:50%;transform:translate(-50%,-50%);color:#fff;font-family:monospace;font-size:18px;z-index:15;pointer-events:none;text-shadow:1px 1px 2px #000;';
  cross.textContent='+';
  root.appendChild(cross);
  // Title
  const title = document.createElement('div');
  title.id='titleScreen';
  title.style.cssText='position:fixed;inset:0;display:flex;flex-direction:column;align-items:center;justify-content:center;background:rgba(0,0,0,0.55);color:#eee;font-family:monospace;z-index:20;';
  title.innerHTML = '<h1 style="font-size:64px;letter-spacing:6px;color:#c9a24a;">KUTUB</h1><p style="max-width:600px;text-align:center;">Every block is a pole. A block holds only while opposite poles outnumber same poles around it — otherwise it blasts off.</p><p>Click to start. WASD move, mouse look, LMB mine, RMB place, 1/2 choose pole. M mute.</p><button id="startBtn" style="padding:10px 24px;font-size:18px;">Start</button>';
  root.appendChild(title);
  // Death
  const death = document.createElement('div');
  death.id='deathScreen';
  death.style.cssText='position:fixed;inset:0;display:none;flex-direction:column;align-items:center;justify-content:center;background:rgba(60,0,0,0.85);color:#eee;font-family:monospace;z-index:20;';
  death.innerHTML = '<h1 style="font-size:48px;">You fell</h1><p>Press R to restart</p>';
  root.appendChild(death);
  // Win
  const win = document.createElement('div');
  win.id='winScreen';
  win.style.cssText='position:fixed;inset:0;display:none;flex-direction:column;align-items:center;justify-content:center;background:rgba(0,40,0,0.85);color:#eee;font-family:monospace;z-index:20;';
  win.innerHTML = '<h1 style="font-size:48px;">You Win!</h1><p>Press R to restart</p>';
  root.appendChild(win);
  K.uiReady=true;
  document.getElementById('startBtn').addEventListener('click', ()=>{ K.startGame(); });
  document.addEventListener('keydown', e=>{ if(e.code==='KeyR' && (K.player && !K.player.alive || K.gameState==='win')) K.restartGame(); });
};

K.updateHUD = function(){
  if(!K.uiReady) return;
  const p=K.player;
  const el=document.getElementById('hud-keys'); if(el) el.textContent='Keystones: '+(p.lockedCount||0)+'/3';
  const el2=document.getElementById('hud-hearts'); if(el2) el2.textContent='Hearts: '+(p.hearts||0);
  const el3=document.getElementById('hud-storm'); if(el3){
    if(!K.stormFlipped){
      const rem = Math.max(0, K.STORM_TIME - (K.elapsedTime||0));
      const m=Math.floor(rem/60), s=Math.floor(rem%60);
      el3.textContent='Storm: '+m+':'+(s<10?'0':'')+s;
    } else { el3.textContent='STORM FLIPPED'; }
  }
  const el4=document.getElementById('hud-pole'); if(el4) el4.textContent='Pole: '+(p.selectedPole===0?'North':'South');
  const el5=document.getElementById('hud-warn');
  if(el5){
    const rem = K.stormFlipped?0:Math.max(0, K.STORM_TIME - (K.elapsedTime||0));
    el5.style.display = (!K.stormFlipped && rem<=15)?'block':'none';
  }
};

K.showTitle = function(){ 
  K.gameState='title';
  const t=document.getElementById('titleScreen'); if(t) t.style.display='flex';
  const h=document.getElementById('hud'); if(h) h.style.display='none';
};
K.startGame = function(){
  K.gameState='play';
  const t=document.getElementById('titleScreen'); if(t) t.style.display='none';
  const h=document.getElementById('hud'); if(h) h.style.display='block';
  if(!K.audioCtxStarted){ K.audioInit(); K.audioCtxStarted=true; }
  if(K._shotMode) return;
};
K.showDeath = function(){
  K.gameState='dead';
  const d=document.getElementById('deathScreen'); if(d) d.style.display='flex';
  K.playFail();
};
K.showWin = function(){
  K.gameState='win';
  const w=document.getElementById('winScreen'); if(w) w.style.display='flex';
  K.playWin();
};
K.restartGame = function(){
  K.generateWorld(K.seed||12345);
  // reset player
  const p=K.player;
  p.x=6;p.y=5;p.z=42;p.vx=0;p.vy=0;p.vz=0;p.yaw=Math.PI;p.pitch=0;p.onGround=false;
  p.hearts=K.HEARTS_MAX;p.carried=-1;p.selectedPole=0;p.lockedCount=0;p.alive=true;
  K.projectiles=[]; K.particles=[];
  // clear scene projectiles
  if(K._kutubScene){ K._kutubScene.children.filter(c=>c.userData&&c.userData.proj).forEach(c=>K._kutubScene.remove(c)); }
  K.stormFlipped=false;
  K.elapsedTime=0;
  K.flipDone=false;
  const d=document.getElementById('deathScreen'); if(d) d.style.display='none';
  const w=document.getElementById('winScreen'); if(w) w.style.display='none';
  K._kutubDirty=true;
  K.gameState='play';
  const h=document.getElementById('hud'); if(h) h.style.display='block';
};