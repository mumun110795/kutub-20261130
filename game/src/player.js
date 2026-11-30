// Player controls, collision, mining, placing, carrying
window.KUTUB = window.KUTUB || {};
var K = window.KUTUB;
var W=K.W,H=K.H,D=K.D;
var B = K.BLOCK;
var THREE = window.THREE;

K.player = {
  x:6, y:5, z:42,
  vx:0, vy:0, vz:0,
  yaw:Math.PI, pitch:0,
  onGround:false,
  hearts:K.HEARTS_MAX,
  carried:-1, // keystone id or -1
  selectedPole:0, // 0=N,1=S
  lockedCount:0,
  alive:true,
};

K.keys = {};
K.pointerLocked = false;

K.initPlayerControls = function(canvas){
  document.addEventListener('keydown', e=>{
    K.keys[e.code]=true;
    if(e.code==='Digit1'){ K.player.selectedPole=0; K.updateHUD(); }
    if(e.code==='Digit2'){ K.player.selectedPole=1; K.updateHUD(); }
    if(e.code==='KeyM'){ K.toggleMute(); }
    if(e.code==='Escape'){ /* allow unlock */ }
  });
  document.addEventListener('keyup', e=>{ K.keys[e.code]=false; });
  canvas.addEventListener('click', ()=>{ canvas.requestPointerLock(); });
  document.addEventListener('pointerlockchange', ()=>{ K.pointerLocked = (document.pointerLockElement===canvas); });
  document.addEventListener('mousemove', e=>{
    if(!K.pointerLocked) return;
    K.player.yaw -= e.movementX*0.002;
    K.player.pitch -= e.movementY*0.002;
    K.player.pitch = Math.max(-1.2, Math.min(1.2, K.player.pitch));
  });
  canvas.addEventListener('mousedown', e=>{
    if(!K.pointerLocked) return;
    if(e.button===0) K.mine();
    if(e.button===2) K.placeOrLock();
  });
  canvas.addEventListener('contextmenu', e=>e.preventDefault());
};

K.player.onHit = function(){
  if(!K.player.alive) return;
  K.player.hearts = Math.max(0, K.player.hearts-1);
  K.playHit();
  if(K.player.hearts<=0){ K.player.alive=false; K.showDeath(); }
  K.updateHUD();
};

function moveAxis(axis, amount){
  // axis: 'x','y','z'
  const p=K.player;
  const hw=K.PLAYER_W/2;
  // test
  if(axis==='x'){
    const nx=p.x+amount;
    if(!K.collides(nx,p.y,p.z)) p.x=nx; else p.vx=0;
  } else if(axis==='z'){
    const nz=p.z+amount;
    if(!K.collides(p.x,p.y,nz)) p.z=nz; else p.vz=0;
  } else if(axis==='y'){
    const ny=p.y+amount;
    if(!K.collides(p.x,ny,p.z)) p.y=ny; else { if(amount<0){p.onGround=true;} p.vy=0; }
  }
}

K.collides = function(x,y,z){
  const p=K.player;
  const hw=K.PLAYER_W/2;
  const minx=x-hw, maxx=x+hw;
  const miny=y, maxy=y+K.PLAYER_H;
  const minz=z-hw, maxz=z+hw;
  for(let bx=Math.floor(minx); bx<=Math.floor(maxx-1e-9); bx++){
    for(let by=Math.floor(miny); by<=Math.floor(maxy-1e-9); by++){
      for(let bz=Math.floor(minz); bz<=Math.floor(maxz-1e-9); bz++){
        if(K.isSolid(bx,by,bz)) return true;
      }
    }
  }
  return false;
};

K.raycast = function(range){
  // returns {x,y,z, face normal, block}
  const cam = K.getCamera();
  if(!cam) return null;
  const dir = new THREE.Vector3(0,0,-1).applyQuaternion(cam.quaternion);
  const origin = cam.position.clone();
  const step=0.05;
  let lastAir=null;
  for(let t=0;t<range;t+=step){
    const px=origin.x+dir.x*t, py=origin.y+dir.y*t, pz=origin.z+dir.z*t;
    const bx=Math.floor(px), by=Math.floor(py), bz=Math.floor(pz);
    if(!K.inBounds(bx,by,bz)) continue;
    if(K.isSolid(bx,by,bz)){
      // determine face normal by comparing fractional
      return {x:bx,y:by,z:bz, block:K.getBlock(bx,by,bz), t:t, point:{x:px,y:py,z:pz}, dir:dir};
    }
  }
  return null;
};

K.mine = function(){
  const hit = K.raycast(K.MINE_RANGE);
  if(!hit) return;
  const b = hit.block;
  if(b===B.AIR) return;
  if(b===B.SOCKET || b===B.SOCKET_LOCKED) return; // can't mine sockets
  if(b===B.KEYSTONE){
    // find keystone id by position? store mapping
    let id = K.keystoneIdAt(hit.x,hit.y,hit.z);
    if(id<0) id = 0;
    K.player.carried = id;
    K.setBlock(hit.x,hit.y,hit.z,B.AIR);
    K.playMine();
    K.evaluateStability();
    K.updateHUD();
    K._kutubDirty=true;
    return;
  }
  K.setBlock(hit.x,hit.y,hit.z,B.AIR);
  K.playMine();
  K.evaluateStability();
  K._kutubDirty=true;
};

