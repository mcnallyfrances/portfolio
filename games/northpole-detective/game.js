(() => {
const c=document.getElementById("game"),x=c.getContext("2d"); x.imageSmoothingEnabled=false;
const W=c.width,H=c.height,T=32;
const VW=7640; // the outdoor village is wider than one screen: the elf break area is on the right
const $=s=>document.querySelector(s);
const SAVE_KEY="northpole-detective-save-v1";
const state={started:false,clues:[],cleared:new Set(),highlighter:false,dialogue:false,final:false,scene:"village"};
const keys={};
const SPAWN={x:430,y:470};
const player={x:SPAWN.x,y:SPAWN.y,w:24,h:30,speed:2.4,dir:"up"};
const pivot={x:SPAWN.x-30,y:SPAWN.y+12};
const suspects=[
 {name:"Cupcake Jingles",fabric:"Green",hair:"Brown",hat:"Red",bell:"Yes",job:"Present maker"},
 {name:"Gumdrop Silver Bell",fabric:"Green",hair:"Yellow",hat:"Green",bell:"Yes",job:"Present maker"},
 {name:"Bonbon Sticky Ribbon",fabric:"Red",hair:"Brown",hat:"Green",bell:"No",job:"Library keeper"},
 {name:"Marshmallow Ladrizzle",fabric:"Red",hair:"Yellow",hat:"Blue",bell:"Yes",job:"Kitchen cook"},
 {name:"Scarlet Sugarplum",fabric:"Green",hair:"Yellow",hat:"Green",bell:"No",job:"Reindeer shepherd"}
];
// Clue mapping from Mady's story notes. Each clue now sits inside its building (scene).
const clues=[
 {id:"hat",name:"Green Hat",detail:"A green hat was found in the reindeer stable.",at:"Stable",scene:"Stable",x:790,y:262},
 {id:"bell",name:"Shoe With No Bell",detail:"A shoe with no bell was left in the bedchamber.",at:"Bedchamber",scene:"Bedchamber",x:420,y:300},
 {id:"fabric",name:"Green Fabric",detail:"A little piece of green dress fabric was left in the library.",at:"Library",scene:"Library",x:660,y:455},
 {id:"hair",name:"Yellow Hair",detail:"A strand of yellow hair was found near the lockers.",at:"Lockers",scene:"Lockers",x:860,y:440}
];
// Each profile has a distinct hat, hair, dress and shoe combination.
const newNames=["Peppermint Patty","Licorice Aurora","Cinnamon Starling","Cocoa Snowdrop","Pippin Pinecone","Maple Mittens","Toffee Twinkle","Clementine Frost","Sprinkle Moon","Nutmeg Noel"];
const keyOf=s=>[s.hat,s.hair,s.fabric,s.bell].join("/");
for(const hat of ["Blue","Red","Green"])for(const hair of ["Yellow","Brown"])for(const fabric of ["Green","Red"])for(const bell of ["Yes","No"]){
 const profile={hat,hair,fabric,bell};
 if(newNames.length&&!suspects.some(s=>keyOf(s)===keyOf(profile)))suspects.push({...profile,name:newNames.shift()});
}
let culprit=-1,deck=[];
const required=suspects.length-1;
function assignCase(i){
 culprit=i;
 const s=suspects[i];
 const descriptions={hat:s.hat+" hat",fabric:s.fabric+" dress fabric",hair:s.hair+" hair",bell:s.bell==="Yes"?"Shoe with a bell":"Shoe without a bell"};
 for(const q of clues){q.name=descriptions[q.id];q.detail="Found in the "+q.at+"."}
}
function nextCase(){
 if(!deck.length){
  deck=suspects.map((_,i)=>i);
  for(let i=deck.length-1;i>0;i--){const j=Math.floor(Math.random()*(i+1));[deck[i],deck[j]]=[deck[j],deck[i]]}
  if(deck.at(-1)===culprit)deck.unshift(deck.pop())
 }
 assignCase(deck.pop())
}
function replay(){
 stopPark();
 pauseWalk();nextCase();
 Object.assign(state,{started:false,final:false,clues:[],cleared:new Set(),highlighter:false,scene:"village",returnTo:null});
 Object.assign(player,SPAWN);Object.assign(pivot,{x:player.x-30,y:player.y});
 $("#endingPanel").classList.add("hidden");$("#clueCount").textContent="0/4";
 $("#mission").textContent="New case! Talk to Cupcake near Santa’s Workshop.";
 save();renderChart();renderBag();toast("New mystery! Your stars and shops are safe.")
}

const buildings=[
 {name:"Christmas Kitchen",x:1600,y:78,w:240,h:170,roof:"#b83257",body:"#914528",doorX:1703,enter:true},
 {name:"Bedchamber",x:70,y:65,w:210,h:145,roof:"#d44b56",body:"#9a552f",doorX:160,enter:true},
 {name:"Santa's Workshop",x:340,y:45,w:280,h:175,roof:"#d83b46",body:"#8a4a2c",doorX:465,enter:true},
 {name:"Stable",x:680,y:65,w:210,h:145,roof:"#6a3f27",body:"#a36538",doorX:775,enter:true},
 {name:"Library",x:70,y:285,w:210,h:145,roof:"#c93644",body:"#9b5930",doorX:160,enter:true},
 {name:"Lockers",x:680,y:285,w:210,h:145,roof:"#338d65",body:"#98512e",doorX:775,enter:true}
];
const npc={name:"Cupcake Jingles",x:390,y:245};
const santa={name:"Santa",x:555,y:245};
// Trip wire inside the stable. Only shows up when Pivot's collar scan is close.
const trap={x:700,y:296,w:180,h:14};
const reindeer=["Peppermint Pudding","Bingles the Jingles","Moonbeam Marshmallow","Sickle Moon","Cupcake Comet","Twizzle Taffy","Toffee Tumble","Icing Lacing"];
// Gentle snow: small flakes that drift side to side as they fall
let snow=Array.from({length:150},()=>({x:Math.random()*VW,y:Math.random()*H,s:1+Math.floor(Math.random()*2.4),v:.18+Math.random()*.3,ph:Math.random()*6.3,a:.45+Math.random()*.45}));
// Christmas trees (scale s). Each one has collision so nobody walks through or on top of it.
const trees=[{x:480,y:350,s:1},{x:1100,y:215,s:.5},{x:1010,y:470,s:.45}];
function treeSolids(t){const k=t.s,cx=t.x,cy=t.y;return[{x:cx-40*k,y:cy-95*k,w:80*k,h:40*k},{x:cx-80*k,y:cy-55*k,w:160*k,h:55*k},{x:cx-110*k,y:cy-5*k,w:220*k,h:75*k},{x:cx-12*k,y:cy+65*k,w:24*k,h:45*k}]}
// Elf break area: picnic blanket with food baskets, and the North Pole basketball court
const blanket={x:1010,y:300,w:170,h:110};
const baskets=[{x:1030,y:318,w:34,h:26},{x:1128,y:368,w:34,h:26}];
const court={x:1270,y:190,w:240,h:310};
const hoops=[{x:1258,side:1},{x:1522,side:-1}];
const hoopSolids=hoops.map(h=>({x:h.x-7,y:court.y+court.h/2+8,w:14,h:12}));
const ball={x:court.x+court.w/2,y:court.y+court.h/2+20,vx:0,vy:0};

// ---------- scenes ----------
const EXIT={x:430,y:522,w:100,h:18};
const interiors={
 "Christmas Kitchen":{wall:"#853748",trim:"#58c96d",draw:drawKitchen,solids:[{x:38,y:150,w:695,h:106},{x:40,y:343,w:185,h:97},{x:732,y:343,w:186,h:97}]},
 Stable:{wall:"#7a4a2c",trim:"#ef4f5f",solids:[{x:110,y:330,w:96,h:40},{x:330,y:430,w:96,h:40},{x:560,y:250,w:70,h:36},trap],draw:drawStableRoom},
 Library:{wall:"#5b2f3d",trim:"#58c96d",solids:[{x:240,y:330,w:150,h:48},{x:570,y:330,w:150,h:48}],draw:drawLibraryRoom},
 Bedchamber:{wall:"#3c2f5e",trim:"#f6db54",solids:bedSolids(),draw:drawBedRoom},
 Lockers:{wall:"#2d4a5e",trim:"#ef4f5f",solids:[{x:190,y:330,w:230,h:24},{x:540,y:330,w:230,h:24}],draw:drawLockerRoom},
 // Santa's Workshop: open to explore. No mystery clue in here.
 "Santa's Workshop":{wall:"#7a2430",trim:"#58c96d",solids:[{x:120,y:250,w:200,h:50},{x:640,y:250,w:200,h:50},{x:380,y:360,w:200,h:44}],draw:drawWorkshopRoom}
};
function bedSolids(){let s=[];for(let r=0;r<2;r++)for(let i=0;i<5;i++)s.push({x:50+i*100,y:210+r*120,w:64,h:38});s.push({x:620,y:190,w:130,h:84},{x:790,y:190,w:130,h:84});return s}
function villageSolids(){return buildings.map(b=>({x:b.x,y:b.y+35,w:b.w,h:b.h-35})).concat(...trees.map(treeSolids),baskets,hoopSolids)}
function solids(){return state.scene==="village"?outdoorObstacles:interiors[state.scene].solids}
function bounds(){
 if(state.scene==="village")return{x1:20,x2:VW-20,y1:150,y2:H-25};
 const onMat=player.x>EXIT.x&&player.x<EXIT.x+EXIT.w;
 return{x1:30,x2:W-30,y1:165,y2:onMat?H-8:H-30};
}
const feet=(px,py)=>({x:px-10,y:py+6,w:20,h:14});
const hit=(a,b)=>a.x<b.x+b.w&&a.x+a.w>b.x&&a.y<b.y+b.h&&a.y+a.h>b.y;
function blocked(px,py){const f=feet(px,py);return solids().some(s=>hit(f,s))}
const worldW=()=>state.scene==="village"?VW:W;

function openRoom(b){
 stopPark();
 riding=0;
 state.scene=b.name;state.returnTo={x:b.doorX+17,y:b.y+b.h+12};
 player.x=480;player.y=488;pivot.x=450;pivot.y=500;
 toast(`Inside ${b.name.startsWith("Santa")?"":"the "}${b.name}. Gingerbread tiles: no more floating!`);
 save();
}
function exitBuilding(){
 keyboardPlot=false;
 riding=0;
 const r=state.returnTo||SPAWN;
 state.scene="village";player.x=r.x;player.y=r.y;pivot.x=r.x-30;pivot.y=r.y+12;save();
}

// ---------- drawing helpers ----------
function rect(a,b,c,d,col){x.fillStyle=col;x.fillRect(Math.round(a),Math.round(b),c,d)}
function txt(t,a,b,size=12,col="#fff",align="left"){x.font=`bold ${size}px "Courier New"`;x.textAlign=align;x.fillStyle="#071020";x.fillText(t,a+2,b+2);x.fillStyle=col;x.fillText(t,a,b);x.textAlign="left"}
function dist(a,b){return Math.hypot(player.x-a,player.y-b)}
const now=()=>performance.now();
const floating=()=>state.scene==="village"; // magical snow floats you; gingerbread tiles stop it

function drawSky(){
 const t=now()/1000,left=Math.floor(cam.x),width=W+8;
 const dusk=x.createLinearGradient(0,0,0,155);
 ["#100e40","#302171","#824698","#f7a8c7"].forEach((c,i)=>dusk.addColorStop(i/3,c));
 rect(left,0,width,155,dusk);
 x.save();
 for(let j=0;j<3;j++){
  const tint=["#429cff","#ff72ce","#9ae6ff"][j];
  for(let pass=0;pass<3;pass++){
   x.globalAlpha=[.10,.22,.62][pass];x.lineWidth=[36,15,2][pass];x.strokeStyle=tint;
   x.beginPath();
   for(let a=left-30;a<left+width+30;a+=6){
    const u=(a-cam.x*.65)/104+j*1.76;
    const b=58+j*9+29*Math.sin(u+t*.29)+15*Math.sin(1.9*u-t*.36)+6*Math.cos(3*u+t*.4);
    x.lineTo(a,b+pass*2)
   }
   x.stroke()
  }
 }
 for(let i=0;i<100;i++){
  const a=left+((i*379+12000-left*.24)%1000)-15,b=5+(i*73%135),k=.5+.5*Math.cos(t*(1.2+i%4*.37)+i*9);
  x.globalAlpha=.3+.7*k;
  rect(a,b,2,2,"#fff");
  if(i%5===0){let d=2+4*k;rect(a-d,b,2*d,1,cream);rect(a,b-d,1,2*d,cream)}
 }
 x.restore()
}
function drawGround(){rect(0,150,VW,H-150,"#dff4ff"); for(let i=0;i<16;i++){rect(445+i*8,220+i*14,18,18,i%3===0?"#e94458":i%3===1?"#5ecf76":"#f6db54")}}
function drawBuilding(b){
 if(b.mall&&!free(b)&&!owned.includes(b.name))x.globalAlpha=.63;
 if(b.name===kitchen){
 rect(1780,55,26,60,"#92382f");rect(1776,52,34,8,"white");
 for(let i=0;i<5;i++){let p=(now()/55+i*10)%50;x.globalAlpha=.6-p/90;dot(1793+Math.sin(p/10)*7,51-p,5+p/6,cream)}x.globalAlpha=1
 }
 rect(b.x,b.y+35,b.w,b.h-35,b.body); rect(b.x-8,b.y+25,b.w+16,18,"#fff");
 x.fillStyle=b.roof;x.beginPath();x.moveTo(b.x-15,b.y+40);x.lineTo(b.x+b.w/2,b.y-10);x.lineTo(b.x+b.w+15,b.y+40);x.fill();
 drawIcicles(b);x.globalAlpha=1;
 for(let j=8;j<b.w;j+=16)dot(b.x+j,b.y+36,3+Math.sin(now()/420+j),j%32===8?gold:"#ffc7cd");
 for(let i=0;i<4;i++){rect(b.x+20+i*48,b.y+70,25,28,"#ffd85c");rect(b.x+22+i*48,b.y+72,9,24,"#ff9f43")}
 rect(b.doorX,b.y+b.h-48,34,48,"#4a2d2b"); txt(b.name,b.x+b.w/2,b.y+58,12,"#fff6b7","center");
 if(b.enter){rect(b.doorX+25,b.y+b.h-26,4,4,"#ffd85c")}
 for(let i=0;i<b.w;i+=22) rect(b.x+i,b.y+b.h-5,12,7,i%44?"#58c96d":"#ef4f5f");
 // sparkle over doors that still hide a clue
 if(state.started&&clues.some(q=>q.scene===b.name&&!state.clues.includes(q.id))){
  let s=Math.sin(now()/150)*3;txt("✦",b.doorX+17,b.y+b.h-56+s,18,"#ffe75d","center");
 }
}
function drawIcicles(b){
 // pixel icicles hanging from the white frosting trim under each roof
 const y0=b.y+43;
 for(let ix=b.x-6,i=0;ix<b.x+b.w+4;ix+=11,i++){
  const len=6+((i*37+b.x)%5)*3;
  rect(ix,y0,5,len*.45,"#eaf8ff");rect(ix+1,y0+len*.45,3,len*.35,"#bfe6fb");rect(ix+2,y0+len*.8,1,len*.25,"#8fd0f2");
  rect(ix+1,y0+1,1,len*.4,"#ffffff");
  if((i+Math.floor(now()/900))%9===0)rect(ix+2,y0+len+2,1,2,"#bfe6fb"); // tiny twinkle drip
 }
}
function drawTree(t={x:480,y:350,s:1}){
 const cx=t.x,cy=t.y,k=t.s;x.fillStyle="#176c45";
 for(let i=0;i<4;i++){x.beginPath();x.moveTo(cx,cy+(-135+i*28)*k);x.lineTo(cx+(-75-i*12)*k,cy+(-35+i*35)*k);x.lineTo(cx+(75+i*12)*k,cy+(-35+i*35)*k);x.fill()}
 rect(cx-10*k,cy+65*k,20*k,45*k,"#6e402b");txt("★",cx,cy-140*k,Math.round(28*k)+4,"#ffe46a","center");
 for(let i=0;i<20;i++){let a=i*.9,r=(15+(i%5)*15)*k;rect(cx+Math.cos(a)*r-3,cy-55*k+Math.sin(a)*r*.8,Math.max(4,7*k),Math.max(4,7*k),i%2?"#ffdd55":"#f04d68")}
 // snow resting on the branches
 for(let i=0;i<4;i++)rect(cx+(-60-i*12)*k,cy+(-38+i*35)*k,(120+i*24)*k,3,"#f4fbff");
 if(k===1)trimTree(cx,cy);
}
function drawElf(px,py,col="#2fa65d",hat="#e53e51"){rect(px-8,py-12,16,20,col);rect(px-6,py-22,12,12,"#f2b78c");x.fillStyle=hat;x.beginPath();x.moveTo(px-9,py-20);x.lineTo(px,py-34);x.lineTo(px+9,py-20);x.fill();rect(px-8,py-22,16,3,"#78422a");rect(px-4,py-18,2,3,ink);rect(px+3,py-18,2,3,ink);dot(px,py-34,3,gold);dot(px+11,py-9+Math.sin(now()/200)*4,4,"#fac095");rect(px-8,py+8,6,9,"#4b2b32");rect(px+2,py+8,6,9,"#4b2b32")}
function drawSanta(){rect(santa.x-12,santa.y-12,24,28,"#d83b46");rect(santa.x-9,santa.y-25,18,15,"#f0b58d");rect(santa.x-11,santa.y-10,22,7,"#fff");txt("SANTA",santa.x,santa.y-32,10,"#fff","center")}
function drawPlayer(){
 if(riding&&car)gingerCar(player.x,player.y+12);else if(riding)dot(player.x,player.y+10,26,"#ff89ab");
 let bob=floating()?Math.sin(now()/180)*1.5-3:0,px=player.x,py=player.y+bob-lift;
 if(floating()){x.globalAlpha=.18;rect(px-12,player.y+19,24,4,"#1a2a55");x.globalAlpha=1}
 x.fillStyle="#fff";x.beginPath();x.arc(px,py,13,0,7);x.fill();x.beginPath();x.arc(px,py-20,10,0,7);x.fill();
 rect(px-11,py-7,22,22,"#c49b73");rect(px-13,py-31,26,5,"#b9916c");rect(px-8,py-40,16,10,"#b9916c");
 rect(px-13,py-14,26,4,"#e8434e");rect(px-5,py-14,5,4,"#fff");rect(px+4,py-14,5,4,"#47a968");
 const stride=moving>now()?Math.sin(now()/65)*3:0;
 rect(px-10,py+12+stride,8,8,"#49342c");rect(px+2,py+12-stride,8,8,"#49342c");
 rect(px-9,py-35,18,4,ink);rect(px+6,py-38,5,5,berry);
 for(let j of [-1,1]){rect(px+4*j-1,py-25,3,now()%3000<150?1:4,ink);rect(px+j*7-2,py-19,4,3,"#ff9ea0")}
 rect(px,py-21,8,3,"#ee7027");rect(px-18,py+1,13,12,"#874821");rect(px-14,py-4,4,10,gold);
 rect(px-11,py-13,5,15,berry);rect(px-11,py-6,5,3,pine);dot(px+2,py,2,ink);dot(px+2,py+7,2,ink);
 wear(player.x,py);x.strokeStyle="#342c2b";x.lineWidth=3;x.beginPath();x.arc(px+17,py-12,7,0,7);x.stroke();x.beginPath();x.moveTo(px+22,py-7);x.lineTo(px+29,py);x.stroke()
}

function drawPivot(){
 let a=pivot.x,b=pivot.y-pupLift+(floating()?-3:0)+Math.sin(now()/100)*1.5;
 if(now()<joy)b-=Math.abs(Math.sin(now()/120))*12;
 if(now()<feed)b+=4;
 // Pivot: a small, fluffy golden teddy-bear Goldendoodle (curly coat, round teddy face, floppy ears)
 const fur="#e9a94f",light="#f7cf84",shade="#bf7b34",dark="#8f5424",muzzle="#fbe3b4",t=now();
 const curl=(cx,cy,r,col)=>{dot(cx,cy,r,col);dot(cx-r*.45,cy-r*.35,r*.42,light)};
 // wagging fluffy tail
 const wag=Math.sin(t/75)*5;curl(a-16,b-6+wag,5,fur);curl(a-19,b-10+wag*1.3,4,fur);
 // short fluffy legs
 for(const j of [-8,-1,6,12]){rect(a+j-3,b+5,6,9,shade);dot(a+j,b+14,3.5,fur)}
 // curly round body
 for(const [dx,dy,r] of [[-9,-1,7],[-3,-4,7],[4,-3,7],[-6,4,6],[2,4,6.5],[9,2,6]])curl(a+dx,b+dy,r,fur);
 // red collar with gold bell (unchanged design)
 rect(a+1,b-3,16,4,berry);dot(a+9,b+3,3.5,gold);rect(a+8,b+3,2,1,dark);
 // floppy fluffy ears
 for(const j of [-1,1]){curl(a+9+j*11,b-8,5,shade);curl(a+9+j*12,b-3,4.5,shade)}
 // round teddy head with a curly top knot
 dot(a+9,b-11,11,fur);
 for(let i=0;i<6;i++)curl(a+1+i*3.4,b-20-Math.sin(i*1.1)*2,3.6,i%2?fur:light);
 // fluffy muzzle, button nose, happy mouth
 dot(a+9,b-5,6.5,muzzle);dot(a+5,b-6,3,muzzle);dot(a+13,b-6,3,muzzle);
 rect(a+7,b-9,5,3,"#2b1a1c");rect(a+8,b-9,2,1,"#6b5056");
 rect(a+9,b-6,1,2,"#2b1a1c");rect(a+7,b-4,5,1,"#2b1a1c");
 if(now()<joy||now()<feed)rect(a+8,b-3,3,3,"#f47989");
 // big shiny teddy eyes and a little blush
 for(const j of [-1,1]){dot(a+9+j*5.5,b-13,2.6,"#21151a");dot(a+10+j*5.5,b-14,1,"white");dot(a+9+j*8.5,b-8,1.8,"#f6a39a")}
 if(fetchUntil>now())txt("✦",a+12,b+3,18,gold,"center");
 if(now()<joy){spark(a,b-20)}
 if(now()<feed){
 if(treat==="Doggy donut"){dot(a+10,b+3,8,"#ffa1bc");dot(a+10,b+3,3,dark)}
 else dot(a+10,b+3,5,"#965728");
 txt("♥ ♥ ♥",a,b-32-(now()%700)/40,17,berry,"center")
 }
 if(trapSeen()){rect(a+12,b+6,11,5,fur);label("Woof!",a,b-39)}
}
function pivotFree(px,py){const f={x:px-8,y:py+4,w:16,h:10};return !solids().some(s=>hit(f,s))}
function updatePivot(){
 // Pivot follows, walking around trees, hay and furniture instead of through them
 const tx=player.x-30,ty=player.y+12,nx=pivot.x+(tx-pivot.x)*.06,ny=pivot.y+(ty-pivot.y)*.06;
 if(pivotFree(nx,pivot.y))pivot.x=nx;if(pivotFree(pivot.x,ny))pivot.y=ny;
 if(Math.hypot(pivot.x-tx,pivot.y-ty)>110){pivot.x=player.x;pivot.y=player.y+4} // hop back to the detective if stuck
}
// ---------- reindeer collar whispers ----------
function stallAt(){if(state.scene!=="Stable"||player.y>215)return -1;for(let i=0;i<8;i++){const cx=30+i*92+44;if(Math.abs(player.x-cx)<40)return i}return -1}
function collarWhisper(i){
 // The collars point toward clues the detective still needs (no new story facts).
 const missing=clues.filter(q=>!state.clues.includes(q.id)),where={Stable:"right here in the Stable. Let Pivot scan for traps!",Bedchamber:"in the Bedchamber.",Library:"in the Library.",Lockers:"near the Lockers."};
 let line;
 if(!state.started)line="Psst... talk to Cupcake Jingles first.";
 else if(missing.length){const q=missing[i%missing.length];line=`Psst... a clue is hiding ${where[q.scene]}`}
 else if(state.clues.length!==4||innocentsCleared()<required)line="Psst... use your highlighter on the suspect chart.";
 else line="Psst... take your evidence to Santa!";
 dialogue([[`${reindeer[i]}'s collar`,"*jingle jingle* "+line]]);
}
function drawCollarGlow(){const i=stallAt();if(i<0)return;const cx=30+i*92+44-8+19*1.3,cy=150-30*1.3;x.globalAlpha=.5+Math.sin(now()/120)*.3;x.strokeStyle="#ffe867";x.lineWidth=2;for(let r=8;r<=16;r+=8){x.beginPath();x.arc(cx,cy,r,-.8,.8);x.stroke()}x.globalAlpha=1}
function trapSeen(){return state.scene==="Stable"&&dist(trap.x+trap.w/2,trap.y+trap.h/2)<150}
function drawTrap(){
 if(state.scene!=="Stable")return;
 if(trapSeen()){
  x.save();x.setLineDash([7,5]);x.strokeStyle="#ff3155";x.lineWidth=3;x.strokeRect(trap.x,trap.y,trap.w,trap.h);x.restore();
  rect(trap.x,trap.y+6,trap.w,2,"#fff3a0");rect(trap.x-4,trap.y,6,14,"#6e402b");rect(trap.x+trap.w-2,trap.y,6,14,"#6e402b");
  txt("PIVOT SCAN: TRIP WIRE!",trap.x+trap.w/2,trap.y-8,10,"#ffef68","center");
 } else {x.globalAlpha=.08;rect(trap.x,trap.y+6,trap.w,2,"#fff");x.globalAlpha=1}
}
function drawClues(){clues.forEach(q=>{if(q.scene===state.scene&&!state.clues.includes(q.id)){let s=3+Math.sin(now()/130)*2;txt("✦",q.x,q.y,s+13,"#ffe75d","center")}})}

// ---------- interiors ----------
function drawRoomShell(room){
 rect(0,0,W,H,"#000");
 rect(0,150,W,H-150,"#a96940");
 for(let r=0;r<6;r++)for(let j=0;j<10;j++){
  let a=96*j,b=160+72*r;
  rect(a,b,95,71,(r+j)%2?"#bd804f":"#b97a48");
  rect(a+9,b+9,3,3,"#a96840");rect(a+16,b+15,3,2,"#ac7041")
 }
 rect(0,0,W,160,room.wall);
 for(let i=0;i<W;i+=22) rect(i,152,12,8,i%44?"#fff":room.trim);
 // doormat exit
 rect(EXIT.x,EXIT.y,EXIT.w,EXIT.h,"#d83b46");rect(EXIT.x+6,EXIT.y+4,EXIT.w-12,EXIT.h-8,"#2fa65d");txt("EXIT ▼",EXIT.x+EXIT.w/2,EXIT.y+14,10,"#fff","center");
}
function drawReindeer(cx,by,small){
 const k=small?.8:1.3;
 rect(cx-18*k,by-22*k,36*k,16*k,"#8b5a34");rect(cx+12*k,by-34*k,12*k,14*k,"#8b5a34");rect(cx+20*k,by-30*k,6*k,5*k,"#5a3920");
 for(const lx of[-15,-5,6,14])rect(cx+lx*k,by-8*k,4*k,10*k,"#5a3920");
 x.strokeStyle="#e8d2a0";x.lineWidth=2;x.beginPath();x.moveTo(cx+15*k,by-34*k);x.lineTo(cx+10*k,by-46*k);x.lineTo(cx+4*k,by-50*k);x.moveTo(cx+21*k,by-34*k);x.lineTo(cx+26*k,by-48*k);x.lineTo(cx+32*k,by-50*k);x.stroke();
 // gumdrop-and-bell collar
 if(!small){[["#ef4f5f",0],["#5ecf76",5],["#f6db54",10]].forEach(([col,o])=>rect(cx+12+o,by-30,5,5,col));rect(cx+19,by-25,6,6,"#ffd700")}
}
function drawStableRoom(){
 // 8 reindeer chambers + 2 baby chambers along the back wall
 for(let i=0;i<10;i++){
  const baby=i>=8,sx=baby?766+(i-8)*92:30+i*92,sw=baby?88:88;
  rect(sx,30,sw,132,"#5b3620");rect(sx+4,34,sw-8,124,"#6e4428");rect(sx,30,sw,6,"#3e2414");
  for(let h=0;h<6;h++)rect(sx+8+h*13,146,10,12,"#e8c15a");
  if(baby){txt("BABY",sx+sw/2,52,10,"#ffe867","center");txt("CHAMBER",sx+sw/2,64,9,"#ffe867","center");drawReindeer(sx+sw/2-8,150,true)}
  else{const n=reindeer[i].split(" ");txt(n[0],sx+sw/2,48,9,"#ffe867","center");txt(n.slice(1).join(" "),sx+sw/2,59,8,"#ffe867","center");drawReindeer(sx+sw/2-8,150,false)}
  rect(sx,30,4,132,"#3e2414");rect(sx+sw-4,30,4,132,"#3e2414");
 }
 // hay bales and a feed trough
 interiors.Stable.solids.slice(0,2).forEach(b=>{rect(b.x,b.y,b.w,b.h,"#e3b54a");for(let i=6;i<b.w;i+=12)rect(b.x+i,b.y+4,2,b.h-8,"#c8952e");rect(b.x,b.y+b.h/2-2,b.w,4,"#9a6a2a")});
 const t=interiors.Stable.solids[2];rect(t.x,t.y,t.w,t.h,"#6e4428");rect(t.x+4,t.y+4,t.w-8,10,"#e8c15a");
}
function drawLibraryRoom(){
 // shelves full of Christmas and magic books
 for(let s=0;s<6;s++){const sx=30+s*152;rect(sx,22,140,134,"#4a2a1c");
  for(let r=0;r<3;r++){rect(sx+4,30+r*42,132,4,"#7a4a2c");for(let b=0;b<11;b++){const col=["#d83b46","#2fa65d","#f6db54","#6a7fdb","#fff","#b35ad6"][(b+r+s)%6];rect(sx+8+b*11.5,34+r*42+((b+s)%3),9,34-((b+s)%3),col)}}}
 // reading tables
 interiors.Library.solids.forEach(b=>{rect(b.x,b.y,b.w,b.h,"#7a4a2c");rect(b.x+4,b.y+4,b.w-8,6,"#9b6440");rect(b.x+10,b.y+b.h,8,10,"#4a2a1c");rect(b.x+b.w-18,b.y+b.h,8,10,"#4a2a1c")});
 // elves with books floating from the shelves into their hands
 const readers=[[170,250,"#2fa65d","#e53e51"],[480,230,"#d83b46","#2fa65d"],[800,250,"#2b5ba8","#f6db54"]];
 readers.forEach(([ex,ey,col,hat],i)=>{
  drawElf(ex,ey,col,hat);
  const p=((now()/2600)+i*.33)%1,sx=ex+(i-1)*40,sy=90,hx=ex+12,hy=ey-6;
  const bx=sx+(hx-sx)*p,by=sy+(hy-sy)*p-Math.sin(p*Math.PI)*40;
  x.globalAlpha=.25;rect(bx-6,by-4,16,14,"#ffe867");x.globalAlpha=1;
  rect(bx-4,by-2,12,10,["#6a7fdb","#d83b46","#b35ad6"][i]);rect(bx+1,by-2,2,10,"#fff");
 });
}
function drawBedRoom(){
 rect(80,30,800,90,"#2a2147");for(let i=0;i<9;i++){txt("✶",110+i*92,60+(i%2)*28,14,"#ffe867")}
 // rows of elf beds
 interiors.Bedchamber.solids.slice(0,10).forEach((b,i)=>{rect(b.x,b.y,b.w,b.h,"#6e4428");rect(b.x+4,b.y+4,b.w-8,b.h-8,i%2?"#d83b46":"#2fa65d");rect(b.x+4,b.y+4,18,b.h-8,"#fff");rect(b.x+24,b.y+4,3,b.h-8,"#f6db54")});
 // Santa's and Mrs. Claus's big beds
 interiors.Bedchamber.solids.slice(10).forEach((b,i)=>{rect(b.x,b.y-24,b.w,28,"#5b3620");rect(b.x,b.y,b.w,b.h,"#6e4428");rect(b.x+6,b.y+6,b.w-12,b.h-12,"#c82f3d");rect(b.x+6,b.y+6,b.w-12,20,"#fff");for(let j=0;j<b.w-12;j+=16)rect(b.x+6+j,b.y+b.h-14,8,8,"#2fa65d");txt(i?"MRS. CLAUS":"SANTA",b.x+b.w/2,b.y-8,10,"#ffe867","center")});
}
function drawLockerRoom(){
 // red, green and white lockers; some open with spare elf clothing
 const cols=["#d83b46","#2fa65d","#f2f2f2"],open=[3,8,14];
 for(let i=0;i<20;i++){const lx=30+i*45;rect(lx,26,42,130,"#1c2a36");
  if(open.includes(i)){rect(lx+3,29,36,124,"#0f1820");rect(lx+8,40,26,3,"#999");
   // spare clothes hanging inside
   if(i===3){rect(lx+12,46,18,22,"#2fa65d");rect(lx+10,46,22,5,"#2fa65d")}
   if(i===8){x.fillStyle="#d83b46";x.beginPath();x.moveTo(lx+11,64);x.lineTo(lx+21,44);x.lineTo(lx+31,64);x.fill();rect(lx+10,64,22,4,"#fff")}
   if(i===14){rect(lx+12,46,18,22,"#d83b46");rect(lx+12,60,18,3,"#f6db54")}
   rect(lx+12,130,8,10,"#4b2b32");rect(lx+22,130,8,10,"#4b2b32");
  }else{const col=cols[i%3];rect(lx+3,29,36,124,col);for(let v=0;v<3;v++)rect(lx+10,40+v*6,22,2,"#0006");rect(lx+30,90,4,10,"#333")}}
 interiors.Lockers.solids.forEach(b=>{rect(b.x,b.y,b.w,b.h,"#9b6440");rect(b.x,b.y,b.w,5,"#c88a5a");rect(b.x+10,b.y+b.h,8,12,"#5b3620");rect(b.x+b.w-18,b.y+b.h,8,12,"#5b3620")});
}

// ---------- elf break area ----------
function drawBreakArea(){
 // sign
 rect(950,168,6,40,"#6e402b");rect(912,150,84,26,"#9b5930");rect(915,153,78,20,"#c88a5a");txt("ELF BREAK",954,168,10,"#fff6b7","center");
 // picnic blanket (red and white checks)
 for(let r=0;r<5;r++)for(let q=0;q<8;q++)rect(blanket.x+q*21.25,blanket.y+r*22,21.25,22,(r+q)%2?"#f4f4f4":"#d83b46");
 x.strokeStyle="#9a2633";x.lineWidth=2;x.strokeRect(blanket.x,blanket.y,blanket.w,blanket.h);
 // two elves on their break, sitting on the blanket
 [[1090,338,"#2fa65d","#e53e51"],[1150,322,"#d83b46","#2fa65d"]].forEach(([ex,ey,col,hat])=>{rect(ex-8,ey-8,16,14,col);rect(ex-6,ey-18,12,12,"#f2b78c");x.fillStyle=hat;x.beginPath();x.moveTo(ex-9,ey-16);x.lineTo(ex,ey-30);x.lineTo(ex+9,ey-16);x.fill();rect(ex-10,ey+6,20,5,"#4b2b32")});
 // baskets filled with food
 baskets.forEach((b,i)=>{
  rect(b.x+4,b.y-14,b.w-8,3,"#8a5a2a");rect(b.x+4,b.y-14,3,14,"#8a5a2a");rect(b.x+b.w-7,b.y-14,3,14,"#8a5a2a"); // handle
  // food peeking out: apples, bread, oranges, candy canes
  rect(b.x+3,b.y-6,9,9,"#e0283c");rect(b.x+7,b.y-8,2,3,"#4b2b32");
  rect(b.x+12,b.y-7,13,8,"#d9a35a");rect(b.x+14,b.y-6,9,2,"#f0c987");
  rect(b.x+24,b.y-5,8,8,"#f59a23");
  if(i===1){rect(b.x+16,b.y-16,3,12,"#fff");rect(b.x+16,b.y-12,3,2,"#d83b46");rect(b.x+16,b.y-8,3,2,"#d83b46");rect(b.x+16,b.y-16,7,3,"#fff")}
  rect(b.x,b.y,b.w,b.h,"#b07a3e");for(let v=0;v<b.w;v+=6)rect(b.x+v,b.y,3,b.h,"#9a6530");for(let hz=4;hz<b.h;hz+=8)rect(b.x,b.y+hz,b.w,2,"#c99052");
 });
 // basketball court: snowy ground, markings made from BLUE DYED SNOW
 const c0=court,blue="#3f8fe0",mx=c0.x+c0.w/2,my=c0.y+c0.h/2;
 rect(c0.x-6,c0.y-6,c0.w+12,c0.h+12,"#f7fcff");
 for(let i=0;i<60;i++)rect(c0.x+(i*53)%c0.w,c0.y+(i*97)%c0.h,2,2,"#e3f1fb");
 const line=(a,b,w,h)=>{rect(a,b,w,h,blue);for(let i=0;i<Math.max(w,h);i+=7)rect(a+(w>h?i:0),b+(w>h?0:i),2,2,"#7fb9f2")};
 line(c0.x,c0.y,c0.w,4);line(c0.x,c0.y+c0.h-4,c0.w,4);line(c0.x,c0.y,4,c0.h);line(c0.x+c0.w-4,c0.y,4,c0.h);line(mx-2,c0.y,4,c0.h);
 x.strokeStyle=blue;x.lineWidth=4;x.beginPath();x.arc(mx,my,32,0,7);x.stroke();
 hoops.forEach(h=>{const fx=h.side>0?c0.x:c0.x+c0.w,dir=h.side;
  x.strokeRect(dir>0?fx:fx-56,my-38,56,76); // key
  x.beginPath();x.arc(fx+56*dir,my,30,dir>0?-Math.PI/2:Math.PI/2,dir>0?Math.PI/2:Math.PI*1.5);x.stroke(); // free-throw arc
  x.beginPath();x.arc(fx,my,105,dir>0?-Math.PI/2:Math.PI/2,dir>0?Math.PI/2:Math.PI*1.5);x.stroke(); // three-point arc
 });
 txt("NORTH POLE COURT",mx,c0.y-12,10,"#fff6b7","center");
}
function drawHoop(h){
 const my=court.y+court.h/2,px=h.x,rimX=h.x+26*h.side,rimY=my-58;
 // pretzel-stick pole (brown with salt) and arm
 rect(px-5,rimY-14,10,my+20-(rimY-14),"#a4622a");rect(px-5,rimY-14,3,my+20-(rimY-14),"#c98a46");
 for(let i=0;i<10;i++)rect(px-3+(i%3)*3,rimY-8+i*9,2,2,"#ffffff");
 rect(Math.min(px,rimX),rimY-14,Math.abs(rimX-px),6,"#a4622a");for(let i=0;i<4;i++)rect(Math.min(px,rimX)+4+i*6,rimY-13,2,2,"#fff");
 // licorice net (black and red strands)
 for(let i=0;i<5;i++){const nx=rimX-10+i*5;x.strokeStyle=i%2?"#2a1a1f":"#b0202e";x.lineWidth=2;x.beginPath();x.moveTo(nx,rimY+2);x.lineTo(rimX-5+i*2.5,rimY+24);x.stroke()}
 x.strokeStyle="#2a1a1f";x.lineWidth=2;x.beginPath();x.moveTo(rimX-8,rimY+12);x.lineTo(rimX+8,rimY+12);x.stroke();
 // circular gummy candy rim (shiny red ring)
 x.strokeStyle="#ff4766";x.lineWidth=5;x.beginPath();x.ellipse(rimX,rimY,13,5,0,0,7);x.stroke();
 x.strokeStyle="#ffb3c1";x.lineWidth=1.5;x.beginPath();x.ellipse(rimX-2,rimY-1,10,3,0,Math.PI,Math.PI*1.6);x.stroke();
}
function drawBall(){
 // basketball = two gumdrops stuck together
 const bx=ball.x,by=ball.y;
 x.globalAlpha=.2;rect(bx-11,by+6,22,4,"#1a2a55");x.globalAlpha=1;
 [[-6,"#ef4f5f","#ff9aa8"],[6,"#5ecf76","#b8f5c6"]].forEach(([o,col,hi])=>{x.fillStyle=col;x.beginPath();x.moveTo(bx+o-7,by+6);x.quadraticCurveTo(bx+o-7,by-9,bx+o,by-9);x.quadraticCurveTo(bx+o+7,by-9,bx+o+7,by+6);x.fill();rect(bx+o-3,by-5,2,3,hi);for(let i=0;i<3;i++)rect(bx+o-4+i*3,by+1-(i%2)*3,1,1,"#fff")});
}
let lastSwish=0;
function updateBall(){
 // push the gumdrop ball by walking into it; it rolls on the snowy court
 const d=Math.hypot(ball.x-player.x,ball.y-(player.y+12));
 if(d<20){const a=Math.atan2(ball.y-(player.y+12),ball.x-player.x);ball.vx=Math.cos(a)*4;ball.vy=Math.sin(a)*4}
 ball.x+=ball.vx;ball.y+=ball.vy;ball.vx*=.96;ball.vy*=.96;
 if(ball.x<court.x+8||ball.x>court.x+court.w-8){ball.vx*=-1;ball.x=Math.max(court.x+8,Math.min(court.x+court.w-8,ball.x))}
 if(ball.y<court.y+10||ball.y>court.y+court.h-8){ball.vy*=-1;ball.y=Math.max(court.y+10,Math.min(court.y+court.h-8,ball.y))}
 const my=court.y+court.h/2;
 hoops.forEach(h=>{if(Math.abs(ball.x-(h.x+26*h.side))<16&&Math.abs(ball.y-my)<18&&now()-lastSwish>1500){lastSwish=now();toast("SWISH! Through the licorice net!");ball.x=court.x+court.w/2;ball.y=my+20;ball.vx=ball.vy=0}});
}
function drawWorkshopRoom(){
 // shelves of wrapped presents and toys along the back wall
 for(let s=0;s<4;s++){const sx=40+s*225;rect(sx,26,205,128,"#5b3620");
  for(let r=0;r<3;r++){rect(sx+4,64+r*40,197,4,"#3e2414");
   for(let g=0;g<6;g++){const col=["#d83b46","#2fa65d","#f6db54","#6a7fdb","#f2f2f2","#b35ad6"][(g+r+s)%6],gx=sx+10+g*32,gh=18+((g+s)%3)*6,gy=64+r*40-gh;
    rect(gx,gy,24,gh,col);rect(gx+10,gy,4,gh,"#fff");rect(gx,gy+gh/2-2,24,4,"#fff");if((g+r)%2)rect(gx+8,gy-4,8,4,"#fff")}}}
 // workbenches with toys in progress
 const sol=interiors["Santa's Workshop"].solids;
 sol.forEach((b,i)=>{rect(b.x,b.y,b.w,b.h,"#8a5a34");rect(b.x,b.y,b.w,8,"#b07a4e");rect(b.x+8,b.y+b.h,10,12,"#5b3620");rect(b.x+b.w-18,b.y+b.h,10,12,"#5b3620");
  if(i===0){rect(b.x+20,b.y-14,14,14,"#d83b46");rect(b.x+36,b.y-14,14,14,"#6a7fdb");rect(b.x+28,b.y-28,14,14,"#f6db54");txt("A",b.x+27,b.y-3,10,"#fff","center")}
  if(i===1){rect(b.x+30,b.y-16,40,12,"#2fa65d");rect(b.x+60,b.y-26,10,10,"#2fa65d");rect(b.x+34,b.y-6,8,6,"#222");rect(b.x+56,b.y-6,8,6,"#222");rect(b.x+110,b.y-12,16,10,"#d83b46");rect(b.x+130,b.y-12,16,10,"#f6db54")}
  if(i===2){for(let r=0;r<4;r++)rect(b.x+18+r*26,b.y-14,18,14,["#d83b46","#2fa65d","#f6db54","#6a7fdb"][r]);rect(b.x+130,b.y-10,40,6,"#f2f2f2");rect(b.x+150,b.y-16,6,16,"#d83b46")}
 });
 // a few workshop elves busy making toys
 drawElf(220,240,"#2fa65d","#e53e51");drawElf(740,240,"#d83b46","#2fa65d");
 txt("Explore, then use the EXIT mat to go back outside.",480,216,10,"#fff6b7","center");
}

function paintWorld(){
 if(state.scene==="village"){
  drawSky();drawGround();parkDraw();
 if(items.includes("Aurora sky")&&!lost.includes("Aurora sky"))for(let j=0;j<100;j++){
 x.globalAlpha=.34;rect(cam.x+10*j,30+18*Math.sin(j/9+now()/1200),10,35,rainbow[Math.floor(j/20)]);x.globalAlpha=1}
 if(items.includes("Shooting stars")&&!lost.includes("Shooting stars"))for(let j=0;j<4;j++)txt("✦",cam.x+(now()/6+j*263)%960,12+(now()/40+j*18)%90,19,gold,"center");
 tracks.forEach(({a,b,t},i)=>{if(now()-t<3500)rect(a+(i%2?4:-6),b+17,5,7,"#a3c6df")});drawBreakArea();drawDistrict();label("Kitchen →",813,492);label("Kitchen →",1430,490);label("Snow park →",4850,488);buildings.forEach(drawBuilding);festiveStreet();
  for(let i=0;i<7;i++){txt("∞",300+i*55,485,22,"#9a572e")}
  // draw trees, hoops, people, Pivot and the ball in depth order so walking behind a tree looks right
  const layers=[...trees.map(t=>({y:t.y+70*t.s,d:()=>drawTree(t)})),...hoops.map(h=>({y:court.y+court.h/2+20,d:()=>drawHoop(h)})),
   {y:ball.y,d:drawBall},{y:npc.y+17,d:()=>{drawElf(npc.x,npc.y);label("Cupcake",npc.x,npc.y-46)}},{y:santa.y+16,d:drawSanta},
   {y:player.y+20,d:drawPlayer},{y:pivot.y+14,d:drawPivot}];
  layers.sort((a,b)=>a.y-b.y).forEach(i=>i.d());
  drawClues();
  snow.forEach(f=>{const sx=f.x+Math.sin(now()/1400+f.ph)*6;x.globalAlpha=f.a;rect(sx,f.y,f.s,f.s,"#fff");x.globalAlpha=1;f.y+=f.v;if(f.y>H){f.y=-4;f.x=Math.random()*VW}});
 } else {const room=interiors[state.scene];drawRoomShell(room);room.draw();txt(state.scene.toUpperCase(),W/2,186,14,"#fff6b7","center");
  drawClues();drawTrap();drawCollarGlow();drawPlayer();drawPivot()}
}

// ---------- update / input ----------
function draw(){
 paintWorld();chatter();
 if(state.final)for(let i=0;i<70;i++)rect(cam.x+i*73%W,cam.y+(now()/6+i*109)%H,5,9,[berry,gold,"#8cffb6"][i%3])
}
function nearClue(){return clues.find(q=>q.scene===state.scene&&!state.clues.includes(q.id)&&dist(q.x,q.y)<48)}
function setPrompt(t){let p=$("#prompt");p.textContent=t;p.style.display=t?"block":"none"}
let lastBark=0;
function move(dx,dy){
 if(jump||descent)return;
 if(riding)return;
 player.speed=state.scene==="Ice Rink"?(items.includes("Ice skates")&&!lost.includes("Ice skates")?5:3.6):state.scene==="village"&&items.includes("Sleigh")&&!lost.includes("Sleigh")?3.7:2.4;
 moving=now()+95;
 if(state.scene==="village"&&(!tracks.length||dist(tracks.at(-1).a,tracks.at(-1).b)>18)){
 tracks.push({a:player.x,b:player.y,t:now()});if(tracks.length>18)tracks.shift()
 }
 const b=bounds(),l=Math.hypot(dx,dy),sx=dx/l*player.speed,sy=dy/l*player.speed;
 const stuck=blocked(player.x,player.y); // never trap the detective inside an obstacle
 let nx=Math.max(b.x1,Math.min(b.x2,player.x+sx));if(stuck||!blocked(nx,player.y))player.x=nx;else bumped();
 let ny=Math.max(b.y1,Math.min(b.y2,player.y+sy));if(stuck||!blocked(player.x,ny))player.y=ny;else bumped();
 if(state.scene==="village"&&dy<0){
  const f=feet(player.x,player.y);
  const b2=buildings.find(b=>b.enter&&player.x>b.doorX+2&&player.x<b.doorX+32&&Math.abs(f.y-(b.y+b.h))<6);
  if(b2)enterBuilding(b2);
 } else if(state.scene!=="village"&&dy>0&&hit(feet(player.x,player.y),EXIT)&&player.y>H-20)exitBuilding();
}
function bumped(){
 if(state.scene==="Stable"&&hit(feet(player.x,player.y+4),{x:trap.x-6,y:trap.y-8,w:trap.w+12,h:trap.h+16})&&now()-lastBark>2500){lastBark=now();toast("WOOF! 🔔 Pivot blocks the trip wire. Go around it!")}
}
// ---------- phones: zoomed camera + tap to walk ----------
const cam={x:0,y:0};
function zoom(){if(outdoor()&&player.x>=4970)return 1;if(names.indexOf(state.scene)>=8)return 1;return c.clientWidth&&c.clientWidth<700?1.6:1}
let walkTarget=null;
// Grid pathfinding (BFS) so tap-to-walk goes around buildings, beds and tables.
function findPath(tx,ty){
 const G=12,cols=Math.ceil(worldW()/G),rows=Math.ceil(H/G),bd=bounds();
 const ok=(i,j)=>{const px=i*G+G/2,py=j*G+G/2;return i>=0&&j>=0&&i<cols&&j<rows&&px>=bd.x1&&px<=bd.x2&&py>=bd.y1&&py<=bd.y2&&!blocked(px,py)};
 const si=Math.floor(player.x/G),sj=Math.floor(player.y/G),key=(i,j)=>j*cols+i;
 const prev=new Map([[key(si,sj),-1]]),q=[[si,sj]];let best=[si,sj],bestD=Math.hypot(player.x-tx,player.y-ty);
 for(let h=0;h<q.length;h++){const[i,j]=q[h],d=Math.hypot(i*G+G/2-tx,j*G+G/2-ty);if(d<bestD){bestD=d;best=[i,j]}if(d<G)break;
  for(const[di,dj]of[[1,0],[-1,0],[0,1],[0,-1],[1,1],[1,-1],[-1,1],[-1,-1]]){const ni=i+di,nj=j+dj,k=key(ni,nj);
   if(prev.has(k)||!ok(ni,nj)||(di&&dj&&(!ok(i+di,j)||!ok(i,j+dj))))continue;prev.set(k,key(i,j));q.push([ni,nj])}}
 const path=[];let k=key(best[0],best[1]);while(k!==-1&&k!==key(si,sj)){path.unshift({x:(k%cols)*G+G/2,y:Math.floor(k/cols)*G+G/2});k=prev.get(k)}
 if(path.length&&bestD<G*2)path.push({x:tx,y:ty});
 return path;
}
function walkStep(){
 const t=walkTarget,w=t.path[0];if(!w){arrive();return}
 const ddx=w.x-player.x,ddy=w.y-player.y;
 if(Math.hypot(ddx,ddy)<3){t.path.shift();t.stuck=0;return}
 const bx=player.x,by=player.y,scene=state.scene;
 move(Math.abs(ddx)>1?ddx:0,Math.abs(ddy)>1?ddy:0);
 if(state.scene!==scene){walkTarget=null;return}
 if(Math.hypot(player.x-bx,player.y-by)<.3){if(++t.stuck>12){if(t.path.length>1){t.path.shift();t.stuck=0}else arrive()}}else t.stuck=0;
}
function arrive(){const t=walkTarget;walkTarget=null;if(t&&t.act)action()}
function tapWorld(e){
 const r=c.getBoundingClientRect(),z=zoom();
 return{x:(e.clientX-r.left)*W/r.width/z+cam.x,y:(e.clientY-r.top)*H/r.height/z+cam.y};
}
c.addEventListener("pointerdown",e=>{
 e.preventDefault();if(state.dialogue||anyModal())return;
 const p=tapWorld(e);
 if(parkTap(p)||gridTap(p))return;
 if(atShop()&&p.y<225){visit();return}
 if(riding)return;
 if(state.scene==="village"&&p.x>1890&&p.x<2510){if(p.y<255){ride();return}if(p.y>380){drive();return}}
 if(state.scene===kitchen){
 const target=stations.find(([a,b])=>Math.abs(p.x-a)<94&&p.y<b+24&&p.y>b-205);
 if(target){let [a,b]=target;walkTarget={path:findPath(a,b),stuck:0,act:true,x:a,y:b};return}
 }let tx=p.x,ty=p.y-14,act=false,extra=[];
 // tapping a clue, Cupcake or Santa walks there and acts on arrival
 const spots=clues.filter(q=>q.scene===state.scene&&!state.clues.includes(q.id)).map(q=>({x:q.x,y:q.y+10}));
 if(state.scene==="village")spots.push({x:npc.x,y:npc.y+34},{x:santa.x,y:santa.y+34});
 const sp=spots.find(s=>Math.hypot(s.x-p.x,s.y-14-p.y)<45);
 if(sp){tx=sp.x;ty=sp.y;act=true}
 // tapping a building walks to its door and in; tapping near the exit mat walks out
 if(state.scene==="village"){const b=buildings.find(b=>b.enter&&p.x>b.x&&p.x<b.x+b.w&&p.y>b.y&&p.y<b.y+b.h+10);if(b){tx=b.doorX+17;ty=b.y+b.h+16;extra=[{x:tx,y:b.y+b.h-20}]}}
 else if(p.y>H-60&&Math.abs(p.x-480)<90){tx=480;ty=H-34;extra=[{x:480,y:H}]}
 walkTarget={path:findPath(tx,ty).concat(extra),stuck:0,act,x:tx,y:ty};
});
// ---------- helping children find their way ----------
// Points toward the next mystery step (Cupcake, a clue building, the chart, or Santa) when it is off screen.
function goal(){
 if(state.final)return null;
 if(!state.started)return{x:npc.x,label:"Cupcake"};
 const q=clues.find(c=>!state.clues.includes(c.id));
 if(q){const b=buildings.find(b=>b.name===q.scene);return{x:b.doorX+17,label:"Clue: "+b.name}}
 return{x:santa.x,label:innocentsCleared()<14?"Chart, then Santa":"Santa"};
}
function drawGuide(z){
 if(state.scene!=="village"||state.dialogue||anyModal()||question)return;
 const g=goal();if(!g)return;const sx=(g.x-cam.x)*z;
 if(sx>-10&&sx<W+10)return;
 const left=sx<0,bob=Math.sin(now()/220)*4,ax=left?18+bob:W-18-bob,ay=H*.5;
 x.font='bold 15px "Courier New"';const mt=x.measureText(g.label),tw=((mt&&mt.width)||g.label.length*9)+16,bx=left?ax+16:ax-16-tw;
 x.fillStyle="#132443ee";x.fillRect(bx,ay-14,tw,26);x.strokeStyle="#ffe46a";x.lineWidth=2;x.strokeRect(bx,ay-14,tw,26);
 x.fillStyle="#ffe46a";x.textAlign="left";x.fillText(g.label,bx+8,ay+5);
 x.beginPath();if(left){x.moveTo(ax-10,ay);x.lineTo(ax+8,ay-13);x.lineTo(ax+8,ay+13)}else{x.moveTo(ax+10,ay);x.lineTo(ax-8,ay-13);x.lineTo(ax-8,ay+13)}x.fill();
}
// Village strip under the game: shows where you are and taps travel between areas.
const areas=[["🏠","Village",0,1000,()=>travel(SPAWN.x,SPAWN.y)],["🍪","Kitchen",1000,1890,()=>door(buildings[0])],["🍩","River",1890,2510,()=>travel(2170,270)],["🛍️","Mall",2510,4960,()=>directory()],["🎹","Snow park",4960,VW,()=>travel(5410,444)]];
function buildMiniMap(){
 const m=document.getElementById("miniMap"),box=m&&m.querySelector&&m.querySelector("#mmAreas");if(!box)return;
 areas.forEach(([icon,label,a,b,go])=>{const t=document.createElement("button");t.className="mmArea";t.style.flexGrow=label==="Mall"||label==="Snow park"?1.4:1;t.innerHTML=`<span>${icon}</span> ${label}`;
  t.onclick=()=>{if(question||state.final||state.dialogue||anyModal())return;go()};box.append(t)});
}
// keep tablet-landscape touch controls inside the game's lower corners
function placeControls(){const g=document.getElementById("gameWrap");if(!g||!document.documentElement||!g.getBoundingClientRect)return;const r=g.getBoundingClientRect();document.documentElement.style.setProperty("--gameBottom",Math.max(8,Math.round(innerHeight-r.bottom+14))+"px")}
addEventListener("resize",placeControls);addEventListener("orientationchange",()=>setTimeout(placeControls,300));
function miniMapTick(){
 const d=document.getElementById("mmDot");if(!d)return;
 const px=state.scene==="village"?player.x:(state.returnTo||SPAWN).x;d.style.left=(100*px/VW).toFixed(2)+"%";
 const btns=document.querySelectorAll(".mmArea");areas.forEach((a,i)=>btns[i]&&btns[i].classList.toggle("here",px>=a[2]&&px<a[3]));
}
function update(){
 tickRide();
 for(const id of ["#mapBtn","#bagBtn","#chartBtn","#shopBtn"])$(id).disabled=state.dialogue||anyModal()||state.final;
 if(!state.dialogue&&!anyModal()){
  let dx=(keys.ArrowRight||keys.d?1:0)-(keys.ArrowLeft||keys.a?1:0),dy=(keys.ArrowDown||keys.s?1:0)-(keys.ArrowUp||keys.w?1:0);
  if(dx||dy){walkTarget=null;move(dx,dy)}
  else if(walkTarget)walkStep();
 }
 updatePivot();parkTick();if(state.scene==="village")updateBall();
 let p="";
 if(state.scene==="village"){
  if(dist(npc.x,npc.y)<55&&!state.started)p="SPACE: Talk to Cupcake Jingles";
  else if(dist(santa.x,santa.y)<60&&state.clues.length===4)p="SPACE: Show Santa the evidence";
  else{const b=buildings.find(b=>b.enter&&Math.abs(player.x-(b.doorX+17))<30&&Math.abs(player.y-(b.y+b.h+12))<30);if(b)p=`▲ Walk up to enter the ${b.name}`}
 }
 if(!p){let q=nearClue();if(q)p=`SPACE: Inspect sparkling clue — ${q.at}`}
 if(!p&&stallAt()>=0)p=`SPACE: Listen to ${reindeer[stallAt()]}'s collar`;
 if(!p&&state.scene!=="village"&&player.y>H-70&&Math.abs(player.x-480)<80)p="▼ Walk onto the mat to go outside";
 if(state.scene===kitchen&&player.y<=470){
 let i=station();
 let step=({dough:"Cut shapes",cut:"Decorate",iced:"Open microwave",open:"Place on sparkles",ready:"Take treats",baking:"Baking…",flying:"Watch!"})[stage]||"Choose recipe";
 if(i>=0)p="ACT • "+(i===0&&!["open","iced","ready","baking","flying"].includes(stage)||i===1&&stage==="open"||i===2&&stage==="ready"?step:stations[i][2]);
 if(!p)p=step;
 }
 if(atShop()&&!p)p=names.indexOf(state.scene)>=8?"B • keyboard grid   |   ACT • tools":"ACT • "+state.scene;
 if(state.scene==="village"&&player.x>1890&&player.x<2510)p=player.y<325?"ACT • Donut river":"ACT • Gingerbread cars";
 if(atPiano())p="ACT • My song   |   Keys 1–8";
 if(atHill())p=descent?"Wheeee!":"ACT • Sled down Candy Mountain";
 if(atBounce())p=jump?"Boing!":"ACT • Bounce with Pivot";
 setPrompt(p);
 const z=zoom(),ww=worldW();cam.x=Math.max(0,Math.min(ww-W/z,player.x-W/z/2));cam.y=z>1?Math.max(0,Math.min(H-H/z,player.y-H/z/2)):0;
 if(atPiano())cam.x=4930;
 if(atHill())cam.x=5850;
 if(atBounce())cam.x=6680;
 x.setTransform(z,0,0,z,-cam.x*z,-cam.y*z);draw();
 if(walkTarget){x.globalAlpha=.6;x.strokeStyle="#ffe75d";x.lineWidth=2;x.beginPath();x.arc(walkTarget.x,walkTarget.y+14,8,0,7);x.stroke();x.globalAlpha=1}
 x.setTransform(1,0,0,1,0,0);drawGuide(z);miniMapTick();requestAnimationFrame(update)
}
function anyModal(){return quiz.open|| $("#choices").open|| !$("#bagPanel").classList.contains("hidden")||!$("#chartPanel").classList.contains("hidden")||!$("#evidencePanel").classList.contains("hidden")||!$("#endingPanel").classList.contains("hidden")}
const intro=[
 ["Cupcake Jingles","Detective! Someone stole our energy cookies. Without them, the elves are falling behind!"],
 ["Detective","Tell me everything you know."],
 ["Cupcake Jingles","I know the whole story... which probably sounds suspicious! Please find the real culprit."],
 ["Santa","Fifteen elves passed through the village. Four clues will tell us who took the cookies."],
 ["Detective","Pivot, nose to the snow! Let’s find those sparkles."]
];
function dialogue(lines,done){state.dialogue=true;let i=0;const show=()=>{let [a,b]=lines[i];$("#dialogue").classList.toggle("reply",a==="Detective"||a==="Pivot");$("#speaker").textContent=a;$("#speech").textContent=b;$("#portrait").textContent=a.endsWith("collar")?"🔔":a==="Santa"?"🎅":a==="Detective"?"☃️":a==="Pivot"?"🐶":"🧝";$("#dialogue").classList.remove("hidden")};$("#nextDialogue").onclick=()=>{i++;if(i>=lines.length){$("#dialogue").classList.add("hidden");state.dialogue=false;done&&done()}else show()};show()}
function startedMission(){$("#mission").textContent="Search inside the buildings for four sparkling clues. Pivot can detect traps."}
function action(){
 if(state.dialogue){$("#nextDialogue").click();return}
 if(anyModal())return;
 if(descent||jump)return;
 if(atPiano()){pianoMenu();return}
 if(atHill()){startSled();return}
 if(atBounce()){bounce();return}
 if(atShop()){visit();return}
 if(riding)return;
 if(state.scene==="village"&&player.x>1890&&player.x<2510){player.y<325?ride():drive();return}
 if(state.scene===kitchen&&station()>=0){cook(station());return}
 if(state.scene==="village"){
  if(dist(npc.x,npc.y)<55&&!state.started){dialogue(intro,()=>{state.started=true;startedMission();toast("Mystery started! Look for sparkles ✦ over the doors");save()});return}
  if(dist(santa.x,santa.y)<60&&state.clues.length===4){showEvidence();return}
 }
 let q=nearClue();if(q){if(!state.started){toast("Talk to Cupcake Jingles first.");return}collect(q);return}
 if(stallAt()>=0)collarWhisper(stallAt());
}
function collect(q){
 if(q.id==="hat"&&dist(trap.x+trap.w/2,trap.y+trap.h/2)<140){dialogue([["Pivot","WOOF! 🔔 My collar scan sees a hidden trip wire!"],["Detective","Good catch, Pivot. We'll carefully go around it and grab the clue."]],()=>finishCollect(q));return}
 finishCollect(q)
}
const innocentsCleared=()=>suspects.filter((_,i)=>i!==culprit&&state.cleared.has(i)&&validToClear(i)).length;
function missionAfterClue(){$("#mission").textContent=state.clues.length<4?"Open the chart and clear suspects who don't match. Then find the next clue.":innocentsCleared()<required?"All clues found! Use the highlighter to clear the 14 other elves, then see Santa.":"Chart complete! Take the evidence to Santa."}
function finishCollect(q){joy=now()+1200;fetchUntil=joy;chime();
 state.clues.push(q.id);toast(`CLUE FOUND: ${q.name}`);$("#clueCount").textContent=`${state.clues.length}/4`;
 missionAfterClue();renderBag();renderChart();save();
}
function toast(t){let e=$("#toast");e.textContent=t;e.classList.add("show");clearTimeout(toast.t);toast.t=setTimeout(()=>e.classList.remove("show"),2600)}
function renderBag(){
 $("#starCount").textContent="★ "+stars+" to spend • "+earned+" puzzles solved";
 let h=state.clues.length?state.clues.map(id=>{let q=clues.find(c=>c.id===id);return `<div class="clueCard"><strong>✦ ${q.name}</strong><br>${q.detail}</div>`}).join(""):"<p>Your bag is empty. Find sparkling clues!</p>";
 $("#bagContents").innerHTML=h
}
function renderChart(){
 let html='<div class="chartGrid">'+suspects.map((s,i)=>`<div class="suspect ${state.cleared.has(i)?"cleared":""}" data-i="${i}"><svg width="54" height="62" viewBox="0 0 40 48" shape-rendering="crispEdges"><path fill="${s.fabric==="Green"?pine:berry}" d="M10 28h20l5 13H5Z"/><path fill="${s.hair==="Yellow"?gold:"#8b5037"}" d="M7 15h26v${13+i%4}H7Z"/><rect x="11" y="16" width="18" height="13" fill="#ffc693"/><path fill="${s.hat==="Green"?pine:s.hat==="Blue"?"#4a95ed":berry}" d="M4 16L${8+i%5*6} 1 36 16Z"/><path stroke="white" stroke-width="3" d="M5 16h30"/><path stroke="#301e2b" stroke-width="3" d="M16 20v4m8-4v4M9 44h8m6 0h8"/><circle cx="31" cy="44" r="${s.bell==="Yes"?3:0}" fill="gold"/></svg><h3>${s.name}</h3><p>Dress: ${s.fabric}</p><p>Hair: ${s.hair}</p><p>Hat: ${s.hat}</p><p>Shoe bell: ${s.bell}</p>${state.cleared.has(i)?'<div class="stamp">NOT THE CULPRIT</div>':""}</div>`).join("")+"</div>";
 $("#chart").innerHTML=html;
 $("#caseNotes").textContent=innocentsCleared()+"/14 cleared • "+(clues.filter(q=>state.clues.includes(q.id)).map(q=>q.name).join(" • ")||"Look for sparkles inside buildings");
 $("#highlighterBtn").textContent=state.highlighter?"✓ Highlighting • tap again to undo":"🖍 USE HIGHLIGHTER";$("#chartPanel").classList.toggle("highlightMode",state.highlighter);
 document.querySelectorAll(".suspect").forEach(el=>el.onclick=()=>markSuspect(+el.dataset.i))
}
function validToClear(i){
 return state.clues.some(k=>suspects[i][k]!==suspects[culprit][k]);
}
function markSuspect(i){
 if(!state.highlighter){toast("Select the highlighter first.");return}
 if(state.cleared.has(i)){state.cleared.delete(i);renderChart();save();missionAfterClue();return}
 if(validToClear(i)){state.cleared.add(i);renderChart();save();missionAfterClue();
  toast(innocentsCleared()===required&&state.clues.length===4?"All 14 other elves cleared! Show Santa the evidence.":`${suspects[i].name}: NOT THE CULPRIT`)}
 else toast("That elf still matches every clue you've found!")
}
function showEvidence(){
 const n=innocentsCleared(),ready=n===required&&state.clues.length===4;
 $("#evidence").innerHTML=clues.map(q=>`<div class="evidenceRow">✦ <b>${q.name}</b> — ${q.detail}</div>`).join("")+
  (ready?'<div class="evidenceRow"><b>Only one elf matches all four clues...</b></div>'
        :`<div class="evidenceRow lockedNote"><b>Suspect chart: ${n}/14 other elves cleared.</b> Use the highlighter to mark all 14 NOT THE CULPRIT before you can stamp. <button id="goChartBtn" class="pixelBtn">🖍 OPEN CHART</button></div>`);
 const b=$("#accuseBtn");b.disabled=!ready;b.textContent=ready?"STAMP THE CULPRIT":`🔒 STAMP THE CULPRIT (${n}/14 cleared)`;
 const g=$("#goChartBtn");if(g)g.onclick=()=>{$("#evidencePanel").classList.add("hidden");renderChart();$("#chartPanel").classList.remove("hidden")};
 $("#evidencePanel").classList.remove("hidden")
}
function finish(){
 if(state.clues.length!==4||innocentsCleared()<required){toast("Clear the 14 other elves on your chart first!");return}
 $("#evidencePanel").classList.add("hidden");toast("BWOMP BWOMP! 🔴 CULPRIT!");state.final=true;chime();
 $("#confession").textContent=suspects[culprit].name+" admits taking the energy cookies and helps bake a fresh batch for everyone.";
 setTimeout(()=>{let p=$("#endingPanel");p.classList.remove("hidden");$("#verdict").textContent=suspects[culprit].name+" • CULPRIT"},800)
}

// ---------- save / load (localStorage) ----------
function save(){try{if(state.final)return;localStorage.setItem(SAVE_KEY,JSON.stringify({song,blocks,garden,culprit,deck,owned,items,wardrobe,lost,music,sound,stars,decor,earned,secret,started:state.started,clues:state.clues,cleared:[...state.cleared],scene:state.scene,returnTo:state.returnTo,px:player.x,py:player.y}))}catch(e){}}
function load(){
 try{const d=JSON.parse(localStorage.getItem(SAVE_KEY)||"null");if(!d)return;
 song=d.song||[];blocks=d.blocks||{};garden=d.garden||{};owned=d.owned||[];items=d.items||[];wardrobe=d.wardrobe||{};lost=d.lost||[];music=d.music??true;sound=d.sound??true;
 if(suspects[d.culprit]){assignCase(d.culprit);deck=d.deck||[]}
 else if(d.started){assignCase(4);deck=suspects.map((_,i)=>i).filter(i=>i!==4)}
  stars=d.stars||0;decor=d.decor||0;earned=d.earned||0;wallet();secret=!!d.secret;state.started=!!d.started;state.clues=(d.clues||[]).filter(id=>clues.some(q=>q.id===id));state.cleared=new Set(d.cleared||[]);
  state.scene=d.scene==="village"||interiors[d.scene]?d.scene:"village";state.returnTo=d.returnTo;
  if(typeof d.px==="number"){player.x=d.px;player.y=d.py;pivot.x=d.px-30;pivot.y=d.py+12}
  if(blocked(player.x,player.y)){if(state.scene==="village"){player.x=SPAWN.x;player.y=SPAWN.y}else{player.x=480;player.y=488}pivot.x=player.x-30;pivot.y=player.y+12}
  $("#clueCount").textContent=`${state.clues.length}/4`;
  if(state.started){state.clues.length?missionAfterClue():startedMission();toast("Welcome back, Detective! Your case is saved.")}
 }catch(e){}
}
function clearSave(){try{localStorage.removeItem(SAVE_KEY)}catch(e){}}

const keyName=k=>k.length===1?k.toLowerCase():k;
document.addEventListener("keydown",e=>{if(!state.dialogue&&!anyModal()&&atPiano()&&/^[1-8]$/.test(e.key)){
 if(!e.repeat){pauseWalk();playback=null;strike(+e.key-1,true)}return
 }if(plotKey(e)){e.preventDefault();return}if(quiz.open){
 if(/^\d$/.test(e.key)||["Enter","Backspace"].includes(e.key)){e.preventDefault();if(!e.repeat)solve(e.key)}
 return
 }if(e.key==="Escape"&&!$("#choices").open){document.querySelectorAll(".modal:not(#endingPanel)").forEach(m=>m.classList.add("hidden"));return}if($("#choices").open||anyModal()&&e.target.tagName==="BUTTON")return;const k=keyName(e.key);keys[k]=true;if([" ","e","Enter"].includes(k)){e.preventDefault();action()}if(k.startsWith("Arrow"))e.preventDefault()});
document.addEventListener("keyup",e=>keys[keyName(e.key)]=false);
window.addEventListener("blur",()=>{for(const k in keys)keys[k]=false});
$("#bagBtn").onclick=()=>{renderBag();$("#bagPanel").classList.remove("hidden")};
$("#chartBtn").onclick=()=>{renderChart();$("#chartPanel").classList.remove("hidden")};
document.querySelectorAll(".close").forEach(b=>b.onclick=()=>b.parentElement.classList.add("hidden"));
$("#highlighterBtn").onclick=()=>{state.highlighter=true;renderChart();toast("Highlighter ready! Tap an elf contradicted by a clue.")};
$("#accuseBtn").onclick=finish;$("#restartBtn").onclick=replay;$("#actionBtn").addEventListener("pointerdown",e=>{e.preventDefault();const b=e.currentTarget;b.classList.add("down");setTimeout(()=>b.classList.remove("down"),150);action()});
document.querySelectorAll("[data-key]").forEach(b=>{const k=b.dataset.key;
 b.addEventListener("pointerdown",e=>{e.preventDefault();keys[k]=true;walkTarget=null;b.classList.add("down");try{b.setPointerCapture(e.pointerId)}catch(_){}});
 ["pointerup","pointercancel","lostpointercapture"].forEach(ev=>b.addEventListener(ev,()=>{keys[k]=false;b.classList.remove("down")}));
});
document.querySelectorAll("#touchControls button").forEach(b=>{b.addEventListener("touchstart",e=>e.preventDefault(),{passive:false});b.addEventListener("contextmenu",e=>e.preventDefault())});
c.addEventListener("touchstart",e=>e.preventDefault(),{passive:false});
// test hook for automated playtests (harmless for players)
window.__npd={state,player,pivot,ball,trees,treeSolids,blocked,clues,enter:n=>enterBuilding(buildings.find(b=>b.name===n)),exit:exitBuilding};
// The kitchen is optional. Its discoveries never count as evidence.
const kitchen="Christmas Kitchen";
let moving=0,tracks=[],fetchUntil=0;
let batch="",stage="",flight=0,secret=false,feed=0,treat="",joy=0,colour="#fff",music=true,sound=true,audio;
const cream="#fff4d5",berry="#c73551",pine="#167762",ink="#322238",gold="#ffd05a";
function note(hz,delay=0,ambient=false){
 if(!(ambient?music:sound)||!window.AudioContext)return;
 audio??=new AudioContext();
 const o=audio.createOscillator(),g=audio.createGain(),t=audio.currentTime+delay;
 o.frequency.value=hz;o.connect(g);g.connect(audio.destination);
 g.gain.setValueAtTime(ambient?.016:.048,t);g.gain.exponentialRampToValueAtTime(.0001,t+.55);o.start(t);o.stop(t+.6);
}
function chime(){[523,659,784,1047].forEach((f,i)=>note(f,i*.095))}
// Snow park. Positions use the same world coordinates as the village.
const outdoor=()=>state.scene==="village";
const atPiano=()=>outdoor()&&player.x>=4970&&player.x<5860;
const atHill=()=>outdoor()&&player.x>=5860&&player.x<6800;
const atBounce=()=>outdoor()&&player.x>=6800;
const pitches=[261.63,293.66,329.63,349.23,392,440,493.88,523.25];
const namesOfNotes=["C","D","E","F","G","A","B","C′"];
let song=[],playback=null,lastKey=-1,lastStrike=0,lit=-1,litAt=0;
let descent=null,jump=null,lift=0,pupLift=0;
function stopPark(){
 descent=null;jump=null;lift=pupLift=0;playback=null;lastKey=-1
}
function strike(i,record){
 lit=i;litAt=now();
 note(pitches[i]);note(pitches[i]*2,.015);
 if(record){
  song.push({key:i,wait:song.length?Math.min(1500,Math.max(120,Math.round(litAt-lastStrike))):0});
  lastStrike=litAt;
  if(song.length>64)song.shift();
  save()
 }
}
function pianoMenu(){
 pauseWalk();
 menu("Snowbell piano • "+song.length+" notes",["▶ Play my song","↶ Undo last note","Start a new song","How to play"],(_,i)=>{
  playback=null;
  if(i===0){if(song.length)playback={n:0,due:now()};else toast("Step on a key first!")}
  if(i===1){song.pop();save();toast("Notes left • "+song.length)}
  if(i===2)menu("Clear your song?",["Yes, clear the notes"],()=>{song=[];save();toast("Ready for a new song!")});
  if(i===3)dialogue([["Detective","Walk across the keys, tap them, or press 1 to 8. I’ll remember the last 64 notes."],["Pivot","Woof! Tap Play to hear your tune."]])
 })
}
function drawPiano(){
 label("♫  SNOWBELL PIANO  ♫",5410,135);
 rect(5027,209,768,230,"#362559");rect(5033,215,756,16,"#aa5a95");
 for(let j=0;j<8;j++){
  const a=5043+j*92,on=j===lit&&now()-litAt<340;
  rect(a,240,88,182,on?rainbow[j%5]:"#bbbad8");rect(a,240,88,on?169:174,on?rainbow[j%5]:"#fffaf3");
  rect(a+8,373,72,4,rainbow[j%5]);txt(namesOfNotes[j],a+44,367,28,ink,"center");txt(String(j+1),a+44,403,17,ink,"center");
  if(on)txt("♫",a+44,224-(now()-litAt)/6,29,gold,"center")
 }
 for(let j of [1,2,4,5,6]){rect(5022+j*92,238,40,73,"#1a1632");rect(5027+j*92,242,31,56,"#413960")}
 label(song.slice(-16).map(n=>namesOfNotes[n.key]).join("  ")||"Step on the keys!",5410,176);
 label(playback?"♫ Playing…":"▶ My song",5410,475)
}
function slope(u){return 81+362*(.5-.5*Math.cos(u*Math.PI))+12*Math.sin(4*Math.PI*u)}
function startSled(){
 pauseWalk();descent={start:now(),hits:0,last:0};chime()
}
function bounce(){
 pauseWalk();descent=null;jump={start:now(),n:0};player.x=7210;player.y=365;note(392)
}
function parkTap(p){
 if(!outdoor()||p.x<4970)return false;
 if(descent||jump)return true;
 if(atHill()&&p.y>=460&&p.x>6690){travel(7210,470);return true}
 if(atHill()&&p.y>=460&&p.x<6000){travel(5410,444);return true}
 if(p.x>=5043&&p.x<5779&&p.y>=228&&p.y<=426){
  pauseWalk();playback=null;
  const i=Math.floor((p.x-5043)/92);
  player.x=5087+i*92;player.y=308;lastKey=i;strike(i,true);return true
 }
 if(atPiano()&&Math.abs(p.x-5410)<145&&Math.abs(p.y-470)<35){pianoMenu();return true}
 if(p.x>=5900&&p.x<6800&&p.y<460){startSled();return true}
 if(p.x>=7000&&p.x<=7420&&p.y>295&&p.y<463){bounce();return true}
 return false
}
function parkTick(){
 const t=now();
 if(!outdoor()){stopPark();return}
 if(descent){
  const u=Math.min(1,(t-descent.start)/5300),v=u*u*(1.65-.65*u);
  player.x=5990+760*v;player.y=slope(v)-22;
  pivot.x=player.x-29;pivot.y=player.y+5;
  if(v>=.2*(descent.last+1)&&descent.last<4){note(pitches[descent.last+3]);descent.last++}
  if(u>=1){descent=null;chime();toast("What a ride! ACT to sled again.")}
  return
 }
 if(jump){
  const f=(t-jump.start)/1100,n=Math.floor(f),p=f-n;
  if(n>=4){jump=null;lift=pupLift=0;chime();toast("Soft landing!");return}
  if(n!==jump.n){jump.n=n;note(pitches[n+2])}
  lift=4*p*(1-p)*(130+47*n);pupLift=lift*.77;pivot.x=7150;pivot.y=374
 }
 if(playback&&t>=playback.due){
  strike(song[playback.n].key,false);
  playback.n++;
  if(playback.n===song.length)playback=null;
  else playback.due=t+song[playback.n].wait
 }
 const key=player.x>=5043&&player.x<5779&&player.y>=220&&player.y<406?Math.floor((player.x-5043)/92):-1;
 if(key>=0&&key!==lastKey&&!playback)strike(key,true);
 lastKey=key
}
function drawHill(){
 // Melted icing, candy layers and a peppermint ridge.
 for(let j=0;j<226;j++){
  const u=(j*4-110)/760,b=u<0?81-300*u*3:slope(Math.min(1,u));
  rect(5880+j*4,b,5,Math.max(0,472-b),"#a54b74");
  for(let k=0;k<7;k++){
   const y=b+18+k*59+11*Math.sin(j/9+k);
   if(y<470)rect(5880+j*4,y,5,Math.min(45,470-y),["#ff95c2","#ffe097","#86d8e4","#eda1de"][k%4])
  }
  rect(5880+j*4,b,5,19+8*Math.sin(j/4),"#fff2fc");
  rect(5880+j*4,b,5,5,j%8<4?berry:cream)
 }
 for(let j=0;j<7;j++){
  const a=6030+j*76,b=447-(j%3)*35;
  rect(a,b-56,6,65,cream);dot(a+3,b-58,24,rainbow[j%5]);dot(a+3,b-58,17,cream);dot(a+3,b-58,11,rainbow[j%5])
 }
 for(let j=1;j<=4;j++){let u=j/5;if(!descent||descent.last<j)txt("★",5990+760*u,slope(u)-42,27,gold,"center")}
 label("Candy Mountain • tap to sled",6420,69);
 label("← Piano",5930,497);label("Bounce →",6750,497);
 if(descent){const a=player.x,b=player.y;rect(a-57,b+17,91,9,berry);rect(a-57,b+28,96,5,gold);rect(a+32,b+15,7,16,gold)}
}
function drawBounce(){
 const squash=jump?Math.max(0,1-lift/65)*13:0;
 label("Marshmallow trampoline",7210,122);
 for(let j=0;j<9;j++){
  const a=7042+j*42,b=386+squash;
  rect(a-22,b,44,48,"#efacd4");dot(a,b+45,22,"#efacd4");dot(a,b,22,cream);
  rect(a-15,b+10,30,33,"#ffdcec")
 }
 rect(7021,374+squash,378,24,cream);
 for(let j of [-1,1]){dot(7210+42*j,411,6,ink);dot(7210+59*j,420,6,"#eb77a3")}
 txt("⌣",7210,425,30,ink,"center");
 if(jump)spark(player.x,player.y-lift-25)
}
function parkDraw(){
 if(cam.x+W>4970&&cam.x<5860)drawPiano();
 if(cam.x+W>5860&&cam.x<6820)drawHill();
 if(cam.x+W>6820)drawBounce()
}
function talkBubble(person,words){
 const w=words.length*9+26;
 const a=Math.max(cam.x+4,Math.min(cam.x+W/zoom()-w-4,person.x-w/2));
 const b=Math.max(cam.y+5,person.y-100);
 for(let i=0;i<12;i++)rect(person.x-11+i,b+34+i,22-i*1.7,2,cream);
 rect(a,b,w,36,ink);rect(a+3,b+3,w-6,30,cream);
 txt(words,a+w/2,b+23,15,ink,"center")
}
function chatter(){
 if(state.dialogue||anyModal()||descent||jump||riding)return;
 const step=Math.floor(now()/3200)%6;
 if(atPiano()&&(playback||now()-litAt<2600))return;
 if(step>1)return;
 const pairs=outdoor()&&dist(npc.x,npc.y)<185?[[npc,"Any tracks, Santa?"],[santa,"Try the fresh snow!"]]:
 state.scene===kitchen?[[{x:98,y:160},"Is the dough ready?"],[{x:810,y:200},"Pass the sprinkles!"]]:
 atPiano()?[[player,"Can you sing, Pivot?"],[pivot,"Awooooo!"]]:
 atHill()?[[player,"Ready, Pivot?"],[pivot,"Woof! Faster!"]]:
 atBounce()?[[player,"How high can we go?"],[pivot,"To the stars!"]]:null;
 if(pairs&&Math.abs(pairs[step][0].x-player.x)<285)talkBubble(...pairs[step])
}

let beat=0;
let pulse=0;
function musicBeat(){
 pulse=now();beat++;
 if(!audio||!music||document.hidden||atPiano()||playback)return;
 // A music-box waltz with a low bell on the first beat of each bar.
 const tune=[7,4,2, 3,5,7, 6,4,1, 2,0,-1, 4,5,4, 3,2,1, 0,2,4, 7,-1,4,
             5,7,5, 4,2,0, 1,3,5, 4,-1,2, 3,5,7, 6,4,1, 2,1,0, 0,-1,-1];
 const n=tune[beat%tune.length];
 if(n!==-1){note(pitches[n]*2,0,true);if(beat%3===0)note(pitches[n]*4,.085,true)}
 if(beat%3===0)note(pitches[[0,3,4,0,5,3,0,0,3,0,1,4,3,4,0,0][Math.floor(beat/3)%16]]/2,0,true)
}
setInterval(musicBeat,480);
function unlockAudio(){if(window.AudioContext&&(music||sound)){audio??=new AudioContext();if(audio.state==="suspended")audio.resume()}}
document.addEventListener("pointerdown",unlockAudio);document.addEventListener("keydown",unlockAudio);
function dot(a,b,r,col){x.fillStyle=col;x.beginPath();x.arc(Math.round(a),Math.round(b),r,0,7);x.fill()}
function label(s,a,b){
 const w=s.length*9+22;rect(a-w/2,b-17,w,25,ink);txt(s,a,b,15,cream,"center")
}
function spark(a,b){
 for(let i=0;i<13;i++){let p=now()/370+i*2.4;txt("✦",a+Math.cos(p)*49,b+Math.sin(p*1.5)*19,9+i%4*3,[gold,cream,"#ff9bce"][i%3],"center")}
}
function gnome(a,b,i){
 b+=Math.sin(now()/280+i)*2;
 rect(a-20,b-38,40,36,i?pine:berry);
 for(let j of [-1,1]){rect(a+j*12-7,b-4,14,9,ink);dot(a+j*21,b-21+Math.sin(now()/180)*5,6,"#ffc296")}
 rect(a-14,b-28,28,27,cream);
 for(let j=-12;j<=12;j+=6)rect(a+j,b-15,3,14,i?"#f29491":"#78c4ad");
 for(let j=-2;j<=2;j++)dot(a+j*7,b-33-Math.abs(j)*4,10,"white");
 for(let j=0;j<10;j++)rect(a-22+j*2+i*j,b-58-j*4,44-j*4,5,i?berry:pine);
 dot(a+i*10,b-96,6,gold);rect(a-24,b-59,48,7,cream);dot(a,b-49,10,"#ffab80")
}
function biscuit(a,b,iced=true){
 const dough="#ce813a";
 if(batch==="Gingerbread men"){
  for(const [u,v,r] of [[0,-16,11],[0,1,10],[-13,-3,6],[13,-3,6],[-7,14,7],[7,14,7]])dot(a+u,b+v,r,dough);
  for(let j of [-4,4])dot(a+j,b-18,2,ink)
 }else{dot(a,b,21,"#a5572c");dot(a,b-2,19,"#efa958")}
 for(let i=-1;i<2;i++)dot(a+(batch==="Cookies"?i*10:0),b+i*6,3,iced?colour:ink)
}
function drawKitchen(){
 const t=now();
 for(let i=0;i<30;i++){rect(i*32,0,3,150,"#602838");dot(i*32+15,19+7*Math.sin(i*.7),5,[cream,gold,"#8af5bd"][i%3])}
 for(let a of [104,476,856]){
  rect(a-54,40,108,95,cream);rect(a-49,45,98,85,"#224775");
  for(let j=0;j<13;j++)rect(a-45+j*7,48+(t/38+j*51)%78,3,3,"white");
  rect(a-3,40,6,95,cream);rect(a-54,83,108,6,cream)
 }
 for(let [a,b,w] of [[46,222,210],[302,222,142],[568,222,153],[42,416,182],[734,416,181]]){
  rect(a,b-20,w,56,"#6b3228");rect(a-4,b-36,w+8,26,"#e69b57");rect(a-4,b-37,w+8,6,cream);
  for(let i=12;i<w-30;i+=44){rect(a+i,b,35,28,"#ab5534");dot(a+i+17,b+6,3,gold)}
 }
 gnome(98,180,0);gnome(810,242,1);rect(122,172,78,18,cream);rect(124+Math.sin(t/240)*15,164,72,10,"#b06234");
 rect(318,113,110,75,cream);rect(327,123,74,55,ink);rect(409,125,12,12,pine);dot(415,157,6,berry);
 if(stage==="open"){rect(281,127,45,65,"#74b9c9");spark(362,165)}
 rect(579,76,131,112,berry);rect(588,109,113,72,ink);rect(596,118,97,54,stage==="baking"?"#ff8b38":"#704038");
 for(let i=0;i<4;i++)dot(602+i*28,93,7,cream);
 if(stage==="flying"){
  let f=Math.min(1,(t-flight)/2100),a=363+281*f,b=158-99*Math.sin(f*Math.PI);
  spark(a,b);biscuit(a,b);if(f===1){stage="baking";flight=t;note(330)}
 }
 if(stage==="baking"||stage==="ready"){biscuit(644,147);if(stage==="baking"&&t-flight>2200){stage="ready";chime();toast("Ding! Take your treats from the oven.")}}
 if(stage==="dough")dot(183,163,18,"#e5ad68");else if(stage==="cut"||stage==="iced")biscuit(183,167,stage==="iced");
 label("Baking table",150,243);label("Microwave",373,243);label("Oven",645,243);
 rect(62,350,140,32,pine);dot(109,352,21,berry);dot(109,350,16,"#81421f");dot(161,350,19,"#ffa1bc");dot(161,350,7,pine);
 label("Pivot's treats",133,436);

 if(secret){
  rect(754,372,136,10,cream);
  for(let i=0;i<8;i++)txt("∞",777+i*13,374,34,gold,"center");
  for(let j=0;j<4;j++)for(let i=0;i<4-j;i++){let a=782+i*26+j*13+2*Math.sin(t/300+j),b=350-j*21;dot(a,b,14,"#7f3022");dot(a,b-3,11,"#be4723");dot(a-4,b-7,3,cream)}
  label("Mimi’s Meatballs",823,436);label("Passage ✦",824,294)
 }else{rect(753,304,137,76,ink);rect(764,311,115,69,pine);dot(822,345,13,gold);txt("✦",822,351,18,cream,"center")}
}
const stations=[[150,285,"Bake"],[373,285,"Open microwave"],[645,285,"Check oven"],[133,468,"Feed Pivot"],[823,468,"Golden button"]];
function station(){return stations.findIndex(([a,b])=>dist(a,b)<68)}
function cook(i){
 if(i===4&&secret){menu("Behind the platter",["Secret passage to Santa’s Workshop"],()=>enterBuilding(buildings.find(b=>b.name==="Santa's Workshop")));return}
 if(i===4){secret=true;save();chime();toast("You found Mimi’s Meatballs!");return}
 if(i===3){menu("Pivot’s treats",["Dog food • free","Doggy donut • shop"],(v,j)=>{if(j){buy("Doggy donut",1,()=>{treat="Doggy donut";feed=now()+2800;joy=now()+1000},true);return}treat="Dog food";feed=now()+2600;joy=now()+900;chime()});return}
 if(i===0){
 if(!stage)menu("Choose a recipe",["Cookies","Gingerbread men"],v=>{batch=v;stage="dough";toast("Dough ready! Use the table again to cut shapes.")});
 else if(stage==="dough"){stage="cut";note(550);toast("Shapes cut! Choose icing at the table.")}
 else if(stage==="cut")menu("Icing & sprinkles",["Pink","Mint","Snow"],(v,j)=>{colour=["#ff86be","#6af8b3","white"][j];stage="iced";toast("Open the microwave!")});
 else toast("Finish this batch first.");return}
 if(i===1&&stage==="iced"){stage="open";chime();toast("Place the treats on the sparkles!");return}
 if(i===1&&stage==="open"){stage="flying";flight=now();chime();return}
 if(i===2&&stage==="ready"){toast(batch+" baked! The gnomes cheer!");stage="";joy=now()+1100;chime();return}
 toast(!stage?"Start at the baking table.":stage==="ready"?"Collect your treats at the oven.":stage==="baking"||stage==="flying"?"Watch the oven!":"Follow the highlighted step.")
}
function menu(title,choices,select){
 walkTarget=null;const d=$("#choices");d.replaceChildren();let h=document.createElement("h2");h.textContent=title;d.append(h);
 choices.forEach((v,i)=>{let b=document.createElement("button");b.className="pixelBtn";b.textContent=v;b.onclick=()=>{d.close();select(v,i)};d.append(b)});
 let close=document.createElement("button");close.textContent="Back";close.className="pixelBtn red";close.onclick=()=>d.close();d.append(close);d.showModal()
}
let owned=[],items=[],wardrobe={},lost=[],riding=0,car=false,magic=0;
const rainbow=["#ff6187","#ffd665","#68ebc3","#84c3ff","#d19aff"];
const names=["Elf Outfits","Tree Treasures","Guest House","Ice Rink","Lost & Found","Grocery","Sleigh & Skate","Aurora Tower","Igloo Yard","Candy Garden"];
const icons=["🧣","🎄","🏡","⛸️","🧳","🍎","🛷","🔭","🧊","🍬"];
const mall=names.map((name,i)=>({name,x:2520+i*240,y:85,w:206,h:164,doorX:2606+i*240,enter:true,mall:true,roof:["#af284b","#07635d","#504888"][i%3],body:"#83432f"}));
buildings.push(...mall);
const outdoorObstacles=villageSolids();
for(const [i,b] of mall.entries())interiors[b.name]={wall:["#284866","#174d49","#642d56"][i%3],trim:rainbow[i%5],solids:[],draw:()=>inside(i)};
const free=b=>mall.indexOf(b)>=8;
const atShop=()=>names.includes(state.scene);
function travel(a,b){
 stopPark();
 pauseWalk();state.returnTo={x:a,y:b};exitBuilding()
}
function door(b){let y=b.y+b.h+20;while(y>b.y+b.h+6&&blocked(b.doorX+17,y))y-=2;travel(b.doorX+17,y);toast("Walk up or tap the door • "+b.name)}
$("#mapBtn").onclick=()=>menu("North Pole • travel",["Cupcake & Santa",...buildings.slice(0,6).map(b=>b.name),"Picnic & court","Donut river","Cookie road","Christmas mall","Igloo Yard","Candy Garden","Music "+(music?"✓":"–"),"Sound "+(sound?"✓":"–"),"♫ Giant piano","🛷 Candy Mountain","Marshmallow trampoline"],(_,i)=>{
 if(i>=15){travel(...[[5410,444],[6240,482],[7210,470]][i-15]);return}
 if(i===13){music=!music;unlockAudio();save();return}
 if(i===14){sound=!sound;note(660);save();return}
 if(i===10)return directory();
 if(i>10)return door(mall[i-3]);
 if(i>0&&i<7)return door(buildings[i-1]);
 travel(...({0:[390,275],7:[1130,320],8:[2170,270],9:[2170,386]})[i])
});
function directory(){
 menu("Las Luces • ★ "+stars,mall.map((b,i)=>icons[i]+" "+b.name+(free(b)?" • free":owned.includes(b.name)?" ✓":" • ★ 6")),(_,i)=>offer(mall[i]))
}
function offer(b){
 if(owned.includes(b.name)||free(b))return door(b);
 const need=Math.max(0,6-stars);
 menu(b.name+" • "+(need?need+" more stars":"★ 6"),need?["Visit the street"]:["Buy building • ★ 6","Visit the street"],(_,i)=>{
 if(!need&&!i&&!owned.includes(b.name)&&stars>=6){owned.push(b.name);stars-=6;wallet();chime()}
 door(b)
 })
}
function shop(){
 pauseWalk();menu("Golden stars • "+stars,["Doggy donut • ★ 1","Christmas mall • buildings","Tree decorations","Build an igloo","Grow candy canes"],(_,i)=>{
 if(i===0)return buy("Doggy donut",1,()=>{treat="Doggy donut";feed=now()+2800;joy=now()+1200},true);
 if(i===1)return directory();
 if(i===2)return owned.includes(names[1])?treats():offer(mall[1]);
 door(mall[i+5])
 })
}
function buy(name,price,use,repeat=false){
 const have=!repeat&&items.includes(name);
 if(!have&&stars<price){toast("You need "+(price-stars)+" more stars.");return}
 if(have&&lost.includes(name))lost.splice(lost.indexOf(name),1);
 if(!have){stars-=price;if(!repeat)items.push(name)}
 use();save();wallet();chime();toast(name+" ✓")
}
const parts=["Hat","Dress","Scarf","Bell shoes"];
function outfits(){
 menu("Choose an outfit for the detective",parts.concat("Detective uniform"),(p,i)=>{
 if(i===4){wardrobe={};save();return}
 menu(p+" • ★ 1 each",["Rose","Gold","Mint","Sky","Lilac"].map(n=>n+(items.includes(n+" "+p)?" ✓":"")),(_,j)=>{
 const n=["Rose","Gold","Mint","Sky","Lilac"][j];buy(n+" "+p,1,()=>wardrobe[p]=rainbow[j])
 })
 })
}
function wear(a,b){
 if(wardrobe.Hat){rect(a-9,b-42,18,10,wardrobe.Hat);dot(a,b-45,4,cream)}
 if(wardrobe.Dress){rect(a-11,b-7,22,20,wardrobe.Dress);rect(a-14,b+9,28,5,wardrobe.Dress)}
 if(wardrobe.Scarf)rect(a-13,b-14,26,5,wardrobe.Scarf);
 if(wardrobe["Bell shoes"]&&!lost.includes("Bell shoes"))for(const d of [-1,1]){rect(a+d*10-6,b+14,12,7,wardrobe["Bell shoes"]);dot(a+d*15,b+15,3,gold)}
 if(state.scene==="Ice Rink"&&items.includes("Ice skates")&&!lost.includes("Ice skates"))rect(a-14,b+21,28,3,"white");
 if(!descent&&!jump&&state.scene==="village"&&items.includes("Sleigh")&&!lost.includes("Sleigh")){rect(a-23,b+18,46,5,berry);rect(a-26,b+25,55,3,gold)}
}
function visit(){
 const i=names.indexOf(state.scene);
 if(i>=8)return workshop(i);
 if(i===0)return outfits();
 if(i===1)return treats();
 if(i===2)return menu("Visitors from far away",["Invite a penguin","Invite a polar bear"],(_,j)=>{wardrobe.guest=j?"🐻‍❄️":"🐧";save();chime()});
 if(i===3){magic=now()+8000;chime();toast("Skate through the stars!");return}
 if(i===4)return menu("Lost & Found • tap to store or retrieve",["Red mitten","Toy train","Snow globe",...items].map(v=>v+(lost.includes(v)?" • retrieve":" • store")),(_,j)=>{
 const v=["Red mitten","Toy train","Snow globe",...items][j];
 if(lost.includes(v))lost.splice(lost.indexOf(v),1);else {
 lost.push(v);
 for(const part of parts)if(v.endsWith(" "+part))delete wardrobe[part]
 }save();toast(v+(lost.includes(v)?" stored":" returned"))});
 const goods=i===5?["Hot cocoa","Gingerbread","Candy apples"]:i===6?["Sleigh","Ice skates"]:["Aurora sky","Shooting stars"];
 menu(names[i]+" • ★ "+stars,goods.map(v=>v+(items.includes(v)?" ✓":" • ★ "+(i===5?1:2))),(_,j)=>buy(goods[j],i===5?1:2,()=>{magic=now()+7000;joy=now()+1200},i===5))
}
function inside(i){
 for(let a=24;a<960;a+=48)dot(a,23+Math.sin(a)*7,5,rainbow[(a-24)/48%5]);
 rect(180,58,600,91,"#142442");rect(194,65,572,76,"#223558");
 for(let j=0;j<7;j++)txt([["🧣","👗","👒","👞"],["🎄","🎀","⭐"],["🛏️","🕯️"],["❄️","⛸️"],["🧳","🧤"],["🍎","🥐"],["🛷","⛸️"],["🌙","✨"],["🧊","❄️"],["🍬","🌱"]][i][j%(i===0?4:i===1?3:2)],240+80*j,119,32,cream,"center");
 gnome(100,145,i%2);txt("⛄",860,139,68,cream,"center");
 rect(105,220,750,210,i===3?"#a0e0f3":i===9?"#226553":"#48375b");
 for(let j=0;j<10;j++)rect(115+j*74,226,55,3,cream);
 if(i>=8){drawPlot(i);return}
 if(i===2)txt(wardrobe.guest||"🧳",480,355,85,cream,"center");
 else if(i===3){for(let j=0;j<10;j++)txt("✦",480+295*Math.cos(j+now()/2000),322+80*Math.sin(j+now()/2000),23,cream,"center")}
 else if(i===7){for(let j=0;j<100;j++)rect(180+j*6,292+Math.sin(j/12+now()/700)*30,6,52,rainbow[Math.floor(j/20)])}
 else {for(let j=0;j<3;j++){rect(204+j*226,335,100,48,"#ac633b");rect(197+j*226,330,114,8,gold);txt(i===4?["🧤","🚂","🔮"][j]:icons[i],254+j*226,322,46,cream,"center")}}
 if(magic>now()){spark(player.x,player.y);if(i===5)txt("♥",player.x,player.y-58,26,berry,"center")}
 if(i===3&&moving>now()){for(let k=0;k<5;k++)rect(player.x-18+k*7,player.y+24+k,3,3,"white")}
 label(i>=8?"Build":"Tap the counter or press ACT",480,208)
}
function drawDistrict(){
 if(cam.x+W<1840||cam.x>2530)return;
 for(let i=0;i<60;i++){
 let a=1900+i*10,b=170+26*Math.sin(i/8);
 rect(a,b-55,10,115,"#67cfdf");rect(a,b-37,10,82,"#328fbf");rect(a,b+Math.sin(i+now()/450)*14,8,3,cream);
 rect(a,394,10,115,"#332733");if(i%3===0){dot(a,445,15,"#161322");dot(a,445,10,cream)}
 }
 for(let j=0;j<5;j++){
 const n=(now()/29+j*117)%580,a=1910+n,b=170+26*Math.sin(n/80);
 dot(a,b,20,rainbow[j]);dot(a,b,10,"#328fbf");
 const u=1955+j*103;rect(u-43,456,84,53,"#f8ebc4");rect(u-40,459,78,50,ink);gingerCar(u,483)
 }
 label("Donut river • tap to float",2200,88);label("Oreo Road • parking",2200,390);label("Las Luces mall →",2350,315)
}
function gingerCar(a,b){
 rect(a-31,b-10,62,21,"#bc642c");rect(a-19,b-24,38,15,"#dd9047");rect(a-12,b-21,24,10,"#a7efff");rect(a-30,b-5,61,4,cream);
 for(const d of [-1,1]){dot(a+d*18,b+11,9,ink);dot(a+d*18,b+11,4,cream)}
}
function ride(){pauseWalk();riding=now()||1;car=false;chime()}
function drive(){ride();car=true}
function tickRide(){
 if(!riding)return;
 let p=(now()-riding)/9000;
 if(p>=1){riding=0;travel(2200,300);return}
 player.x=1930+p*540;player.y=car?413:158+26*Math.sin(p*6.75)
}
function festiveStreet(){
 if(cam.x+W<2500)return;
 const t=now(),bounce=Math.max(0,1-(t-pulse)/480);
 for(const [i,b] of mall.entries()){
 if(b.x<cam.x-230||b.x>cam.x+W)continue;
 const a=b.x+103;
 for(let j=0;j<12;j++){
 const colour=rainbow[(j+i+(j%3?beat:0))%5];
 dot(b.x-11+j*20,36+28*Math.sin(Math.PI*j/12),6+(j%3?bounce*4:0),colour);
 rect(b.x+j*17,150,17,14,j%2?cream:b.roof);
 x.globalAlpha=.23;rect(b.x+j*17,302+Math.sin(j)*11,10,24,colour);x.globalAlpha=1
 }
 txt("★",a,69,34+bounce*11,gold,"center");
 label(free(b)?"Free":owned.includes(b.name)?"Open":"★ 6",a,283);
 for(let k=0;k<2;k++){let n=i*2+k,u=a-50+100*k+Math.sin(t/310+n)*14,v=390+k*36-bounce*16;
 drawElf(u,v,rainbow[n%5],rainbow[Math.floor(n/5)]);rect(u-10,v-12,20,4,cream);dot(u+10,v-28,4,gold)}
 }
}

// Building and gardening use a shared grid. The detective places blocks and Pivot fetches and waters.
let blocks={},garden={},tool=1,helperUntil=0;
const iceColours=["","#d0f5ff","#62b9e7","#faaaec","#ffe680"];
const pattern=["...111...","..11211..",".1111111.","1121.1211","111...111"];
function workshop(i){
 if(i===8)menu("Igloo • choose a block",["Ice","Blue ice","Rose ice • "+(items.includes("Rose ice")?"✓":"★ 1"),"Golden ice • "+(items.includes("Golden ice")?"✓":"★ 1"),"Erase","Pivot • fetch next block"],(_,j)=>{
 if(j===5){const idx=pattern.join("").split("").findIndex((v,n)=>v!=="."&&!blocks[n]);if(idx<0)return toast("All guide blocks filled!");place(8,idx,Number(pattern.join("")[idx]));return}
 if(j===2||j===3)return buy(j===2?"Rose ice":"Golden ice",1,()=>tool=j+1);
 tool=j===4?0:j+1;toast("Tap a square to "+(tool?"build":"erase"))
 });
 else menu("Candy garden",["Pivot • water the garden","Plant rainbow canes • "+(items.includes("Rainbow seeds")?"✓":"★ 1"),"Harvest ripe canes"],(_,j)=>{
 if(j===1)return buy("Rainbow seeds",1,()=>{});
 if(j===0){for(const n in garden)garden[n]-=5000;helperUntil=now()+1300;chime();save();toast("Pivot watered the sprouts!")}
 else{let count=0;for(const n in garden)if(Date.now()-garden[n]>=12000){count++;delete garden[n]}reward(count)}
 })
}
function reward(count){
 if(count){stars+=count;wallet();chime();save();toast("Candy harvest • +"+count+" ★")}
 else toast("Plant a seed or let it grow a little longer.")
}
function place(i,n,v=tool){
 if(i===8){
 if(v)blocks[n]=v;else delete blocks[n];
 const done=pattern.join("").split("").every((ch,k)=>ch==="."||blocks[k]);
 if(done){chime();toast("Your igloo is ready! ❄");magic=now()+3500}
 }else if(!garden[n])garden[n]=Date.now();
 else if(Date.now()-garden[n]>=12000){delete garden[n];reward(1)}
 else toast("Still growing! Ask Pivot to water the garden.");
 helperUntil=now()+750;note(430+n*8);save()
}
function gridTap(p){
 const i=names.indexOf(state.scene);
 if(i<8||p.x<156||p.x>=804||p.y<230||p.y>=430)return false;
 pauseWalk();place(i,Math.floor((p.x-156)/72)+9*Math.floor((p.y-230)/40));return true
}
let cursor=22,keyboardPlot=false;
function plotKey(e){
 const i=names.indexOf(state.scene);
 if(i<8||state.dialogue||anyModal())return false;
 const k=e.key.toLowerCase();
 if(k==="b"){keyboardPlot=!keyboardPlot;pauseWalk();return true}
 if(!keyboardPlot)return false;
 if(k==="enter"||k===" "){if(!e.repeat)place(i,cursor);return true}
 const shifts={arrowup:-9,arrowdown:9,arrowleft:-1,arrowright:1};
 if(k in shifts){cursor=(cursor+shifts[k]+45)%45;return true}
 return false
}
function drawPlot(i){
 for(let n=0;n<45;n++){
 const a=156+n%9*72,b=230+Math.floor(n/9)*40;
 if(i===8){
 rect(a,b,70,38,blocks[n]?iceColours[blocks[n]]:pattern.join("")[n]==="."?"#292340":"#706e94");
 if(blocks[n]){rect(a+4,b+3,60,4,"white");rect(a+5,b+9,4,14,"white")}
 else if(pattern.join("")[n]!==".")txt("+",a+35,b+25,18,cream,"center")
 }else{
 rect(a,b,70,38,"#78402f");rect(a+4,b+3,60,3,"#aa6346");
 if(!garden[n])txt("+",a+35,b+26,18,cream,"center");
 else{
 const age=Date.now()-garden[n];
 if(age<12000)txt(age<5000?"🌱":"🌿",a+35,b+30,24,cream,"center");
 else{for(let j=0;j<7;j++){rect(a+28,b+8+4*j,7,4,j%2?cream:items.includes("Rainbow seeds")&&!lost.includes("Rainbow seeds")?rainbow[(n+j)%5]:berry)}
 rect(a+28,b+5,18,6,cream);rect(a+41,b+8,6,9,berry);txt("✦",a+53,b+18,14,gold,"center")}
 }
 }
 }
 if(keyboardPlot){x.strokeStyle=gold;x.lineWidth=4;x.strokeRect(156+cursor%9*72,230+Math.floor(cursor/9)*40,69,37)}
 label(keyboardPlot?"Arrows • Space to place • B to walk":i===8?"Tap to build • ACT for blocks & Pivot":"Tap to plant or pick • ACT to water",480,208);
 if(i===8){
 // A tiny isometric model shows each block as the wall grows.
 rect(264,28,432,118,"#192744");
 for(let n=0;n<45;n++)if(blocks[n]){
 const a=344+n%9*31,b=42+Math.floor(n/9)*18+n%9*2;
 rect(a,b,30,17,iceColours[blocks[n]]);rect(a,b,30,3,"white");
 for(let j=0;j<6;j++)rect(a+30+j,b-j,1,17,"#4883b1")
 }
 }
 if(helperUntil>now())txt(i===8?"🧊":"💧",pivot.x,pivot.y-30,22,cream,"center");
 if(magic>now())spark(480,270)
}

// Earn two stars per successful doorway challenge. A resumed room is already unlocked.
let stars=0,decor=0,earned=0,question=null,entry="",lastSum="";
const themes={
 "Christmas Kitchen":["gnomes","gingerbread cookies"],"Santa's Workshop":["elves","toy trains"],
 Bedchamber:["elves","Christmas stockings"],Library:["librarians","Christmas books"],
 Lockers:["elves","striped candy canes"],Stable:["reindeer","silver bells"]
};
function problem(room){
 const [who,what]=themes[room]||["gnomes","golden snowflakes"],pick=(a,b)=>a+Math.floor(Math.random()*(b-a+1));
 let a,b,minus=false,missing=false,hint;
 switch(earned%8){
 case 0: a=pick(2,9)*10+pick(1,9);b=a-10*pick(1,Math.floor(a/10));minus=true;hint="The ones match. Subtract the tens first.";break;
 case 1: a=pick(1,7)*10+pick(1,9);b=10*pick(1,9-Math.floor(a/10));hint="Add the tens. The ones stay the same.";break;
 case 2: a=b=pick(2,19);minus=true;hint="Imagine crossing out every single one.";break;
 case 3: a=pick(1,6)*10+pick(2,9);b=10-a%10+10*pick(0,2);hint="Pair the ones to make another ten.";break;
 case 4: a=pick(3,9)*10+pick(0,4);b=pick(1,Math.floor(a/10)-1)*10+pick(5,9);minus=true;hint="Trade one ten for ten ones before subtracting.";break;
 case 5: a=pick(11,59);b=pick(2,100-a);missing=true;hint="Start at the smaller number and count up to the total.";break;
 case 6: a=pick(1,5)*10+pick(3,9);b=pick(1,3)*10+pick(10-a%10,9);hint="Add the ones. Turn ten ones into a ten.";break;
 default: a=pick(35,99);b=pick(11,a-1);minus=true;hint="Subtract the tens in the second number, then its ones.";
 }
 const total=minus?a-b:a+b;
 const story="The "+who+" have "+a+" "+what+". "+(minus?"They give away "+b+". How many are left?":missing?"Santa brings more. Now they have "+total+". How many did Santa bring?":"Santa brings "+b+" more. How many do they have now?");
 return {story,hint,answer:missing?b:total,equation:missing?a+" + ___ = "+total:a+(minus?" − ":" + ")+b+" = ___"};
}
const quiz=$("#quiz");
function pauseWalk(){walkTarget=null;for(const k in keys)keys[k]=false}
function enterBuilding(b){
 if(question||state.final)return;
 if(b.mall&&!free(b)&&!owned.includes(b.name)){pauseWalk();player.y+=16;offer(b);return}
 pauseWalk();
 let q=problem(b.name);
 for(let i=0;i<8&&q.equation===lastSum;i++)q=problem(b.name);
 lastSum=q.equation;question={...q,b};entry="";
 $("#roomName").textContent=b.name+"  •  ★ +2";
 $("#story").textContent=q.story;
 $("#feedback").textContent="Solve it to open the door.";
 showSum();quiz.showModal()
}
function showSum(){$("#sum").textContent=question.equation.replace("___",entry||"___")}
function solve(key){
 if(!question)return;
 if(key==="Backspace"){entry=entry.slice(0,-1);showSum();return}
 if(/^\d$/.test(key)){if(entry.length<3)entry+=key;showSum();return}
 if(key!=="Enter"||!entry)return;
 if(Number(entry)!==question.answer){$("#feedback").textContent="Try again! "+question.hint;entry="";showSum();return}
 const b=question.b;question=null;quiz.close();pauseWalk();stars+=2;earned++;wallet();
 openRoom(b);joy=now()+1300;chime();toast("★ +2 golden stars! Welcome to "+b.name)
}
function backOut(){
 question=null;quiz.close();pauseWalk();
 if(state.scene==="village")player.y+=24
}
quiz.addEventListener("cancel",e=>{e.preventDefault();backOut()});
$("#backOut").onclick=backOut;
for(const key of ["1","2","3","4","5","6","7","8","9","Backspace","0","Enter"]){
 const btn=document.createElement("button");btn.className="pixelBtn";btn.textContent=key==="Enter"?"Check":key==="Backspace"?"Erase":key;btn.onclick=()=>solve(key);$("#pad").append(btn)
}
function wallet(){$("#shopBtn").textContent="★ "+stars+" SHOP"}
const ornaments=["Wrapped sweets","Twinkling lights","Velvet bows"];
function treats(){
 pauseWalk();
 menu("Star shop • ★ "+stars,["Doggy donut • ★ 1",...ornaments.map((v,i)=>v+(decor&(1<<i)?" ✓":" • ★ 2"))],(_,i)=>{
 if(i&&!owned.includes("Tree Treasures")){offer(mall[1]);return}
 const bit=i?1<<(i-1):0,price=i?2:1;
 if(decor&bit){toast("Already on the big tree!");return}
 if(stars<price){toast("Solve another room puzzle to earn a star!");return}
 stars-=price;decor|=bit;wallet();save();chime();joy=now()+1400;
 if(!i){treat="Doggy donut";feed=now()+2800;toast("Pivot loves her donut! ♥")}
 else toast(ornaments[i-1]+" added to the big village tree!")
 })
}
$("#shopBtn").onclick=shop;
function trimTree(a,b){
 if(decor&1)for(const d of [-1,1])txt("🍬",a+54*d,b+32,28,cream,"center");
 if(decor&2)for(let j=-5;j<=5;j++)dot(a+j*11,b-6-j*j*.8,4+Math.sin(now()/200+j),[gold,"#91ffff","#ff92c0"][(j+6)%3]);
 if(decor&4)for(const d of [-1,1])txt("🎀",a+d*26,b-61,26,berry,"center")
}

buildMiniMap();placeControls();load();if(culprit<0)nextCase();save();wallet();renderBag();renderChart();update();
})();
