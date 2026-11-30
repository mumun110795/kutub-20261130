// Seeded canyon generation
window.KUTUB = window.KUTUB || {};
var K = window.KUTUB;
var W=K.W,H=K.H,D=K.D;
K.generateWorld = function(seed){
  K.worldInit();
  K.keystoneIds = {};
  const rng = K.makeRng(seed||12345);
  const B = K.BLOCK;
  // outer shell stone
  for(let y=0;y<H;y++){
    for(let x=0;x<W;x++){
      for(let z=0;z<D;z++){
        if(x===0||x===W-1||z===0||z===D-1||y===0||y===H-1){
          K.setBlock(x,y,z,B.STONE);
        }
      }
    }
  }
  // pit region: clear central column
  for(let x=K.PIT.x0;x<K.PIT.x1;x++){
    for(let z=K.PIT.z0;z<K.PIT.z1;z++){
      for(let y=0;y<H;y++){
        K.setBlock(x,y,z,B.AIR);
      }
    }
  }
  // deep vein: stone pockets with keystones
  const veinX=6, veinZ=6;
  for(let dx=-2;dx<=2;dx++) for(let dz=-2;dz<=2;dz++) for(let y=1;y<=6;y++){
    const x=veinX+dx, z=veinZ+dz;
    if(K.inBounds(x,y,z)) K.setBlock(x,y,z,B.STONE);
  }
  // place 3 keystones
  const ks = [[veinX,3,veinZ],[veinX+1,2,veinZ+1],[veinX-1,4,veinZ-1]];
  for(let i=0;i<ks.length;i++){
    K.setBlock(ks[i][0],ks[i][1],ks[i][2],B.KEYSTONE);
    K.keystoneIds[K.idx(ks[i][0],ks[i][1],ks[i][2])] = i;
  }
  // far wall sockets
  const wallZ = D-2;
  const xs = [12,24,36];
  const reqs = [0,1,0]; // N,S,N
  for(let i=0;i<xs.length;i++){
    K.setBlock(xs[i],12,wallZ,B.SOCKET);
    K.setSocketReq(xs[i],12,wallZ,reqs[i],i);
  }
  // add some stone formations on canyon floor edges for visual (random)
  for(let i=0;i<40;i++){
    const x = 2 + Math.floor(rng()*(W-4));
    const z = 2 + Math.floor(rng()*(D-4));
    if(x>=K.PIT.x0 && x<K.PIT.x1 && z>=K.PIT.z0 && z<K.PIT.z1) continue;
    const h = 1 + Math.floor(rng()*4);
    for(let y=1;y<=h;y++){
      if(K.getBlock(x,y,z)===B.AIR) K.setBlock(x,y,z,B.STONE);
    }
  }
};