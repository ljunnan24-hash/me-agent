// Four rooms at the edge of a little evergreen orchard. All coordinates are native pixels.
const W = 480, H = 300;

// Inclusive artwork footprints converted to [left, top, width, height] in foot space.
// The raised backs of furnishings can overlap a character visually without blocking the aisle.
export const furnitureObstacles = Object.freeze([
  [65, 68, 42, 40], [110, 68, 17, 13], [193, 66, 29, 16], // bed, bedside chest, linen press
  [301, 69, 50, 19], [366, 65, 45, 15],                    // writing desk, bookcase
  [62, 162, 34, 28], [98, 160, 42, 14],                   // coffee range, kitchen dresser
  [169, 186, 40, 23], [181, 211, 15, 8],                   // dining table and stool
  [250, 179, 9, 10], [264, 182, 23, 23],                  // standard lamp, reading chair
  [348, 160, 51, 21], [400, 170, 17, 12],                 // record cabinet and record crate
  [350, 210, 59, 18],                                      // settee
].map(Object.freeze));

const swatches = {
  ink:['#25282e','#171e31'], deep:['#263b37','#172c35'], fern:['#345747','#24434a'],
  leaf:['#477058','#305359'], sage:['#72936a','#4b706a'], bud:['#a9b87a','#768c74'],
  lawn:['#426952','#2b4850'], turf:['#49745b','#304f54'], moss:['#567f5c','#395956'],
  pine:['#233f3c','#1a303c'], pine2:['#30564a','#23434a'], pine3:['#49755a','#355850'],
  plank:['#cfab78','#967f71'], board:['#d9b988','#a58d7c'], honey:['#c7a071','#907766'],
  seam:['#a88261','#74635e'], grain:['#bd986d','#8b7367'], shine:['#ebcca0','#b7a08c'],
  shadow:['#9f8061','#70605b'], walnut:['#634638','#4c3940'], wood:['#8f6549','#715149'],
  oak:['#b48659','#8a6959'], edge:['#dfb880','#ac8b73'], ebony:['#443736','#34303b'],
  plaster:['#c4b29c','#9b9090'], lime:['#ddcbb2','#b4a6a0'], stone:['#9d9990','#747780'],
  rock:['#757570','#5a606b'], path:['#b6b5a1','#858d8e'], tile:['#834e56','#624250'],
  tileHi:['#ac706a','#835962'], tileLo:['#593d49','#413545'], rust:['#a45746','#80484b'],
  coral:['#d48162','#ab6863'], blush:['#ebb18a','#ca9082'], teal:['#457574','#385b66'],
  sea:['#78a29a','#608289'], mint:['#b8c7a4','#92a29b'], paper:['#f1dfba','#c9bda9'],
  cream:['#fff0cc','#ddd4bd'], gold:['#d2a352','#bc915e'], brass:['#97733e','#886849'],
  wine:['#754452','#603e50'], berry:['#a05c66','#81515e'], rose:['#c7807c','#a56974'],
  water:['#527c74','#345866'], ripple:['#94b2a0','#668493'],
  glass:['#94bcb6','#ffbc70'], sky:['#c4d7bf','#ffda93'], glint:['#e1e7c9','#ffe8b1'],
  bulb:['#f3d99c','#ffe6ac'], shade:['#c8af76','#f4bd73'],
};

const clamp = (x, lo, hi) => Math.max(lo, Math.min(hi, x));
const mix = (a,b,t) => a + (b-a)*t;
const rgb = hex => [1,3,5].map(i => parseInt(hex.slice(i,i+2),16));
const colors = Object.entries(swatches).map(([key,[day,night]]) => [key,rgb(day),rgb(night)]);
function daylight(minute) {
  const stops = [[0,0,0],[290,0,0],[345,.16,.26],[405,.62,.55],[495,1,0],
    [945,1,0],[1035,.8,.55],[1090,.45,1],[1150,.12,.35],[1240,0,0],[1440,0,0]];
  const i = stops.findIndex(([m]) => m > minute);
  const a = stops[i-1], b = stops[i];
  let t = (minute-a[0])/(b[0]-a[0]); t *= t*(3-2*t);
  return [Math.round(mix(a[1],b[1],t)*40)/40, Math.round(mix(a[2],b[2],t)*24)/24];
}
function palette(light, amber) {
  return Object.fromEntries(colors.map(([key,d,n]) => [key,'rgb('+d.map((v,i) =>
    clamp(Math.round(mix(n[i],v,light)+[15,0,-11][i]*amber),0,255)).join(',')+')']));
}
function hash(x,y,seed=0) {
  let n = Math.imul(x+seed,374761393) + Math.imul(y,668265263);
  n = Math.imul(n^(n>>>13),1274126177);
  return ((n^(n>>>16))>>>0)/4294967296;
}

