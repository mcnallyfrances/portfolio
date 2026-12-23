(() => {
const c=document.getElementById("game"),x=c.getContext("2d"); x.imageSmoothingEnabled=false;
const W=c.width,H=c.height,T=32;
const VW=1930; // the outdoor village is wider than one screen: the elf break area is on the right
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
function solids(){return state.scene==="village"?villageSolids():interiors[state.scene].solids}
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
 state.scene=b.name;state.returnTo={x:b.doorX+17,y:b.y+b.h+12};
 player.x=480;player.y=488;pivot.x=450;pivot.y=500;
 toast(`Inside ${b.name.startsWith("Santa")?"":"the "}${b.name}. Gingerbread tiles: no more floating!`);
 save();
}
function exitBuilding(){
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
 let g=x.createLinearGradient(0,0,0,H);g.addColorStop(0,"#101d58");g.addColorStop(.55,"#193b75");g.addColorStop(1,"#a9d8ec");x.fillStyle=g;x.fillRect(0,0,VW,H);
 x.globalAlpha=.35;x.strokeStyle="#52f0c0";x.lineWidth=12;x.beginPath();x.moveTo(0,40);x.bezierCurveTo(250,120,350,0,600,60);x.bezierCurveTo(760,100,850,30,960,70);x.stroke();
 x.strokeStyle="#ff70c8";x.lineWidth=7;x.beginPath();x.moveTo(0,80);x.bezierCurveTo(230,10,420,120,650,35);x.stroke();
 x.strokeStyle="#52f0c0";x.lineWidth=10;x.beginPath();x.moveTo(960,70);x.bezierCurveTo(1150,10,1300,110,1560,40);x.stroke();x.globalAlpha=1;
}
function drawGround(){rect(0,150,VW,H-150,"#dff4ff"); for(let i=0;i<16;i++){rect(445+i*8,220+i*14,18,18,i%3===0?"#e94458":i%3===1?"#5ecf76":"#f6db54")}}
function drawBuilding(b){
 if(b.name===kitchen){
 rect(1780,55,26,60,"#92382f");rect(1776,52,34,8,"white");
 for(let i=0;i<5;i++){let p=(now()/55+i*10)%50;x.globalAlpha=.6-p/90;dot(1793+Math.sin(p/10)*7,51-p,5+p/6,cream)}x.globalAlpha=1
 }
 rect(b.x,b.y+35,b.w,b.h-35,b.body); rect(b.x-8,b.y+25,b.w+16,18,"#fff");
 x.fillStyle=b.roof;x.beginPath();x.moveTo(b.x-15,b.y+40);x.lineTo(b.x+b.w/2,b.y-10);x.lineTo(b.x+b.w+15,b.y+40);x.fill();
 drawIcicles(b);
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
 let bob=floating()?Math.sin(now()/180)*1.5-3:0,px=player.x,py=player.y+bob;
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
 x.strokeStyle="#342c2b";x.lineWidth=3;x.beginPath();x.arc(px+17,py-12,7,0,7);x.stroke();x.beginPath();x.moveTo(px+22,py-7);x.lineTo(px+29,py);x.stroke()
}

function drawPivot(){
 let a=pivot.x,b=pivot.y+(floating()?-3:0)+Math.sin(now()/100)*1.5;
 if(now()<joy)b-=Math.abs(Math.sin(now()/120))*12;
 if(now()<feed)b+=4;
 const fur="#ecae60",dark="#ae632e";
 dot(a-15,b-5+Math.sin(now()/75)*5,6,fur);
 for(let j of [-7,6]){rect(a+j-3,b+4,7,10,dark);rect(a+j-3,b+10,7,4,fur)}
 dot(a,b,11,fur);rect(a-3,b,22,5,berry);dot(a+8,b+5,4,gold);
 for(let j of [-1,1]){dot(a+8+j*12,b-9,7,dark);dot(a+8+j*13,b-5,6,dark)}
 dot(a+8,b-11,13,fur);
 for(let i=0;i<5;i++)dot(a-1+i*4.5,b-19-Math.sin(i*.8)*3,5,"#ffd48a");
 for(let j of [-1,1]){dot(a+8+j*6,b-11,3,ink);dot(a+9+j*6,b-12,1,"white")}
 dot(a+8,b-5,7,cream);dot(a+8,b-7,3,ink);rect(a+6,b-2,4,4,"#f47989");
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
 else if([0,1,2,3].some(k=>!state.cleared.has(k)))line="Psst... use your highlighter on the suspect chart.";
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
 for(let r=0;150+r*T<H;r++)for(let q=0;q*T<W;q++){const tx=q*T,ty=150+r*T;rect(tx,ty,T,T,(r+q)%2?"#b8743a":"#a8652f");rect(tx+3,ty+3,T-6,2,"#f3e6d0");rect(tx+3,ty+T-5,T-6,2,"#f3e6d0")}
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
  drawSky();drawGround();
 tracks.forEach(({a,b,t},i)=>{if(now()-t<3500)rect(a+(i%2?4:-6),b+17,5,7,"#a3c6df")});drawBreakArea();label("Kitchen →",813,492);label("Kitchen →",1430,490);buildings.forEach(drawBuilding);
  for(let i=0;i<7;i++){txt("∞",300+i*55,485,22,"#9a572e")}
  // draw trees, hoops, people, Pivot and the ball in depth order so walking behind a tree looks right
  const items=[...trees.map(t=>({y:t.y+70*t.s,d:()=>drawTree(t)})),...hoops.map(h=>({y:court.y+court.h/2+20,d:()=>drawHoop(h)})),
   {y:ball.y,d:drawBall},{y:npc.y+17,d:()=>{drawElf(npc.x,npc.y);label("Cupcake",npc.x,npc.y-46)}},{y:santa.y+16,d:drawSanta},
   {y:player.y+20,d:drawPlayer},{y:pivot.y+14,d:drawPivot}];
  items.sort((a,b)=>a.y-b.y).forEach(i=>i.d());
  drawClues();
  snow.forEach(f=>{const sx=f.x+Math.sin(now()/1400+f.ph)*6;x.globalAlpha=f.a;rect(sx,f.y,f.s,f.s,"#fff");x.globalAlpha=1;f.y+=f.v;if(f.y>H){f.y=-4;f.x=Math.random()*VW}});
 } else {const room=interiors[state.scene];drawRoomShell(room);room.draw();txt(state.scene.toUpperCase(),W/2,186,14,"#fff6b7","center");
  drawClues();drawTrap();drawCollarGlow();drawPlayer();drawPivot()}
}