K.placeOrLock = function(){
  const hit = K.raycast(K.PLACE_RANGE);
  if(!hit) return;
  // if hit socket and carrying keystone
  const b = hit.block;
  if((b===B.SOCKET||b===B.SOCKET_LOCKED) && K.player.carried>=0){
    // lock attempt
    const si = K.getSocketIndex(hit.x,hit.y,hit.z);
    if(si===K.player.carried){
      K.setLocked(hit.x,hit.y,hit.z,true);
      K.setBlock(hit.x,hit.y,hit.z,B.SOCKET_LOCKED);
      K.player.lockedCount++;
      K.player.carried=-1;
      K.playLock();
      K.updateHUD();
      K._kutubDirty=true;
      if(K.player.lockedCount>=3 && K.stormFlipped){ K.showWin(); }
    } else {
      // wrong socket: launch keystone
      const dir = [ (Math.random()-0.5), 1, (Math.random()-0.5) ];
      // normalize
      const len=Math.sqrt(dir[0]*dir[0]+dir[1]*dir[1]+dir[2]*dir[2]);
      dir[0]/=len; dir[1]/=len; dir[2]/=len;
      // spawn projectile as keystone? reuse spawnProjectile with KEYSTONE type? spawnProjectile expects type 2/3 for texture. We'll push custom.
      const mesh = new THREE.Mesh(new THREE.BoxGeometry(0.6,0.6,0.6), new THREE.MeshLambertMaterial({color:0xd4af37}));
      mesh.position.set(hit.x+0.5,hit.y+0.5,hit.z+0.5);
      K._kutubScene.add(mesh);
      K.projectiles.push({x:hit.x+0.5,y:hit.y+0.5,z:hit.z+0.5,vx:dir[0]*8,vy:dir[1]*8,vz:dir[2]*8,type:K.BLOCK.KEYSTONE,mesh:mesh,life:4,hit:false});
      K.player.carried=-1;
      K.playBlast();
      K.updateHUD();
    }
    return;
  }
  // place pole block in empty cell adjacent to hit (the cell before hit)
  // find empty cell along ray
  const cam = K.getCamera();
  const dir = new THREE.Vector3(0,0,-1).applyQuaternion(cam.quaternion);
  const origin = cam.position.clone();
  const step=0.05;
  let placeCell=null;
  for(let t=0;t<K.PLACE_RANGE;t+=step){
    const px=origin.x+dir.x*t, py=origin.y+dir.y*t, pz=origin.z+dir.z*t;
    const bx=Math.floor(px), by=Math.floor(py), bz=Math.floor(pz);
    if(!K.inBounds(bx,by,bz)) continue;
    if(K.isSolid(bx,by,bz)){ 
      // previous step cell
      break;
    } else {
      placeCell={x:bx,y:by,z:bz};
    }
  }
  // Actually compute place cell as neighbor of hit block
  // simpler: try to place in air cell adjacent to hit point
  // Recompute: cell containing hit point's previous
  // Use hit normal? We don't have normal. Let's instead find an adjacent air cell around hit.
  let target=null;
  const candidates = K.neighbors6(hit.x,hit.y,hit.z);
  for(const c of candidates){
    if(K.inBounds(c[0],c[1],c[2]) && !K.isSolid(c[0],c[1],c[2])){ target=c; break; }
  }
  if(!target) return;
  const type = K.player.selectedPole===0 ? B.NORTH : B.SOUTH;
  K.setBlock(target[0],target[1],target[2], type);
  K.playPlace();
  K.evaluateStability();
  K._kutubDirty=true;
  K.updateHUD();
};

K.keystoneIdAt = function(x,y,z){
  // mapping by vein positions; if not found, return 0
  // We'll assign ids at generation stored in a map
  if(K.keystoneIds && K.keystoneIds[K.idx(x,y,z)]!==undefined) return K.keystoneIds[K.idx(x,y,z)];
  return 0;
};

K.updatePlayer = function(dt){
  if(!K.player.alive) return;
  const p=K.player;
  // input
  let fx=0, fz=0;
  if(K.keys['KeyW']) fz -= 1;
  if(K.keys['KeyS']) fz += 1;
  if(K.keys['KeyA']) fx -= 1;
  if(K.keys['KeyD']) fx += 1;
  // rotate input by yaw
  const sin=Math.sin(p.yaw), cos=Math.cos(p.yaw);
  const wx = fx*cos + fz*sin;
  const wz = -fx*sin + fz*cos;
  const len = Math.hypot(wx,wz) || 1;
  const speed = K.PLAYER_SPEED;
  p.vx = (wx/len)*speed;
  p.vz = (wz/len)*speed;
  if(Math.hypot(wx,wz)===0){ p.vx=0; p.vz=0; }
  // gravity
  p.vy -= K.GRAVITY*dt;
  if(K.keys['Space'] && p.onGround){ p.vy=K.JUMP_VEL; p.onGround=false; }
  // move
  p.onGround=false;
  moveAxis('x', p.vx*dt);
  moveAxis('z', p.vz*dt);
  moveAxis('y', p.vy*dt);
  // pit check
  if(p.y < -1){ K.player.alive=false; K.showDeath(); }
  // pit region low
  const ix=Math.floor(p.x), iz=Math.floor(p.z);
  if(ix>=K.PIT.x0 && ix<K.PIT.x1 && iz>=K.PIT.z0 && iz<K.PIT.z1 && p.y < 2){
    // falling into pit
    if(p.y < 0.5){ K.player.alive=false; K.showDeath(); }
  }
};

K.getCamera = function(){ return window._kutubCamera; };