// Scan-converted silhouettes keep even the diagonals on the one-pixel grid.
function brushes(ctx,p) {
  function r(x,y,w,h,k) { ctx.fillStyle=p[k]; ctx.fillRect(x,y,w,h); }
  function poly(pts,k) {
    const ys=pts.map(v=>v[1]);
    for(let y=Math.min(...ys); y<Math.max(...ys); y++) {
      const hits=[];
      for(let i=0,j=pts.length-1;i<pts.length;j=i++) {
        const [a,b]=pts[j], [c,d]=pts[i];
        if ((b>y+.5)!==(d>y+.5)) hits.push(a+(c-a)*(y+.5-b)/(d-b));
      }
      hits.sort((a,b)=>a-b);
      for(let i=0;i<hits.length;i+=2) {
        const x=Math.ceil(hits[i]-.5);
        r(x,y,Math.ceil(hits[i+1]-.5)-x,1,k);
      }
    }
  }
  function oval(x,y,rx,ry,k) {
    for(let j=-ry;j<=ry;j++){
      const w=Math.floor(rx*Math.sqrt(1-j*j/(ry+.3)**2)); r(x-w,y+j,w*2+1,1,k);
    }
  }
  function frame(x,y,w,h,border,fill) {
    r(x,y,w,h,border); r(x+1,y+1,w-2,h-2,fill);
  }
  function sprig(x,y,k) {
    r(x,y,1,4,k); r(x-2,y-1,2,2,k); r(x+1,y-2,2,2,k);
  }
  return {r,poly,oval,frame,sprig};
}