// ---------- update / input ----------
function draw(){
 paintWorld();
 if(state.final)for(let i=0;i<70;i++)rect(cam.x+i*73%W,cam.y+(now()/6+i*109)%H,5,9,[berry,gold,"#8cffb6"][i%3])
}
function nearClue(){return clues.find(q=>q.scene===state.scene&&!state.clues.includes(q.id)&&dist(q.x,q.y)<48)}
function setPrompt(t){let p=$("#prompt");p.textContent=t;p.style.display=t?"block":"none"}
let lastBark=0;
function move(dx,dy){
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
function zoom(){return c.clientWidth&&c.clientWidth<700?1.6:1}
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
function update(){
 for(const id of ["#mapBtn","#bagBtn","#chartBtn","#shopBtn"])$(id).disabled=state.dialogue||anyModal()||state.final;
 if(!state.dialogue&&!anyModal()){
  let dx=(keys.ArrowRight||keys.d?1:0)-(keys.ArrowLeft||keys.a?1:0),dy=(keys.ArrowDown||keys.s?1:0)-(keys.ArrowUp||keys.w?1:0);
  if(dx||dy){walkTarget=null;move(dx,dy)}
  else if(walkTarget)walkStep();
 }
 updatePivot();if(state.scene==="village")updateBall();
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
 setPrompt(p);
 const z=zoom(),ww=worldW();cam.x=Math.max(0,Math.min(ww-W/z,player.x-W/z/2));cam.y=z>1?Math.max(0,Math.min(H-H/z,player.y-H/z/2)):0;
 x.setTransform(z,0,0,z,-cam.x*z,-cam.y*z);draw();
 if(walkTarget){x.globalAlpha=.6;x.strokeStyle="#ffe75d";x.lineWidth=2;x.beginPath();x.arc(walkTarget.x,walkTarget.y+14,8,0,7);x.stroke();x.globalAlpha=1}
 x.setTransform(1,0,0,1,0,0);requestAnimationFrame(update)
}
function anyModal(){return quiz.open|| $("#choices").open|| !$("#bagPanel").classList.contains("hidden")||!$("#chartPanel").classList.contains("hidden")||!$("#evidencePanel").classList.contains("hidden")||!$("#endingPanel").classList.contains("hidden")}
const intro=[
 ["Cupcake Jingles","Detective! Someone stole our energy cookies. Without them, the elves are falling behind!"],
 ["Detective","Tell me everything you know."],
 ["Cupcake Jingles","I know the whole story... which probably sounds suspicious! Please find the real culprit."],
 ["Scarlet Sugarplum","I saw a reindeer shepherd feeding the reindeer cookies."],
 ["Santa","Hmm. Scarlet Sugarplum is our ONLY reindeer shepherd."],
 ["Detective","That story doesn't fit. Time to search for clues!"]
];
function dialogue(lines,done){state.dialogue=true;let i=0;const show=()=>{let [a,b]=lines[i];$("#speaker").textContent=a;$("#speech").textContent=b;$("#portrait").textContent=a.endsWith("collar")?"🔔":a==="Santa"?"🎅":a==="Detective"?"☃️":a==="Pivot"?"🐶":"🧝";$("#dialogue").classList.remove("hidden")};$("#nextDialogue").onclick=()=>{i++;if(i>=lines.length){$("#dialogue").classList.add("hidden");state.dialogue=false;done&&done()}else show()};show()}
function startedMission(){$("#mission").textContent="Search inside the buildings for four sparkling clues. Pivot can detect traps."}
function action(){
 if(state.dialogue){$("#nextDialogue").click();return}
 if(anyModal())return;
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
const innocentsCleared=()=>[0,1,2,3].filter(k=>state.cleared.has(k)).length;
function missionAfterClue(){$("#mission").textContent=state.clues.length<4?"Open the chart and clear suspects who don't match. Then find the next clue.":innocentsCleared()<4?"All clues found! Use the highlighter to clear the four other elves, then see Santa.":"Chart complete! Take the evidence to Santa."}
function finishCollect(q){joy=now()+1200;fetchUntil=joy;chime();
 state.clues.push(q.id);toast(`CLUE FOUND: ${q.name}`);$("#clueCount").textContent=`${state.clues.length}/4`;
 missionAfterClue();renderBag();renderChart();save();
}
function toast(t){let e=$("#toast");e.textContent=t;e.classList.add("show");clearTimeout(toast.t);toast.t=setTimeout(()=>e.classList.remove("show"),2600)}
function renderBag(){
 $("#starCount").textContent="★ "+stars+" to spend • "+earned+" earned";
 let h=state.clues.length?state.clues.map(id=>{let q=clues.find(c=>c.id===id);return `<div class="clueCard"><strong>✦ ${q.name}</strong><br>${q.detail}</div>`}).join(""):"<p>Your bag is empty. Find sparkling clues!</p>";
 $("#bagContents").innerHTML=h
}
function renderChart(){
 let html='<div class="chartGrid">'+suspects.map((s,i)=>`<div class="suspect ${state.cleared.has(i)?"cleared":""}" data-i="${i}"><svg width="54" height="62" viewBox="0 0 40 48" shape-rendering="crispEdges"><path fill="${s.fabric==="Green"?pine:berry}" d="M10 28h20l5 13H5Z"/><path fill="${s.hair==="Yellow"?gold:"#8b5037"}" d="M7 15h26v${13+i}H7Z"/><rect x="11" y="16" width="18" height="13" fill="#ffc693"/><path fill="${s.hat==="Green"?pine:s.hat==="Blue"?"#4a95ed":berry}" d="M4 16L${8+i*6} 1 36 16Z"/><path stroke="white" stroke-width="3" d="M5 16h30"/><path stroke="#301e2b" stroke-width="3" d="M16 20v4m8-4v4M9 44h8m6 0h8"/><circle cx="31" cy="44" r="${s.bell==="Yes"?3:0}" fill="gold"/></svg><h3>${s.name}</h3><p>Dress: ${s.fabric}</p><p>Hair: ${s.hair}</p><p>Hat: ${s.hat}</p><p>Shoe bell: ${s.bell}</p>${state.cleared.has(i)?'<div class="stamp">NOT THE CULPRIT</div>':""}</div>`).join("")+"</div>";
 $("#chart").innerHTML=html;$("#chartPanel").classList.toggle("highlightMode",state.highlighter);
 document.querySelectorAll(".suspect").forEach(el=>el.onclick=()=>markSuspect(+el.dataset.i))
}
function validToClear(i){
 let s=suspects[i],found=state.clues;
 return (found.includes("hat")&&s.hat!=="Green")||(found.includes("bell")&&s.bell!=="No")||(found.includes("fabric")&&s.fabric!=="Green")||(found.includes("hair")&&s.hair!=="Yellow");
}
function markSuspect(i){
 if(!state.highlighter)return;
 if(state.cleared.has(i)){state.cleared.delete(i);renderChart();save();missionAfterClue();return}
 if(validToClear(i)){state.cleared.add(i);state.highlighter=false;renderChart();save();missionAfterClue();
  toast(innocentsCleared()===4?"All four other elves cleared! Show Santa the evidence.":`${suspects[i].name}: NOT THE CULPRIT`)}
 else toast("That elf still matches every clue you've found!")
}
function showEvidence(){
 const n=innocentsCleared(),ready=n===4;
 $("#evidence").innerHTML=clues.map(q=>`<div class="evidenceRow">✦ <b>${q.name}</b> — ${q.detail}</div>`).join("")+
  (ready?'<div class="evidenceRow"><b>Only one elf matches all four clues...</b></div>'
        :`<div class="evidenceRow lockedNote"><b>Suspect chart: ${n}/4 other elves cleared.</b> Use the highlighter to mark all four NOT THE CULPRIT before you can stamp. <button id="goChartBtn" class="pixelBtn">🖍 OPEN CHART</button></div>`);
 const b=$("#accuseBtn");b.disabled=!ready;b.textContent=ready?"STAMP THE CULPRIT":`🔒 STAMP THE CULPRIT (${n}/4 cleared)`;
 const g=$("#goChartBtn");if(g)g.onclick=()=>{$("#evidencePanel").classList.add("hidden");renderChart();$("#chartPanel").classList.remove("hidden")};
 $("#evidencePanel").classList.remove("hidden")
}
function finish(){
 if(innocentsCleared()<4){toast("Clear the four other elves on your chart first!");return}
 $("#evidencePanel").classList.add("hidden");toast("BWOMP BWOMP! 🔴 CULPRIT!");state.final=true;chime();
 setTimeout(()=>{let p=$("#endingPanel");p.classList.remove("hidden");if(!p.querySelector(".culpritStamp"))p.insertAdjacentHTML("afterbegin",'<div class="stamp culpritStamp" style="position:relative;inset:auto;display:inline-block;margin:5px">SCARLET SUGARPLUM — CULPRIT</div>')},800)
}

// ---------- save / load (localStorage) ----------
function save(){try{if(state.final)return;localStorage.setItem(SAVE_KEY,JSON.stringify({stars,decor,earned,secret,started:state.started,clues:state.clues,cleared:[...state.cleared],scene:state.scene,returnTo:state.returnTo,px:player.x,py:player.y}))}catch(e){}}
function load(){
 try{const d=JSON.parse(localStorage.getItem(SAVE_KEY)||"null");if(!d)return;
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
document.addEventListener("keydown",e=>{if(quiz.open){
 if(/^\d$/.test(e.key)||["Enter","Backspace"].includes(e.key)){e.preventDefault();if(!e.repeat)solve(e.key)}
 return
 }if(e.key==="Escape"&&!$("#choices").open){document.querySelectorAll(".modal:not(#endingPanel)").forEach(m=>m.classList.add("hidden"));return}if($("#choices").open||anyModal()&&e.target.tagName==="BUTTON")return;const k=keyName(e.key);keys[k]=true;if([" ","e","Enter"].includes(k)){e.preventDefault();action()}if(k.startsWith("Arrow"))e.preventDefault()});
document.addEventListener("keyup",e=>keys[keyName(e.key)]=false);
window.addEventListener("blur",()=>{for(const k in keys)keys[k]=false});
$("#bagBtn").onclick=()=>{renderBag();$("#bagPanel").classList.remove("hidden")};
$("#chartBtn").onclick=()=>{renderChart();$("#chartPanel").classList.remove("hidden")};
document.querySelectorAll(".close").forEach(b=>b.onclick=()=>b.parentElement.classList.add("hidden"));
$("#highlighterBtn").onclick=()=>{state.highlighter=true;renderChart();toast("Highlighter ready! Tap an elf contradicted by a clue.")};
$("#accuseBtn").onclick=finish;$("#restartBtn").onclick=()=>{clearSave();location.reload()};$("#actionBtn").addEventListener("pointerdown",e=>{e.preventDefault();const b=e.currentTarget;b.classList.add("down");setTimeout(()=>b.classList.remove("down"),150);action()});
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
let batch="",stage="",flight=0,secret=false,feed=0,treat="",joy=0,colour="#fff",music=false,sound=true,audio;
const cream="#fff4d5",berry="#c73551",pine="#167762",ink="#322238",gold="#ffd05a";
function note(hz,delay=0,ambient=false){
 if(!(ambient?music:sound)||!window.AudioContext)return;
 audio??=new AudioContext();
 const o=audio.createOscillator(),g=audio.createGain(),t=audio.currentTime+delay;
 o.frequency.value=hz;o.connect(g);g.connect(audio.destination);
 g.gain.setValueAtTime(ambient?.025:.065,t);g.gain.exponentialRampToValueAtTime(.0001,t+.55);o.start(t);o.stop(t+.6);
}
function chime(){[523,659,784,1047].forEach((f,i)=>note(f,i*.095))}
let beat=0;
setInterval(()=>{if(music&&!document.hidden)note([392,523,659,587,523,392,440,494,523,659,784,659,587,494,440,392][beat++%16],0,true)},480);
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
 if(i===3){menu("Pivot’s treats",["Dog food • free","Doggy donut • shop"],(v,j)=>{if(j){shop();return}treat="Dog food";feed=now()+2600;joy=now()+900;chime()});return}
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
$("#mapBtn").onclick=()=>menu("Village • choose a door",["Cupcake & Santa",...buildings.map(b=>b.name),"Picnic & court","Sound effects "+(sound?"✓":"–"),"Music "+(music?"✓":"–")],(_,i)=>{
 if(i===8){sound=!sound;note(520);return}if(i===9){music=!music;return}
 walkTarget=null;state.returnTo=i===0?{x:390,y:275}:i===7?{x:1130,y:320}:{x:buildings[i-1].doorX+17,y:buildings[i-1].y+buildings[i-1].h+16};
 exitBuilding();toast("Walk up to enter • tap a door to go inside")
});

// Earn one star per successful doorway challenge. A resumed room is already unlocked.
let stars=0,decor=0,earned=0,question=null,entry="",lastSum="";
const themes={
 "Christmas Kitchen":["gnomes","gingerbread cookies"],"Santa's Workshop":["elves","toy trains"],
 Bedchamber:["elves","Christmas stockings"],Library:["librarians","Christmas books"],
 Lockers:["elves","striped candy canes"],Stable:["reindeer","silver bells"]
};
function problem(room){
 const [who,what]=themes[room],pick=(a,b)=>a+Math.floor(Math.random()*(b-a+1));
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
 pauseWalk();
 let q=problem(b.name);
 for(let i=0;i<8&&q.equation===lastSum;i++)q=problem(b.name);
 lastSum=q.equation;question={...q,b};entry="";
 $("#roomName").textContent=b.name+"  •  ★ +1";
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
 const b=question.b;question=null;quiz.close();pauseWalk();stars++;earned++;wallet();
 openRoom(b);joy=now()+1300;chime();toast("★ +1 golden star! Welcome to "+b.name)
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
function shop(){
 pauseWalk();
 menu("Star shop • ★ "+stars,["Doggy donut • ★ 1",...ornaments.map((v,i)=>v+(decor&(1<<i)?" ✓":" • ★ 2"))],(_,i)=>{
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

load();wallet();renderBag();renderChart();update();
})();
