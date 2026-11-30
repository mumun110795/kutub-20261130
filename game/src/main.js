// Bootstrap + game loop + shot staging
window.KUTUB = window.KUTUB || {};
var K = window.KUTUB;
K.seed = 12345;
K.gameState = 'title';
K.elapsedTime = 0;
K.stormFlipped = false;
K.flipDone = false;
K.audioCtxStarted = false;
K._shotMode = false;
K._kutubDirty = true;

let scene, camera, renderer, canvas;

function initThree(){
  canvas = document.getElementById('gameCanvas');
  renderer = new THREE.WebGLRenderer({canvas:canvas, antialias:true});
  renderer.setSize(window.innerWidth, window.innerHeight);
  scene = new THREE.Scene();
  scene.background = new THREE.Color(0x262220);
  scene.fog = new THREE.Fog(0x262220, 35, 90);
  camera = new THREE.PerspectiveCamera(75, window.innerWidth/window.innerHeight, 0.1, 200);
  camera.position.set(6,7,42);
  window._kutubScene = scene;
  window._kutubCamera = camera;
  window._kutubRenderer = renderer;
  // lights
  const amb = new THREE.AmbientLight(0xffffff, 1.05);
  scene.add(amb);
  const dir = new THREE.DirectionalLight(0xffffff, 1.2);
  dir.position.set(20,40,20);
  scene.add(dir);
  const dir2 = new THREE.DirectionalLight(0xffffff, 0.4);
  dir2.position.set(-20,20,-20);
  scene.add(dir2);
  const pitLight = new THREE.PointLight(0xffd9a0, 0.6, 40);
  pitLight.position.set(24,2,24);
  scene.add(pitLight);
  K.createTextures();
  K.generateWorld(K.seed);
  K._kutubDirty = true;
  K.buildWorldMesh(scene);
  K.initPlayerControls(canvas);
  K.createUI();
  K.showTitle();
  // particles mesh (points) created later
  K._particleGeom = new THREE.BufferGeometry();
  K._particleMat = new THREE.PointsMaterial({color:0xffcc66,size:4.0, sizeAttenuation:true, fog:false});
  K._particlesPoints = new THREE.Points(K._particleGeom, K._particleMat);
  scene.add(K._particlesPoints);
}

function updateParticlesMesh(){
  const pts = K.particles;
  const arr = new Float32Array(pts.length*3);
  for(let i=0;i<pts.length;i++){ arr[i*3]=pts[i].x; arr[i*3+1]=pts[i].y; arr[i*3+2]=pts[i].z; }
  K._particleGeom.setAttribute('position', new THREE.BufferAttribute(arr,3));
  K._particleGeom.setDrawRange(0,pts.length);
}

function loop(){
  requestAnimationFrame(loop);
  const dt = Math.min(0.05, (K._last? (performance.now()-K._last)/1000 : 0.016));
  K._last = performance.now();
  if(K.gameState==='play'){
    K.updatePlayer(dt);
    // storm timer
    K.elapsedTime += dt;
    if(!K.stormFlipped && K.elapsedTime >= K.STORM_TIME){
      K.stormFlipped = true;
      K.playStorm();
      K.flipAllPoles();
      K._kutubDirty = true;
    }
    K.updateProjectiles(dt, K.player);
    if(K._kutubDirty){ K.buildWorldMesh(scene); }
    if(K.stormFlipped && K.player.lockedCount>=3 && K.player.alive && K.gameState==='play'){ K.showWin(); }
    K.updateHUD();
  }
  // camera follow player
  const p=K.player;
  camera.position.set(p.x, p.y+1.5, p.z);
  camera.rotation.set(p.pitch, p.yaw, 0, 'YXZ');
  updateParticlesMesh();
  renderer.render(scene, camera);
}