function orchard(b) {
  const {r,oval,poly,sprig}=b;
  r(0,0,W,H,'lawn');
  for(let i=0;i<4600;i++) {
    const x=Math.floor(hash(i,3)*W), y=Math.floor(hash(7,i)*H);
    if(x>49&&x<431&&y>39&&y<241) continue;
    r(x,y,2+Math.floor(hash(i,8)*6),1,i%4?'turf':'moss');
    if(i%9===0) { r(x+2,y-2,1,2,'moss'); r(x+4,y-1,1,1,'sage'); }
  }
  // An uneven gravel ribbon winds from the porch down through the orchard.
  poly([[303,237],[336,237],[340,251],[327,271],[331,283],[350,300],[299,300],
    [292,285],[301,265],[306,254]],'moss');
  for(let row=0;row<11;row++){
    const y=239+row*6, mid=Math.round(319+5*Math.sin(row*.7));
    for(let col=0;col<3;col++){
      const x=mid-19+col*13+(row%2)*2, dy=Math.floor(hash(row,col)*3);
      poly([[x+2,y+dy],[x+10,y+dy],[x+13,y+2+dy],[x+10,y+5+dy],[x,y+5+dy],[x-1,y+2+dy]],'rock');
      r(x+1,y+1+dy,10,3,(row+col)%3?'path':'stone'); r(x+3,y+dy,7,1,'plaster');
    }
  }
  function fence(x,y,count){
    r(x,y+5,count*12,3,'walnut'); r(x,y+5,count*12,1,'oak');
    r(x,y+11,count*12,2,'wood');
    for(let i=0;i<=count;i++){
      const a=x+i*12; r(a,y+1,4,15,'walnut'); r(a+1,y,2,14,'oak'); r(a+1,y,1,4,'edge');
    }
  }
  fence(3,17,39); fence(8,273,6); fence(390,274,7);
  function crown(x,y,s){
    const shape=[[-12,3],[-14,-1],[-11,-7],[-7,-8],[-6,-12],[0,-14],[5,-12],
      [7,-9],[11,-8],[13,-4],[12,0],[15,3],[12,8],[6,10],[1,9],[-4,11],[-11,9]];
    function lobe(dx,dy,size,k){
      poly(shape.map(([u,v])=>[x+dx+Math.round(u*size),y+dy+Math.round(v*size)]),k);
    }
    lobe(0,2,s,'pine'); lobe(-1,-1,s*.93,'pine2');
    lobe(-Math.round(3*s),-Math.round(3*s),s*.65,'pine3');
    for(const [dx,dy,size,k] of [[6,-4,.35,'pine3'],[-6,4,.31,'leaf'],[2,5,.36,'pine2']]){
      lobe(Math.round(dx*s),Math.round(dy*s),s*size,k);
    }
    for(let n=0;n<26;n++){
      const dx=Math.floor((hash(n,x)-.5)*18*s),dy=Math.floor((hash(y,n)-.5)*16*s);
      r(x+dx,y+dy,2+(n%3),1,n%4?'leaf':'sage');
      if(n%4===0) r(x+dx+2,y+dy-1,2,1,'sage');
    }
  }
  function tree(x,y,s){
    oval(x+3,y+4,Math.round(15*s),4,'fern');
    r(x-3,y-16,7,20,'deep'); r(x-2,y-14,4,17,'wood'); r(x-2,y-4,1,7,'oak');
    crown(x,y-20,s);
  }
  for(const [x,y,s] of [[6,38,1.7],[45,31,1.5],[92,20,1.8],[141,18,1.35],
    [204,12,1.4],[271,14,1.7],[343,19,1.6],[396,15,1.5],[461,38,2.3],
    [14,97,2.2],[468,117,2.4],[7,215,2.1],[463,233,2.15],[13,290,2.5],
    [108,300,1.65],[456,304,2.45]]) tree(x,y,s);
  // Shallow lily pool and its broken stone lip.
  oval(159,269,35,11,'fern'); oval(157,266,34,11,'rock'); oval(157,264,32,10,'stone');
  oval(158,264,29,8,'deep'); oval(159,265,28,7,'water');
  for(const [x,y] of [[143,263],[148,265],[173,268]]){
    oval(x,y,4,1,'sage'); r(x+1,y,2,1,'water');
  }
  sprig(131,260,'bud'); sprig(134,258,'sage'); r(148,262,3,2,'blush');
  function flowers(x,y,n){
    for(let i=0;i<n;i++){
      const a=x+Math.floor(hash(i,x)*24), c=y+Math.floor(hash(y,i)*10);
      sprig(a,c,'leaf'); r(a-1,c-3,3,2,i%4?'blush':'paper'); r(a,c-2,1,1,'gold');
    }
  }
  for(const [x,y,n] of [[19,116,9],[437,144,12],[38,249,13],[199,261,11],[253,280,9],
    [351,252,9],[404,258,12],[66,28,7],[219,26,6]]) flowers(x,y,n);
  // Flat stones and arching fiddlehead fronds at the water's edge.
  for(const [x,y] of [[134,272],[181,269],[193,265],[32,149],[442,184],[223,280],[373,265]]){
    oval(x,y,5,2,'fern'); poly([[x-4,y],[x-2,y-3],[x+1,y-4],[x+4,y-1],[x+3,y+1]],'rock');
    r(x-2,y-2,4,1,'stone');
    for(let j=0;j<4;j++){
      r(x+7+j,y-j,2,1,'sage'); r(x+8+j,y-j-2,1,2,'leaf');
      r(x+6-j,y-j-1,2,1,'moss');
    }
  }
  // A small garden bench and a postbox with a raised copper flag.
  for(const x of [61,86]) r(x,259,3,6,'deep');
  r(58,249,35,6,'walnut'); r(59,250,33,2,'oak'); r(59,253,33,1,'wood');
  r(58,257,36,4,'walnut'); r(59,257,34,2,'edge');
  r(345,252,4,13,'walnut'); r(345,253,1,10,'oak');
  r(341,246,13,9,'ebony'); r(343,244,9,2,'wine'); r(342,246,11,6,'berry');
  r(342,246,3,7,'rose'); r(350,242,1,8,'brass'); r(351,242,4,3,'gold');
}

