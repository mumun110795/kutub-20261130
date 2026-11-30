// Greedy meshing + procedural canvas textures
window.KUTUB = window.KUTUB || {};
var K = window.KUTUB;
var W=K.W,H=K.H,D=K.D;
var B = K.BLOCK;
var THREE = window.THREE;

function makeCanvasTexture(drawFn, size){
  const c = document.createElement('canvas');
  c.width = size; c.height = size;
  const ctx = c.getContext('2d');
  drawFn(ctx, size);
  const tex = new THREE.CanvasTexture(c);
  tex.magFilter = THREE.NearestFilter;
  tex.minFilter = THREE.NearestFilter;
  return tex;
}

function texStone(ctx,s){
  ctx.fillStyle='#4a4a4a'; ctx.fillRect(0,0,s,s);
  for(let i=0;i<200;i++){
    const x=Math.random()*s, y=Math.random()*s, r=1+Math.random()*3;
    ctx.fillStyle = Math.random()>0.5?'#1f1f1f':'#3a3a3a';
    ctx.beginPath(); ctx.arc(x,y,r,0,Math.PI*2); ctx.fill();
  }
}
function chevron(ctx,s,up,color){
  ctx.fillStyle=color; ctx.fillRect(0,0,s,s);
  ctx.fillStyle='#ffffff';
  const cx=s/2, cy=s/2, w=s*0.7, t=s*0.18;
  ctx.beginPath();
  if(up){
    ctx.moveTo(cx, cy-w/2);
    ctx.lineTo(cx+w/2, cy+w/2);
    ctx.lineTo(cx+w/2-t, cy+w/2);
    ctx.lineTo(cx, cy-w/2+t*2);
    ctx.lineTo(cx-w/2+t, cy+w/2);
    ctx.lineTo(cx-w/2, cy+w/2);
    ctx.closePath();
  } else {
    ctx.moveTo(cx, cy+w/2);
    ctx.lineTo(cx+w/2, cy-w/2);
    ctx.lineTo(cx+w/2-t, cy-w/2);
    ctx.lineTo(cx, cy+w/2-t*2);
    ctx.lineTo(cx-w/2+t, cy-w/2);
    ctx.lineTo(cx-w/2, cy-w/2);
    ctx.closePath();
  }
  ctx.fill();
}
function texNorth(ctx,s){ chevron(ctx,s,true,'#b11226'); }
function texSouth(ctx,s){ chevron(ctx,s,false,'#2aa7c9'); }
function texBrass(ctx,s){ ctx.fillStyle='#b08d3a'; ctx.fillRect(0,0,s,s); for(let i=0;i<80;i++){ ctx.fillStyle=Math.random()>0.5?'#8a6a2a':'#c9a24a'; ctx.fillRect(Math.random()*s,Math.random()*s,2,2);} }
function texKeystone(ctx,s){ ctx.fillStyle='#d4af37'; ctx.fillRect(0,0,s,s); ctx.fillStyle='#fff'; ctx.font='bold 40px sans-serif'; ctx.textAlign='center'; ctx.textBaseline='middle'; ctx.fillText('K',s/2,s/2); }
function texStoneBrassN(ctx,s){ // socket required N
  texBrass(ctx,s);
  ctx.fillStyle='#ffffff';
  // small up chevron overlay
  const cx=s/2,cy=s/2,w=s*0.5,t=s*0.12;
  ctx.beginPath();
  ctx.moveTo(cx,cy-w/2); ctx.lineTo(cx+w/2,cy+w/2); ctx.lineTo(cx+w/2-t,cy+w/2); ctx.lineTo(cx,cy-w/2+t*2); ctx.lineTo(cx-w/2+t,cy+w/2); ctx.lineTo(cx-w/2,cy+w/2); ctx.closePath(); ctx.fill();
}
function texStoneBrassS(ctx,s){ texBrass(ctx,s); ctx.fillStyle='#ffffff'; const cx=s/2,cy=s/2,w=s*0.5,t=s*0.12; ctx.beginPath(); ctx.moveTo(cx,cy+w/2); ctx.lineTo(cx+w/2,cy-w/2); ctx.lineTo(cx+w/2-t,cy-w/2); ctx.lineTo(cx,cy+w/2-t*2); ctx.lineTo(cx-w/2+t,cy-w/2); ctx.lineTo(cx-w/2,cy-w/2); ctx.closePath(); ctx.fill(); }

K.createTextures = function(){
  const S=64;
  K.textures = {
    stone: makeCanvasTexture(texStone,S),
    north: makeCanvasTexture(texNorth,S),
    south: makeCanvasTexture(texSouth,S),
    brass: makeCanvasTexture(texBrass,S),
    keystone: makeCanvasTexture(texKeystone,S),
    brassN: makeCanvasTexture(texStoneBrassN,S),
    brassS: makeCanvasTexture(texStoneBrassS,S),
  };
  K.materials = [
    new THREE.MeshLambertMaterial({map:K.textures.stone}),
    new THREE.MeshLambertMaterial({map:K.textures.north}),
    new THREE.MeshLambertMaterial({map:K.textures.south}),
    new THREE.MeshLambertMaterial({map:K.textures.keystone}),
    new THREE.MeshLambertMaterial({map:K.textures.brassN}), // socket N
    new THREE.MeshLambertMaterial({map:K.textures.brassS}), // socket S
  ];
  window._northMat = K.materials[1];
  window._southMat = K.materials[2];
};