// Shot staging
K.stageShot = function(name){
  K._shotMode = true;
  K._shotName = name;
  // reset world
  K.generateWorld(K.seed);
  K.projectiles=[]; K.particles=[];
  if(K._stagingMeshes){ K._stagingMeshes.forEach(m=>{ if(m.parent) m.parent.remove(m); }); }
  K._stagingMeshes=[];
  // clear projectiles meshes
  if(scene){ scene.children.filter(c=>c.isMesh && c.geometry && c.geometry.type==='BoxGeometry' && c!==null).forEach(c=>{}); }
  const p=K.player;
  p.hearts=K.HEARTS_MAX; p.lockedCount=0; p.carried=-1; p.alive=true; p.selectedPole=0;
  K.stormFlipped=false; K.elapsedTime=0;

  if(name==='title'){
    K.gameState='title';
    K.showTitle();
    // completed alternating bridge visible behind title (angled view)
    for(let i=0;i<16;i++){
      const x=16+i, z=24;
      K.setBlock(x,12,z,(i%2===0)?B.NORTH:B.SOUTH);
    }
    p.x=34; p.y=18; p.z=34; p.yaw=Math.PI/4; p.pitch=-0.45;
  } else if(name==='bridge'){
    K.gameState='play';
    const t=document.getElementById('titleScreen'); if(t) t.style.display='none';
    const h=document.getElementById('hud'); if(h) h.style.display='block';
    // build bridge across pit at y=12
    for(let i=0;i<16;i++){
      const x=16+i;
      const z=24;
      const type = (i%2===0)?B.NORTH:B.SOUTH;
      K.setBlock(x,12,z,type);
    }
    p.x=28; p.y=13; p.z=20; p.yaw=-3*Math.PI/4; p.pitch=-0.15;
    p.lockedCount=1; p.selectedPole=0;
    // ghost placement preview at bridge end
    const ghost=new THREE.Mesh(new THREE.BoxGeometry(0.95,0.95,0.95), new THREE.MeshBasicMaterial({color:0xb11226,transparent:true,opacity:0.45}));
    ghost.position.set(32,12,24);
    scene.add(ghost); K._stagingMeshes.push(ghost);
    camera.position.set(p.x,p.y+1.5,p.z);
  } else if(name==='blast'){
    K.gameState='play';
    const t=document.getElementById('titleScreen'); if(t) t.style.display='none';
    const h=document.getElementById('hud'); if(h) h.style.display='block';
    // bridge context + unstable same-pole pair at the end
    for(let i=0;i<14;i++){ K.setBlock(16+i,12,24,(i%2===0)?B.NORTH:B.SOUTH); }
    K.setBlock(30,12,24,B.NORTH);
    K.setBlock(31,12,24,B.NORTH); // same-pole adjacent unstable
    // trigger blast
    K.evaluateStability();
    // add a projectile mid-flight manually
    const mesh = new THREE.Mesh(new THREE.BoxGeometry(0.9,0.9,0.9), K.materials[1]);
    mesh.position.set(31,14,24);
    scene.add(mesh);
    K.projectiles.push({x:31,y:14,z:24,vx:3,vy:1,vz:0,type:B.NORTH,mesh:mesh,life:4,hit:false});
    // particles longer-lived for staging
    for(let i=0;i<40;i++) K.particles.push({x:31,y:14,z:24,vx:(Math.random()-0.5)*5,vy:Math.random()*5,vz:(Math.random()-0.5)*5,life:2.0});
    // visible debris meshes for staging
    for(let i=0;i<10;i++){
      const dm=new THREE.Mesh(new THREE.BoxGeometry(0.25,0.25,0.25), new THREE.MeshLambertMaterial({color:0xffcc66}));
      dm.position.set(31+(Math.random()-0.5)*2, 14+(Math.random()-0.5)*2, 24+(Math.random()-0.5)*2);
      scene.add(dm); K._stagingMeshes.push(dm);
    }
    // knockback cue: camera pulled back and tilted
    p.x=22; p.y=12; p.z=30; p.yaw=-Math.PI/4; p.pitch=-0.15;
    p.hearts=2;
    p.lockedCount=1;
  } else if(name==='keys'){
    K.gameState='play';
    const t=document.getElementById('titleScreen'); if(t) t.style.display='none';
    const h=document.getElementById('hud'); if(h) h.style.display='block';
    // lock all 3 sockets
    // find sockets
    // mark locked
    const wallZ=K.D-2;
    const xs=[12,24,36];
    for(let i=0;i<xs.length;i++){
      K.setLocked(xs[i],12,wallZ,true);
      K.setBlock(xs[i],12,wallZ,B.SOCKET_LOCKED);
    }
    p.lockedCount=3;
    p.carried=-1;
    // keystone being carried? stage one carried by placing a keystone in hand? We'll set carried=-1 and show 3/3
    p.x=20; p.y=12.5; p.z=wallZ-3; p.yaw=-2.2; p.pitch=-0.1;
  }
  K._kutubDirty=true;
  K.buildWorldMesh(scene);
  K.updateHUD();
  // set ready after a frame
  setTimeout(()=>{ window.__shotReady = true; console.log('shotReady', name); }, 500);
};

window.__kutub = {
  stageShot: K.stageShot,
  getState: ()=>K.gameState,
  setSeed: (s)=>{ K.seed=s; },
};

window.addEventListener('DOMContentLoaded', ()=>{
  initThree();
  // handle ?shot
  const params = new URLSearchParams(location.search);
  const shot = params.get('shot');
  if(shot){
    // wait one frame then stage
    requestAnimationFrame(()=>{ K.stageShot(shot); });
  }
  loop();
});

window.addEventListener('resize', ()=>{
  if(!renderer) return;
  renderer.setSize(window.innerWidth, window.innerHeight);
  camera.aspect = window.innerWidth/window.innerHeight;
  camera.updateProjectionMatrix();
});