function floorboards(b,x,y,w,h){
  const {r}=b;
  r(x,y,w,h,'plank');
  for(let j=0;j<h;j+=6){
    const row=Math.floor(j/6);
    for(let k=-1;k<Math.ceil(w/44);k++){
      const start=x+k*44+(row%3)*15,end=start+44;
      const a=Math.max(x,start), z=Math.min(x+w,end);
      if(z<=a) continue;
      const height=Math.min(6,h-j),v=hash(row,k,x);
      r(a,y+j,z-a,height,v<.32?'board':v>.82?'honey':'plank');
      r(a,y+j,z-a,1,'seam'); if(start>=x) r(a,y+j,1,height,'grain');
      if(height>3 && z-a>15){
        r(a+3,y+j+1,Math.min(z-a-4,8+Math.floor(v*9)),1,'shine');
        r(z-11,y+j+4,7,1,'grain');
        if(v<.13){r(z-9,y+j+3,3,1,'grain'); r(z-8,y+j+4,2,1,'honey');}
      }
    }
  }
}

function windowBay(b,x,y,w){
  const {r,frame}=b;
  frame(x-2,y-1,w+4,15,'wood','edge'); frame(x,y,w,12,'walnut','glass');
  r(x+1,y+1,w-2,3,'sky');
  for(let i=4;i<w-3;i+=9){r(x+i,y+4,2,2,'sky');r(x+i-1,y+6,1,1,'sky');}
  r(x+1,y+7,w-2,1,'wood'); r(x+(w>>1),y+1,2,10,'wood');
  r(x-3,y+12,w+6,2,'edge'); r(x-2,y+14,w+4,1,'walnut');
}
function walls(b){
  const {r,frame,poly}=b;
  r(53,46,379,197,'fern'); frame(50,40,380,201,'ink','walnut');
  floorboards(b,55,64,370,171);
  function back(x,y,w,h){
    r(x,y,w,h,'plaster'); r(x,y+2,w,2,'lime');
    for(let i=7;i<w-5;i+=17){r(x+i,y+6,5,1,'lime');}
    r(x,y+h-3,w,3,'wood'); r(x,y+h-3,w,1,'edge');
  }
  back(55,49,370,19); windowBay(b,140,50,36); windowBay(b,254,50,34); windowBay(b,309,50,32);
  // Copper-red clay tiles, laid in offset courses.
  r(50,40,380,10,'tileLo');
  for(let row=0;row<2;row++) for(let x=50-row*5;x<430;x+=11){
    const a=Math.max(50,x),end=Math.min(430,x+10);
    if(end<=a) continue;
    const y=40+row*4; r(a,y,end-a,3,'tile'); r(a,y,end-a,1,'tileHi'); r(a,y+3,end-a-1,1,'tile');
  }
  function partition(x,y,h) {
    r(x,y,5,h,'walnut'); r(x+1,y,2,h,'edge'); r(x+3,y,1,h,'wood');
    r(x,y+h-3,5,3,'ebony'); r(x+1,y+h-3,3,1,'oak');
  }
  partition(238,49,51); partition(238,122,56); partition(238,202,34);
  function cross(x,end){
    const w=end-x+1; r(x,138,w,10,'ebony'); r(x,139,w,2,'oak');
    r(x,141,w,5,'plaster'); r(x,146,w,1,'wood');
    for(let i=x+6;i<end-2;i+=31){r(i,140,3,7,'wood');r(i,141,1,5,'oak');}
  }
  cross(55,153); cross(182,304); cross(333,424);
  for(const [x,w] of [[55,99],[182,56],[243,62],[333,92]]){
    r(x,148,w,7,'plaster');r(x,153,w,2,'wood');r(x,153,w,1,'edge');
  }
  for(const x of [154,305]) {r(x,145,28,2,'oak'); r(x,145,28,1,'edge');}
  function sill(x,w){
    r(x,233,w,7,'ebony'); r(x,233,w,2,'edge'); r(x,235,w,3,'wood');
    for(let a=x+8;a<x+w-2;a+=17) r(a,236,1,2,'walnut');
  }
  sill(50,253); sill(336,94);
  r(303,233,33,7,'oak'); r(303,234,33,1,'shine'); r(303,238,33,1,'walnut');
  // The open front door rests against the east jamb.
  poly([[336,231],[344,223],[344,233],[336,241]],'walnut');
  poly([[337,231],[343,225],[343,232],[337,238]],'oak'); r(341,231,1,2,'brass');
  for(const x of [50,425]){r(x,50,5,183,'ebony');r(x+1,50,2,183,'oak');}
}