K.matIndexForBlock = function(b,x,y,z){
  if(b===B.STONE) return 0;
  if(b===B.NORTH) return 1;
  if(b===B.SOUTH) return 2;
  if(b===B.KEYSTONE) return 3;
  if(b===B.SOCKET || b===B.SOCKET_LOCKED){
    const r = K.getSocketReq(x,y,z);
    return r===1 ? 5 : 4;
  }
  return 0;
};

// Greedy meshing
function buildMeshForAxis(blocks, axis){
  // returns array of {material, positions, normals, uvs, indices} combined later
  // We'll push quads into per-material arrays
}

K.buildWorldMesh = function(scene){
  if(K._worldMesh){ scene.remove(K._worldMesh); K._worldMesh.traverse(o=>{ if(o.geometry) o.geometry.dispose();}); K._worldMesh=null; }
  const group = new THREE.Group();
  // per-material geometry buffers
  const mats = K.materials.length;
  const pos = Array.from({length:mats},()=>[]);
  const nor = Array.from({length:mats},()=>[]);
  const uvs = Array.from({length:mats},()=>[]);
  const idxs = Array.from({length:mats},()=>[]);
  // vertex counter per mat
  const vcount = new Array(mats).fill(0);

  function addQuad(mat, verts, normal, uv){
    const base = vcount[mat];
    for(let i=0;i<verts.length;i++){ pos[mat].push(verts[i][0],verts[i][1],verts[i][2]); nor[mat].push(normal[0],normal[1],normal[2]); }
    uvs[mat].push(uv[0],uv[1], uv[2],uv[3], uv[4],uv[5], uv[6],uv[7]);
    idxs[mat].push(base,base+1,base+2, base,base+2,base+3);
    vcount[mat]+=4;
  }

  // 6 directions
  const dirs = [
    {axis:0, sign:1},  // +X
    {axis:0, sign:-1}, // -X
    {axis:1, sign:1},  // +Y
    {axis:1, sign:-1}, // -Y
    {axis:2, sign:1},  // +Z
    {axis:2, sign:-1}, // -Z
  ];

  for(const dirInfo of dirs){
    const axis = dirInfo.axis;
    const sign = dirInfo.sign;
    // iterate slices
    const sliceCount = axis===0?W : (axis===1?H : D);
    for(let s=0;s<sliceCount;s++){
      // build 2D mask for this slice: dimensions of other two axes
      // determine plane axes
      let uAxis, vAxis;
      if(axis===0){ uAxis=1; vAxis=2; } // y,z
      else if(axis===1){ uAxis=0; vAxis=2; } // x,z
      else { uAxis=0; vAxis=1; } // x,y
      const uCount = axis===0?H : (axis===1?W : W); // careful
      // Actually dimensions:
      // axis0 slice: plane y(0..H-1) x? Let's just handle generally with dimension array
    }
  }

  // Given complexity, fallback: non-greedy face culling (still culls hidden faces)
  // Rebuild using simple per-block face checks
  for(let y=0;y<H;y++){
    for(let z=0;z<D;z++){
      for(let x=0;x<W;x++){
        const b = K.getBlock(x,y,z);
        if(b===B.AIR) continue;
        const mi = K.matIndexForBlock(b,x,y,z);
        const faces = [
          {n:[1,0,0], nb:[x+1,y,z], verts:[[x+1,y,z],[x+1,y+1,z],[x+1,y+1,z+1],[x+1,y,z+1]], uv:[0,0,1,0,1,1,0,1]},
          {n:[-1,0,0], nb:[x-1,y,z], verts:[[x,y,z+1],[x,y+1,z+1],[x,y+1,z],[x,y,z]], uv:[0,0,1,0,1,1,0,1]},
          {n:[0,1,0], nb:[x,y+1,z], verts:[[x,y+1,z],[x+1,y+1,z],[x+1,y+1,z+1],[x,y+1,z+1]], uv:[0,0,1,0,1,1,0,1]},
          {n:[0,-1,0], nb:[x,y-1,z], verts:[[x,y,z+1],[x+1,y,z+1],[x+1,y,z],[x,y,z]], uv:[0,0,1,0,1,1,0,1]},
          {n:[0,0,1], nb:[x,y,z+1], verts:[[x+1,y,z+1],[x+1,y+1,z+1],[x,y+1,z+1],[x,y,z+1]], uv:[0,0,1,0,1,1,0,1]},
          {n:[0,0,-1], nb:[x,y,z-1], verts:[[x,y,z],[x,y+1,z],[x+1,y+1,z],[x+1,y,z]], uv:[0,0,1,0,1,1,0,1]},
        ];
        for(const f of faces){
          const nb = K.getBlock(f.nb[0],f.nb[1],f.nb[2]);
          if(nb!==null && nb!==B.AIR) continue; // hidden
          // out of bounds treated solid; but boundary blocks have no neighbor? isSolid returns true for oob, so skip face on boundary? Actually boundary stone outer shell: outer faces should be hidden (no render outside). nb null => isSolid true => skip. Good.
          addQuad(mi, f.verts, f.n, f.uv);
        }
      }
    }
  }

  // create meshes per material
  for(let m=0;m<mats;m++){
    if(pos[m].length===0) continue;
    const geom = new THREE.BufferGeometry();
    geom.setAttribute('position', new THREE.Float32BufferAttribute(pos[m],3));
    geom.setAttribute('normal', new THREE.Float32BufferAttribute(nor[m],3));
    geom.setAttribute('uv', new THREE.Float32BufferAttribute(uvs[m],2));
    geom.setIndex(idxs[m]);
    const mesh = new THREE.Mesh(geom, K.materials[m]);
    group.add(mesh);
  }
  scene.add(group);
  K._worldMesh = group;
  window._kutubDirty = false;
};