// World block store + queries
window.KUTUB = window.KUTUB || {};
var K = window.KUTUB;
var W = K.W, H = K.H, D = K.D;
let blocks = null;
let socketReq = null; // -1 none, 0 N, 1 S
let socketIndex = null;
let locked = null; // bool per socket cell

K.worldInit = function(){
  blocks = new Uint8Array(W*H*D);
  socketReq = new Int8Array(W*H*D);
  socketIndex = new Int8Array(W*H*D);
  locked = new Uint8Array(W*H*D);
  for(let i=0;i<blocks.length;i++){ socketReq[i]=-1; socketIndex[i]=-1; }
};
K.idx = function(x,y,z){ return (y*W*D + z*W + x); };
K.inBounds = function(x,y,z){ return x>=0&&x<W&&y>=0&&y<H&&z>=0&&z<D; };
K.getBlock = function(x,y,z){
  if(!K.inBounds(x,y,z)) return null;
  return blocks[K.idx(x,y,z)];
};
K.setBlock = function(x,y,z,v){
  if(!K.inBounds(x,y,z)) return false;
  blocks[K.idx(x,y,z)] = v;
  return true;
};
K.isSolid = function(x,y,z){
  const b = K.getBlock(x,y,z);
  if(b===null) return true; // out of bounds = wall
  return b !== K.BLOCK.AIR;
};
K.getSocketReq = function(x,y,z){
  if(!K.inBounds(x,y,z)) return -1;
  return socketReq[K.idx(x,y,z)];
};
K.setSocketReq = function(x,y,z,r,si){
  if(!K.inBounds(x,y,z)) return;
  socketReq[K.idx(x,y,z)] = r;
  socketIndex[K.idx(x,y,z)] = si;
};
K.getSocketIndex = function(x,y,z){
  if(!K.inBounds(x,y,z)) return -1;
  return socketIndex[K.idx(x,y,z)];
};
K.isLocked = function(x,y,z){
  if(!K.inBounds(x,y,z)) return false;
  return locked[K.idx(x,y,z)]===1;
};
K.setLocked = function(x,y,z,v){
  if(!K.inBounds(x,y,z)) return;
  locked[K.idx(x,y,z)] = v?1:0;
};
K.getBlocks = function(){ return blocks; };
K.clearWorld = function(){ K.worldInit(); };
// neighbors
K.neighbors6 = function(x,y,z){
  return [[x+1,y,z],[x-1,y,z],[x,y+1,z],[x,y-1,z],[x,y,z+1],[x,y,z-1]];
};
K.forEachBlock = function(cb){
  for(let y=0;y<H;y++) for(let z=0;z<D;z++) for(let x=0;x<W;x++){
    cb(x,y,z,blocks[K.idx(x,y,z)]);
  }
};