function carpet(b,x,y,w,h,body,trim,detail){
  const {r,frame}=b;
  for(let dx=1;dx<w;dx+=3){r(x+dx,y-1,1,2,trim);r(x+dx,y+h-1,1,2,trim);}
  frame(x,y,w,h,trim,body);
  r(x+2,y+2,w-4,1,detail); r(x+2,y+h-3,w-4,1,detail);
  for(let i=5;i<w-3;i+=8){
    for(const j of [3,h-5]){ r(x+i,y+j,3,1,trim);r(x+i+1,y+j+1,1,1,trim); }
  }
  const cy=y+(h>>1),cx=x+(w>>1);
  for(const dx of [-13,0,13]){
    const size=dx===0?4:2;
    for(let j=-size;j<=size;j++){
      const offset=size-Math.abs(j);
      r(cx+dx-offset,cy+j,1,1,trim);r(cx+dx+offset,cy+j,1,1,trim);
    }
    r(cx+dx,cy,1,1,detail);
  }
}
function chest(b,x,y,w,h,drawers=2){
  const {r,frame}=b;
  r(x+2,y+h-2,3,4,'ebony'); r(x+w-5,y+h-2,3,4,'ebony');
  frame(x,y,w,h,'ebony','wood'); r(x+1,y+1,w-2,3,'oak');
  r(x,y+4,w,2,'walnut');r(x,y+4,w,1,'edge');
  const dh=Math.floor((h-7)/drawers);
  for(let i=0;i<drawers;i++){
    const yy=y+6+i*dh;frame(x+3,yy,w-6,dh,'walnut','oak'); r(x+(w>>1)-1,yy+1,3,1,'brass');
  }
}
function book(b,x,y,w,h,k){
  const {r}=b; r(x,y,w,h,'ebony');r(x+1,y,w-1,h-1,k);
  r(x+1,y+1,w-1,1,'edge');
}
function pot(b,x,y){
  const {r,sprig}=b;
  r(x-3,y,6,4,'rust');r(x-4,y-1,8,2,'coral');r(x-2,y+1,1,2,'blush');
  sprig(x,y-5,'leaf');sprig(x-2,y-4,'sage');r(x+1,y-7,3,2,'fern');
}
function lampshade(b,x,y){
  const {r,poly}=b;
  r(x,y+4,2,7,'brass');r(x-3,y+11,8,2,'walnut');r(x-2,y+10,6,2,'gold');
  poly([[x-3,y-3],[x+5,y-3],[x+8,y+5],[x-6,y+5]],'brass');
  poly([[x-2,y-3],[x+4,y-3],[x+6,y+4],[x-5,y+4]],'shade');
  r(x-4,y+4,10,1,'bulb');
}
function bedroom(b) {
  const {r,frame,poly}=b;
  carpet(b,109,91,59,26,'teal','sea','mint');
  // Carved bedstead and a hand-pieced falling-star quilt.
  r(67,75,42,33,'shadow');frame(65,60,42,44,'ebony','wood');
  poly([[66,64],[70,60],[77,60],[79,57],[93,57],[96,60],[101,60],[105,64],[105,72],[66,72]],'walnut');
  r(72,62,28,2,'oak');frame(68,68,36,32,'walnut','paper');
  for(const x of [69,86]){
    frame(x,69,16,9,'grain','cream');r(x+2,70,11,1,'paper');r(x+2,76,12,1,'shine');
  }
  frame(68,78,36,22,'wine','berry');r(69,79,34,3,'rose');r(70,82,32,1,'blush');
  for(let j=0;j<2;j++) for(let i=0;i<4;i++){
    const x=73+i*8,y=86+j*7;
    poly([[x,y-2],[x+3,y],[x,y+3],[x-3,y]],(i+j)%2?'rose':'blush');
    r(x,y,1,1,'wine');
  }
  frame(65,98,42,7,'walnut','oak');r(67,99,38,1,'edge');
  for(const x of [65,103]){
    r(x,63,4,11,'wood');r(x,61,4,3,'edge');r(x,98,4,10,'walnut');r(x,97,4,2,'edge');
  }
  chest(b,110,66,17,14,1); lampshade(b,117,55);
  chest(b,193,55,29,26,1);frame(195,58,25,19,'walnut','oak');
  for(const x of [196,208]){frame(x,59,11,16,'wood','oak'); r(x+2,61,1,11,'edge');}
  r(204,66,1,3,'gold');r(209,66,1,3,'gold');
  r(192,54,31,3,'walnut');r(194,54,27,1,'edge');
  // A hanging ivy pot with two trailing vines.
  r(229,50,1,7,'wood');r(226,55,1,4,'brass');r(232,55,1,4,'brass');
  r(226,58,7,5,'rust');r(225,58,9,2,'coral');
  for(const [x,y] of [[226,57],[230,58],[233,60],[232,63],[231,66],[225,61],[224,64]]){
    r(x,y,3,2,'leaf');r(x,y,1,1,'sage');r(x+1,y+2,1,2,'fern');
  }
}
function study(b) {
  const {r,frame,poly}=b;
  carpet(b,295,91,61,23,'honey','wood','edge');
  chest(b,366,54,45,25,1);
  for(let row=0;row<2;row++){
    const y=57+row*9; r(369,y,39,8,'ebony');
    let x=370;
    for(let i=0;i<9;i++){
      const w=2+((i+row)%3),h=4+((i*2+row)%4);
      book(b,x,y+8-h,w,h,['teal','rust','gold','wine','sage'][(i+row)%5]); x+=w+1;
    }
    r(367,y+8,43,1,'edge');
  }
  // Writing desk with kneehole, an open atlas and a curved green banker's lamp.
  r(303,75,49,13,'shadow');r(301,74,4,14,'walnut');r(347,74,4,14,'walnut');
  chest(b,334,69,17,17,2);frame(300,66,52,11,'walnut','oak');r(301,75,50,1,'edge');
  frame(311,56,21,13,'ebony','teal');r(313,58,17,8,'deep');
  r(314,59,10,1,'mint');r(314,62,7,1,'sea');r(316,64,12,1,'leaf');
  r(312,69,19,3,'rock');r(314,69,14,1,'stone');r(319,71,5,1,'lime');
  r(341,64,2,6,'brass');r(338,69,7,2,'brass');
  frame(334,59,12,5,'deep','teal');r(336,58,8,1,'sea');r(335,64,10,1,'bulb');
  frame(305,65,4,5,'ebony','teal');r(307,61,1,5,'ebony');r(308,59,2,3,'paper');
  frame(354,52,8,9,'walnut','paper');r(356,55,4,3,'sage');
}

