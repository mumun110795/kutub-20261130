// Pole rule: stability + blast projectiles
window.KUTUB = window.KUTUB || {};
var K = window.KUTUB;
var W=K.W,H=K.H,D=K.D;
var B = K.BLOCK;
K.projectiles = [];
K.particles = [];
K.poleType = function(b){ return b===B.NORTH?0 : (b===B.SOUTH?1 : -1); }; // 0=N,1=S
K.isPole = function(b){ return b===B.NORTH || b===B.SOUTH; };

K.faceDirs = [[1,0,0],[-1,0,0],[0,1,0],[0,-1,0],[0,0,1],[0,0,-1]];

K.countPoleNeighbors = function(x,y,z){
  let same=0, opp=0;
  const t = K.poleType(K.getBlock(x,y,z));
  for(const d of K.faceDirs){
    const nb = K.getBlock(x+d[0],y+d[1],z+d[2]);
    if(!K.isPole(nb)) continue;
    const nt = K.poleType(nb);
    if(nt===t) same++; else opp++;
  }
  return {same,opp};
};

K.isStablePole = function(x,y,z){
  const b = K.getBlock(x,y,z);
  if(!K.isPole(b)) return true;
  const c = K.countPoleNeighbors(x,y,z);
  return c.opp > c.same;
};

// blast direction for an unstable pole block
K.blastDir = function(x,y,z){
  const t = K.poleType(K.getBlock(x,y,z));
  let best=[0,1,0], bestScore=-999;
  for(const d of K.faceDirs){
    const nb = K.getBlock(x+d[0],y+d[1],z+d[2]);
    let score=0;
    if(K.isPole(nb)){
      const nt=K.poleType(nb);
      score = (nt===t)? 1 : -1;
    }
    if(score>bestScore){ bestScore=score; best=[d[0],d[1],d[2]]; }
  }
  if(bestScore<=0){ best=[0,1,0]; }
  return best;
};

K.spawnProjectile = function(x,y,z,type,dir){
  const mesh = (window.THREE && window._kutubScene) ? new THREE.Mesh(
    new THREE.BoxGeometry(0.9,0.9,0.9),
    type===B.NORTH ? window._northMat : window._southMat
  ) : null;
  if(mesh){ mesh.position.set(x+0.5,y+0.5,z+0.5); window._kutubScene.add(mesh); }
  K.projectiles.push({ x:x+0.5, y:y+0.5, z:z+0.5, vx:dir[0]*6, vy:dir[1]*6+2, vz:dir[2]*6, type:type, mesh:mesh, life:4, hit:false });
  // particles
  for(let i=0;i<12;i++){
    K.particles.push({ x:x+0.5, y:y+0.5, z:z+0.5, vx:(Math.random()-0.5)*4, vy:Math.random()*4, vz:(Math.random()-0.5)*4, life:0.6 });
  }
};

K.spawnBlastParticles = function(x,y,z){ for(let i=0;i<12;i++){ K.particles.push({x:x+0.5,y:y+0.5,z:z+0.5,vx:(Math.random()-0.5)*4,vy:Math.random()*4,vz:(Math.random()-0.5)*4,life:0.6}); } };

K.evaluateStability = function(){
  let changed=true;
  let guard=0;
  while(changed && guard<10){
    changed=false; guard++;
    // collect unstable pole blocks
    const toBlast=[];
    K.forEachBlock(function(x,y,z,b){
      if(K.isPole(b) && !K.isStablePole(x,y,z)){
        toBlast.push([x,y,z,b]);
      }
    });
    for(const [x,y,z,b] of toBlast){
      if(K.getBlock(x,y,z)!==b) continue;
      const dir = K.blastDir(x,y,z);
      K.setBlock(x,y,z,B.AIR);
      K.spawnProjectile(x,y,z,b,dir);
      changed=true;
    }
  }
  if(window._kutubDirty!==undefined) window._kutubDirty=true;
};

K.flipAllPoles = function(){
  K.forEachBlock(function(x,y,z,b){
    if(b===B.NORTH) K.setBlock(x,y,z,B.SOUTH);
    else if(b===B.SOUTH) K.setBlock(x,y,z,B.NORTH);
  });
  K.evaluateStability();
};

K.updateProjectiles = function(dt, player){
  for(let i=K.projectiles.length-1;i>=0;i--){
    const p=K.projectiles[i];
    p.vy -= K.GRAVITY*dt;
    p.x += p.vx*dt; p.y += p.vy*dt; p.z += p.vz*dt;
    p.life -= dt;
    if(p.mesh){ p.mesh.position.set(p.x,p.y,p.z); p.mesh.rotation.x+=dt*4; p.mesh.rotation.y+=dt*3; }
    // collision with player
    if(player && !p.hit){
      const dx=p.x-player.x, dy=p.y-(player.y+0.9), dz=p.z-player.z;
      if(Math.sqrt(dx*dx+dy*dy+dz*dz) < 0.9){
        p.hit=true;
        if(typeof player.onHit==='function') player.onHit();
        if(p.mesh){ window._kutubScene.remove(p.mesh); }
        K.projectiles.splice(i,1);
        continue;
      }
    }
    // collision with solid block
    const bx=Math.floor(p.x), by=Math.floor(p.y), bz=Math.floor(p.z);
    if(K.inBounds(bx,by,bz) && K.isSolid(bx,by,bz)){
      if(p.mesh){ window._kutubScene.remove(p.mesh); }
      K.projectiles.splice(i,1);
      continue;
    }
    if(p.y < -5 || p.life<=0){
      if(p.mesh){ window._kutubScene.remove(p.mesh); }
      K.projectiles.splice(i,1);
    }
  }
  // particles
  for(let i=K.particles.length-1;i>=0;i--){
    const pt=K.particles[i];
    pt.vy -= K.GRAVITY*0.5*dt;
    pt.x += pt.vx*dt; pt.y += pt.vy*dt; pt.z += pt.vz*dt;
    pt.life -= dt;
    if(pt.life<=0) K.particles.splice(i,1);
  }
};