function kitchen(b){
  const {r,frame,oval,poly}=b;
  // A tiled niche, copper boiler and enamel coffee cups.
  frame(61,150,35,36,'walnut','mint');
  for(let y=152;y<166;y+=4)for(let x=63;x<95;x+=5){
    r(x,y,4,3,(x+y)%3?'paper':'sea');
  }
  frame(62,166,34,23,'ebony','teal');r(63,167,32,4,'stone');r(63,171,32,1,'paper');
  frame(65,175,18,11,'deep','sea'); frame(67,177,14,6,'teal','deep');
  r(68,177,11,1,'brass'); r(86,176,6,9,'fern');r(87,176,4,1,'gold');
  r(67,166,18,3,'walnut');r(69,155,12,11,'rust');oval(75,155,6,2,'coral');
  r(72,154,5,1,'blush');r(70,158,2,5,'blush');frame(73,157,5,5,'brass','paper');r(75,158,1,2,'ebony');
  r(80,159,5,2,'brass');r(83,160,2,3,'brass');r(81,164,5,3,'cream');r(86,164,2,2,'stone');
  chest(b,98,157,42,16,1);
  for(let i=0;i<3;i++){
    const x=102+i*7;frame(x,152,5,7,'wood',['rust','sea','gold'][i]);r(x,151,5,2,'ebony');
    r(x+1,155,3,2,'paper');
  }
  r(125,155,11,4,'walnut'); r(126,155,9,2,'grain'); r(129,152,6,1,'rock');r(134,152,3,1,'wood');
  carpet(b,162,181,54,38,'sage','fern','mint');
  // Oval-ended oak refectory table, checked runner, bowl of tangerines.
  for(const x of [171,203]){r(x,198,4,12,'walnut');r(x,200,1,7,'oak');}
  oval(189,194,21,9,'walnut');r(169,188,40,10,'walnut');
  poly([[173,184],[204,184],[209,188],[209,197],[205,201],[172,201],[168,197],[168,189]],'oak');
  r(174,185,29,1,'edge');r(171,199,34,1,'wood');
  r(184,184,12,17,'cream');for(let x=186;x<=194;x+=5)r(x,184,1,17,'coral');
  for(let y=186;y<201;y+=4)r(184,y,12,1,'blush');
  oval(190,192,7,3,'teal');oval(190,191,7,2,'sea');
  for(const [x,y] of [[186,189],[190,187],[193,190]]){oval(x,y,2,2,'coral');r(x-1,y-1,1,1,'gold');}
  for(const x of [182,191])r(x,213,3,6,'walnut');
  frame(180,209,16,6,'walnut','oak');r(182,210,12,1,'edge');
}

function sittingRoom(b){
  const {r,frame,oval,poly}=b;
  carpet(b,253,184,60,38,'berry','wine','rose');
  r(253,165,2,22,'brass');oval(254,187,5,2,'walnut'); lampshade(b,253,164);
  // Reading chair with a worn seat and folded striped throw.
  for(const x of [266,281])r(x,199,3,6,'walnut');
  frame(265,174,21,23,'deep','teal');r(267,173,17,2,'teal');r(268,175,15,2,'sea');
  r(269,179,12,10,'sea');r(270,180,1,7,'mint');frame(266,190,19,12,'deep','teal');
  r(268,190,15,5,'sea');r(269,195,13,1,'mint');
  for(const x of [263,282]){frame(x,187,5,13,'deep','teal');r(x+1,187,3,3,'mint');}
  r(277,187,5,14,'gold');r(278,187,1,13,'edge');for(const y of [196,199])r(277,y,5,1,'rust');
  chest(b,348,158,51,22,1);
  frame(350,165,47,12,'walnut','ebony');
  for(let i=0;i<8;i++){r(352+i*2,168-i%3,1,8+i%3,i%3?'rock':'rose');}
  frame(370,166,25,10,'wood','oak');
  for(let x=373;x<=391;x+=3)r(x,168,1,6,'wood');
  // Gramophone: flared scalloped brass horn, curved throat and a shellac disc.
  frame(353,155,23,6,'walnut','oak');oval(361,156,7,2,'ebony');r(360,155,3,1,'gold');
  r(370,148,2,9,'brass'); r(367,155,4,2,'gold');
  poly([[371,151],[368,151],[365,149],[362,149],[357,146],[356,141],[361,138],[367,140],[368,145]],'brass');
  poly([[370,149],[365,147],[358,145],[358,141],[362,140],[366,142]],'gold');
  poly([[356,141],[360,138],[365,139],[367,142],[365,146],[361,148],[356,146],[355,144]],'edge');
  poly([[357,142],[361,140],[365,141],[365,144],[361,146],[357,145]],'rust');r(360,142,3,2,'walnut');
  pot(b,390,155);frame(400,167,17,14,'walnut','wood');
  for(let i=0;i<4;i++){frame(401+i*3,162+i%2,6,10,'ebony',i%2?'teal':'rose');}
  r(400,171,17,3,'oak');r(401,171,15,1,'edge');
  // Low couch with turned feet and two embroidered cushions.
  for(const x of [352,404])r(x,224,3,4,'walnut');
  frame(350,204,59,21,'wine','berry');r(353,203,53,3,'berry');r(354,205,51,1,'rose');
  for(const x of [354,380]){frame(x,212,26,8,'wine','rose');r(x+2,213,21,1,'blush');}
  for(const x of [349,404]){frame(x,210,6,14,'wine','berry');r(x+1,211,4,2,'rose');}
  for(const [x,k,t] of [[357,'sea','mint'],[391,'gold','edge']]){
    frame(x,206,9,8,'wood',k);r(x+3,208,3,1,t);r(x+4,207,1,4,t);
  }
  // Two devices at their activity stations: a portrait phone and a horizontal handset.
  frame(371,213,5,8,'ebony','rose');r(372,214,3,3,'sky');r(373,218,1,1,'paper');
  frame(266,190,9,5,'ebony','deep');r(268,191,5,3,'sea');r(270,191,1,2,'gold');

}

function drawLight(ctx,b,light,amber){
  const {poly}=b;
  ctx.save();
  for(const [x,w] of [[141,34],[255,32],[310,30]]){
    const dx=Math.round(8+amber*16);
    ctx.globalAlpha=.09+.09*light+.13*amber;
    for(let i=0;i<2;i++){
      const a=x+i*Math.ceil(w/2);
      poly([[a,67],[a+w/2-1,67],[a+w/2-1+dx,82],[a+dx,82]],'bulb');
    }
  }
  ctx.restore();
}

function lampPools(ctx,b,light){
  if(light>=.95) return;
  ctx.save();
  for(const [x,y,rx,ry] of [[117,75,17,7],[341,73,17,7],[254,180,17,8],[319,244,20,6]]){
    for(let i=3;i>0;i--){
      ctx.globalAlpha=(1-light)*.055;
      b.oval(x,y,Math.round(rx*i/3),Math.max(1,Math.round(ry*i/3)),'bulb');
    }
  }
  ctx.restore();
}
function paint(ctx,p,light,amber){
  const b=brushes(ctx,p);
  orchard(b); walls(b); drawLight(ctx,b,light,amber);
  bedroom(b);study(b);kitchen(b);sittingRoom(b);
  // Twin iron porch lanterns.
  for(const x of [298,340]){
    b.frame(x-2,234,5,5,'ebony','bulb');b.r(x-3,233,7,1,'walnut');b.r(x,235,1,3,'brass');
  }
  lampPools(ctx,b,light);
}
function animate(ctx,b,time,light){
  const t=Math.floor(time*3);
  for(let i=0;i<3;i++){
    const f=((t+i*3)%9+9)%9;
    b.r(153+i*7+Math.floor(f/3),264+i%2*4,2+Math.min(f,8-f),1,'ripple');
  }
  ctx.save();
  for(let i=0;i<4;i++){
    const phase=(time*.42+i*.27)%1;
    ctx.globalAlpha=.26*(1-phase);
    b.r(82+Math.round(Math.sin(phase*6+i)*1.4),162-Math.floor(phase*9),2,1,'cream');
  }
  if(light<.55)for(let i=0;i<12;i++){
    const x=32+Math.floor(hash(i,402)*411), y=252+Math.floor(hash(i,80)*42);
    const pulse=(1+Math.sin(time*1.5+i*4))/2;
    ctx.globalAlpha=(1-light)*pulse*.85;
    b.r(x+Math.round(Math.sin(time*.5+i)*2),y+Math.round(Math.sin(time*.7+i)),1,1,'bulb');
  }
  ctx.restore();
}

// Cache the still artwork per destination canvas; only the tiny animated accents redraw each frame.
const scenes = new WeakMap();

export function drawScene(ctx, {minute=720,time=0}={}) {
  const m=((Math.floor(Number.isFinite(minute)?minute:720)%1440)+1440)%1440;
  const [light,amber]=daylight(m), key=light+'-'+amber;
  let cache=scenes.get(ctx);
  if(!cache||cache.key!==key){
    const surface=cache?.surface ?? (typeof OffscreenCanvas==='function'
      ? new OffscreenCanvas(W,H) : ctx.canvas?.ownerDocument?.createElement('canvas'));
    if(surface && (surface.width!==W||surface.height!==H)){surface.width=W;surface.height=H;}
    cache={surface,key,p:palette(light,amber)};
    if(surface)paint(surface.getContext('2d'),cache.p,light,amber);
    scenes.set(ctx,cache);
  }
  ctx.save();
  ctx.imageSmoothingEnabled=false;
  if(cache.surface)ctx.drawImage(cache.surface,0,0);
  else paint(ctx,cache.p,light,amber);
  animate(ctx,brushes(ctx,cache.p),Number.isFinite(time)?time:0,light);
  ctx.restore();
}
