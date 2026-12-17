const $=id=>document.getElementById(id),cv=$('c'),sleep=ms=>new Promise(r=>setTimeout(r,ms));
const store={get(k,d){try{return JSON.parse(localStorage.getItem(k))??d}catch(e){return d}},set(k,v){try{localStorage.setItem(k,JSON.stringify(v))}catch(e){}}};
const MODES=[
 {n:'EASY',h:5,s:.62,d:'5 hearts and slow frogs. Relax and enjoy.'},
 {n:'NORMAL',h:3,s:.46,d:'3 hearts. The classic game.'},
 {n:'HARD',h:2,s:.34,d:'2 hearts and fast frogs.'},
 {n:'TIMED',h:3,s:.46,timed:1,d:'Beat the clock on every level.'},
 {n:'NIGHT',h:3,s:.46,dark:1,d:'The meadow is dark. Follow the glow.'}];
let unlocked=Math.min(LEVELS_N-1,store.get('ff-unlocked',0)),mode=Math.min(MODES.length-1,store.get('ff-mode',1)),sound=true,ac;
/* ---------- sound ---------- */
function beep(f,d=.08,when=0,type='square'){if(!sound)return;try{ac=ac||new(window.AudioContext||window.webkitAudioContext)();ac.resume();const o=ac.createOscillator(),v=ac.createGain(),s=ac.currentTime+when;o.type=type;o.frequency.value=f;v.gain.setValueAtTime(.05,s);v.gain.exponentialRampToValueAtTime(.001,s+d);o.connect(v).connect(ac.destination);o.start(s);o.stop(s+d)}catch(e){}}
const jingle=n=>n.forEach((f,i)=>beep(f,.14,i*.11));

/* ---------- multiplayer: everyone publishes one small state object ---------- */
let net=null,others=[],code='';
const myId=Math.random().toString(36).slice(2,8);
async function roomTransport(name,onList,onDown){
 const room=await window.claude.use('room');if(!room)return peerTransport(name,onList,onDown);
 const r=await room.join('ff-'+name.toLowerCase());
 r.onPeers(c=>onList(c.peers.filter(p=>!p.sameTab&&p.presence.id).map(p=>p.presence)),()=>onDown('Connection lost.'));
 return{send:s=>r.presence(s).catch(()=>{}),leave:()=>r.leave().catch(()=>{})}}
const loadPeer=()=>window.Peer?Promise.resolve():new Promise((ok,no)=>{const s=document.createElement('script');s.src='https://cdn.jsdelivr.net/npm/peerjs@1.5.4/dist/peerjs.min.js';s.onload=ok;s.onerror=()=>no(Error('Could not load the online service.'));document.head.append(s)});
async function peerTransport(name,onList,onDown){
 await loadPeer();const hostId='fireflyrescue-sk-'+name.toLowerCase();
 const open=id=>new Promise((ok,no)=>{const p=id?new Peer(id):new Peer(),tm=setTimeout(()=>{p.destroy();no(Error('Timed out. Check your internet.'))},12000);p.on('open',()=>{clearTimeout(tm);ok(p)});p.on('error',e=>{clearTimeout(tm);p.destroy();no(e)})});
 let peer,mine={};
 try{peer=await open(hostId);
  const guests=new Map();
  const relay=()=>{onList([...guests.values()].filter(Boolean));for(const c of guests.keys())if(c.open)c.send([mine,...[...guests].filter(([k,v])=>k!==c&&v).map(e=>e[1])])};
  peer.on('connection',c=>{if(guests.size>=3){c.on('open',()=>c.close());return}guests.set(c,null);c.on('data',d=>{guests.set(c,d);relay()});c.on('close',()=>{guests.delete(c);relay()})});
  return{send:s=>{mine=s;relay()},leave:()=>peer.destroy()}
 }catch(e){if(e.type!=='unavailable-id')throw e}
 peer=await open();const c=peer.connect(hostId);
 await new Promise((ok,no)=>{const tm=setTimeout(()=>{peer.destroy();no(Error('Could not reach your friend. Try again.'))},12000);c.on('open',()=>{clearTimeout(tm);ok()})});
 c.on('data',l=>{if(Array.isArray(l))onList(l)});c.on('close',()=>onDown('The host left. Join the code again.'));
 return{send:s=>{if(c.open)c.send(s)},leave:()=>peer.destroy()}}

/* ---------- game state ---------- */
let level=0,round=0,state='menu',map,flies,frogDefs,me,home,start,hearts,total,safe=0,clock=0,t=0,last=0,held=[],queued=null,got=new Set(),introT=9,tleft=0,limit=0,lastS=-1,tid=0;
const actor=(x,y)=>({x,y,px:x,py:y,m:1,face:0,dur:.16});
const int=(v,a,b)=>Number.isInteger(v)&&v>=a&&v<=b;
const stepNow=()=>Math.max(.26,MODES[mode].s-level*.003);
const frogAt=f=>frogPos(f,clock,stepNow());
/* where does a move end? tunnels carry you through the wall to the far side */
function dest(x,y,dx,dy){const nx=x+dx,ny=y+dy,c=map[ny]?.[nx];if(c===undefined||c==='#')return null;
 if(c==='T'){const bx=nx+dx,by=ny+dy,b=map[by]?.[bx];return b&&b!=='#'&&b!=='T'?[bx,by,2]:null}return[nx,ny,1]}
function load(n){level=n;map=getLevel(n)[1];flies=[];got=new Set();clock=0;introT=9;
 map.forEach((row,y)=>[...row].forEach((c,x)=>{if(c==='F')flies.push({x,y});if(c==='P'){start={x,y};me=actor(x,y)}if(c==='H')home={x,y}}));
 frogDefs=makeFrogs(map);total=flies.length;hearts=MODES[mode].h;limit=Math.round(40+total*7);tleft=limit;safe=2;held=[];queued=null;lastS=-1;hud()}
function hud(){$('lv').textContent=`LEVEL ${level+1}/${LEVELS_N}`;$('ff').textContent=`FLIES ${got.size}/${total}`;$('hearts').textContent='♥'.repeat(Math.max(hearts,0));if(!MODES[mode].timed)$('tm').textContent='';netLabel()}
function netLabel(){$('net').textContent=(net?`ROOM ${code} · ${others.length+1} PLAYER${others.length?'S':''}${others.length?'':' · WAITING FOR FRIEND'}`:'SOLO')+' · '+MODES[mode].n}
const myState=()=>({id:myId,x:me.x,y:me.y,r:round,lv:level,got:[...got],c:Math.round(clock*10)/10,won:state==='win',md:mode,in:state==='play'||state==='win'});
function push(){if(net)net.send(myState())}
setInterval(push,400);
function onList(list){
 others=list.filter(p=>p&&typeof p.id==='string'&&p.id!==myId&&int(p.x,0,10)&&int(p.y,0,10)&&int(p.r,0,1e6)&&int(p.lv,0,LEVELS_N-1)&&Array.isArray(p.got)).slice(0,3);
 netLabel();
 const lead=others.reduce((a,p)=>!a||p.r>a.r||(p.r===a.r&&p.lv>a.lv)?p:a,null);
 if(lead&&(lead.r>round||(lead.r===round&&lead.lv>level))){round=lead.r;if(int(lead.md,0,MODES.length-1))mode=lead.md;else if(lead.md===0)mode=0;goLevel(lead.lv,Number.isFinite(lead.c)?lead.c:null)}
 if(state!=='play'&&state!=='win')return;
 for(const p of others){if(p.r!==round||p.lv!==level)continue;
  for(const i of p.got)if(int(i,0,total-1)&&!got.has(i)){got.add(i);beep(880);hud()}
  if(state==='play'&&p.c>clock+.4&&p.c<clock+3600)clock=p.c;
  if(p.won===true&&state==='play'&&got.size===total)win()}}

/* ---------- screens and transitions ---------- */
function panel(title,text,buttons){const p=$('panel');p.hidden=false;p.textContent='';
 const h=document.createElement('h2'),q=document.createElement('p'),row=document.createElement('div');h.textContent=title;q.textContent=text;row.className='row';p.append(h,q,row);
 for(const[label,fn,alt]of buttons){const b=document.createElement('button');b.textContent=label;if(alt)b.className='alt';b.onclick=()=>{beep(520);fn()};row.append(b)}return p}
const hide=()=>$('panel').hidden=true;
function tipFor(n){const m=getLevel(n)[1].join('');
 if(n===0)return'Catch every firefly, then enter the lantern house.';
 if(n===1)return'Frogs hop back and forth. Wait, then slip past.';
 if(m.includes('T')&&!store.get('ff-tun',0)){store.set('ff-tun',1);return'Glowing holes in walls are tunnels. Walk in and come out the other side.'}
 return MODES[mode].d}
/* iris wipe closes, the next island is built under the title card, then the wipe opens and the island rises */
async function goLevel(n,syncClock=null){const id=++tid,w=$('wipe');state='trans';hide();level=n;push();
 w.querySelector('.t1').textContent='LEVEL '+(n+1);w.querySelector('.t2').textContent=getLevel(n)[0].toUpperCase();w.querySelector('.t3').textContent=tipFor(n);
 w.classList.add('on');jingle([392,523]);await sleep(560);if(id!==tid)return;
 load(n);introT=-.9;if(syncClock!==null)clock=syncClock;await sleep(900);if(id!==tid)return;
 w.classList.remove('on');beep(660,.1);await sleep(500);if(id!==tid)return;
 state='play';safe=2;push()}
function begin(n){round++;goLevel(n)}
function leaveRoom(){if(net)net.leave();net=null;others=[];code='';round=0;netLabel()}
function menu(){tid++;$('wipe').classList.remove('on');leaveRoom();state='menu';load(Math.min(unlocked,LEVELS_N-1));
 panel('Bring the fireflies home',`${MODES[mode].n} MODE: ${MODES[mode].d}`,[[unlocked?'CONTINUE LV '+(unlocked+1):'PLAY SOLO',()=>begin(unlocked)],['LEVELS',levelSelect],['PLAY WITH FRIENDS',lobby],['MODE: '+MODES[mode].n,()=>{mode=(mode+1)%MODES.length;store.set('ff-mode',mode);menu()},1]])}
function levelSelect(){const p=panel('Choose a level',`${unlocked+1} of ${LEVELS_N} unlocked`,[['BACK',menu,1]]),g=document.createElement('div');g.id='grid';
 for(let i=0;i<LEVELS_N;i++){const b=document.createElement('button');b.textContent=i+1;b.disabled=i>unlocked;if(i===unlocked)b.className='cur';b.onclick=()=>{beep(520);begin(i)};g.append(b)}
 p.insertBefore(g,p.querySelector('.row'))}
function lobby(msg){const p=panel('Play with friends',typeof msg==='string'?msg:'Make up a code, or type your friend\'s code. Same code = same game. Up to 4 players.',[]);
 const inp=document.createElement('input');inp.maxLength=8;inp.placeholder='CODE';inp.setAttribute('aria-label','Room code');inp.id='code';
 const row=p.querySelector('.row'),mk=(l,fn,alt)=>{const b=document.createElement('button');b.textContent=l;if(alt)b.className='alt';b.onclick=fn;row.append(b)};
 row.append(inp);mk('JOIN',()=>join(inp.value));mk('NEW CODE',()=>{inp.value=Array.from({length:5},()=>'ABCDEFGHJKLMNPQRSTUVWXYZ23456789'[Math.random()*32|0]).join('')},1);mk('BACK',menu,1);
 inp.onkeydown=e=>{if(e.key==='Enter')join(inp.value)}}
function roomPanel(){const chg=d=>()=>{load((level+d+LEVELS_N)%LEVELS_N);push();roomPanel()};
 panel('Room '+code,`Share this code with your friends. Starting at level ${level+1}. Press START when everyone is in.`,[['LV -',chg(-1),1],['LV +',chg(1),1],['START',()=>begin(level)],['LEAVE',menu,1]])}
let joining=0;
async function join(raw){const c=raw.trim().toUpperCase().replace(/[^A-Z0-9]/g,'');if(c.length<3)return lobby('The code needs at least 3 letters or numbers.');
 const job=++joining;panel('Connecting…','Joining room '+c,[['CANCEL',()=>{joining++;menu()},1]]);
 const down=m=>{if(job!==joining)return;leaveRoom();state='menu';lobby(m)};
 try{const make=window.claude?.use?roomTransport:peerTransport;
  const n=await make(c,l=>{if(job===joining)onList(l)},down);
  if(job!==joining)return n.leave();
  net=n;code=c;netLabel();round=0;load(0);state='wait';push();roomPanel()
 }catch(e){if(job===joining)lobby(e.message||'Could not connect. Try again.')}}
function win(){state='win';jingle([523,659,784,1047]);const last=level===LEVELS_N-1,next=last?0:level+1;
 if(!net){unlocked=Math.max(unlocked,Math.min(level+1,LEVELS_N-1));store.set('ff-unlocked',unlocked)}push();
 panel(last?'You saved them all!':'Level clear!',last?'All 100 levels done. The whole meadow is glowing. You are Firefly Champions.':`${total} fireflies are safe at home.`,[[last?'PLAY AGAIN':'NEXT LEVEL',()=>begin(next)],['MENU',menu,1]])}
function hurt(){hearts--;beep(130,.3,0,'sawtooth');me=actor(start.x,start.y);safe=2.5;held=[];queued=null;tleft=limit;
 if(hearts<=0){hearts=MODES[mode].h;if(!net){hud();state='over';panel('Ribbit! Try again','The frogs won this round. You can do it.',[['RETRY',()=>begin(level)],['MENU',menu,1]]);return}}
 hud();push()}

function update(dt){
 clock+=dt;safe=Math.max(0,safe-dt);me.m=Math.min(1,me.m+dt/me.dur);
 if(MODES[mode].timed){tleft-=dt;const s=Math.max(0,Math.ceil(tleft));if(s!==lastS){lastS=s;$('tm').textContent='TIME '+s}
  if(tleft<=0){beep(200,.4,0,'sawtooth');return hurt()}}
 const d=queued||held[held.length-1];
 if(me.m>=1&&d){queued=null;me.face=Math.atan2(d[0],d[1]);const r=dest(me.x,me.y,d[0],d[1]);
  if(r){me.px=me.x;me.py=me.y;me.x=r[0];me.y=r[1];me.m=0;me.dur=r[2]===2?.34:.16;if(r[2]===2){beep(300,.2,0,'triangle');beep(450,.2,.16,'triangle')}push()}}
 const i=flies.findIndex((f,i)=>!got.has(i)&&f.x===me.x&&f.y===me.y);
 if(i>=0&&me.m>.5){got.add(i);beep(880);beep(1320,.1,.07);hud();push()}
 const mx=me.px+(me.x-me.px)*me.m,my=me.py+(me.y-me.py)*me.m;
 if(!safe&&frogDefs.some(f=>{const p=frogAt(f);return Math.hypot(p.x-mx,p.y-my)<.6}))return hurt();
 if(got.size===total&&me.x===home.x&&me.y===home.y&&me.m>=1)win()}

/* ---------- tiny WebGL renderer ---------- */
const gl=cv.getContext('webgl',{antialias:false});
function sh(type,s){const o=gl.createShader(type);gl.shaderSource(o,s);gl.compileShader(o);if(!gl.getShaderParameter(o,gl.COMPILE_STATUS))throw Error(gl.getShaderInfoLog(o));return o}
let U={},buf;
if(gl){const pr=gl.createProgram();
 gl.attachShader(pr,sh(gl.VERTEX_SHADER,`attribute vec3 p,n;uniform mat4 vp;uniform vec3 at,sz;uniform float rot;varying vec3 w,nn;
 void main(){float c=cos(rot),s=sin(rot);mat3 R=mat3(c,0.,-s, 0.,1.,0., s,0.,c);w=R*(p*sz)+at;nn=R*n;gl_Position=vp*vec4(w,1.);}`));
 gl.attachShader(pr,sh(gl.FRAGMENT_SHADER,`precision mediump float;varying vec3 w,nn;uniform vec3 col;uniform float glow,alpha,amb,rad;uniform vec3 lamp[8];
 void main(){vec3 N=normalize(nn);float d=max(dot(N,normalize(vec3(-.4,.9,.5))),0.);vec3 c=col*(vec3(.34,.38,.62)+d*vec3(.62,.62,.58))*amb;
 for(int i=0;i<8;i++){vec3 L=lamp[i]-w;float r=length(L);c+=col*vec3(1.,.82,.3)*max(0.,1.-r/rad)*(.35+.65*max(dot(N,L/r),0.))*.8;}
 gl_FragColor=vec4(mix(c,col,glow),alpha);}`));
 gl.linkProgram(pr);gl.useProgram(pr);
 const v=[];for(let a=0;a<3;a++)for(const s of[-1,1]){const n=[0,0,0];n[a]=s;const q=(i,j)=>{const p=[0,0,0];p[a]=s*.5;p[(a+1)%3]=i*.5;p[(a+2)%3]=j*.5;v.push(...p,...n)};
  for(const[i,j]of[[-1,-1],[1,-1],[1,1],[-1,-1],[1,1],[-1,1]])q(i,j)}
 buf=gl.createBuffer();gl.bindBuffer(gl.ARRAY_BUFFER,buf);gl.bufferData(gl.ARRAY_BUFFER,new Float32Array(v),gl.STATIC_DRAW);
 ['p','n'].forEach((k,i)=>{const l=gl.getAttribLocation(pr,k);gl.enableVertexAttribArray(l);gl.vertexAttribPointer(l,3,gl.FLOAT,false,24,i*12)});
 for(const k of['vp','at','sz','rot','col','glow','alpha','lamp','amb','rad'])U[k]=gl.getUniformLocation(pr,k);
 gl.enable(gl.DEPTH_TEST);gl.blendFunc(gl.SRC_ALPHA,gl.ONE_MINUS_SRC_ALPHA)}
const rgb=h=>[1,3,5].map(i=>parseInt(h.slice(i,i+2),16)/255);
function box(x,y,z,sx,sy,sz,c,glow=0,rot=0,alpha=1){gl.uniform3f(U.at,x,y,z);gl.uniform3f(U.sz,sx,sy,sz);gl.uniform3fv(U.col,rgb(c));gl.uniform1f(U.glow,glow);gl.uniform1f(U.rot,rot);gl.uniform1f(U.alpha,alpha);gl.drawArrays(gl.TRIANGLES,0,36)}
function part(X,Y,Z,r,x,y,z,sx,sy,sz,c,glow){const C=Math.cos(r),S=Math.sin(r);box(X+x*C+z*S,Y+y,Z-x*S+z*C,sx,sy,sz,c,glow,r)}
function camera(){
 const eye=[0,15.5,11.2],f=eye.map(v=>-v/Math.hypot(...eye)),r=[1,0,0],u=[0,-f[2],f[1]],k=1/Math.tan(.32),n=1,far=60,
 dot=(a,b)=>a[0]*b[0]+a[1]*b[1]+a[2]*b[2],view=[r[0],u[0],-f[0],0,r[1],u[1],-f[1],0,r[2],u[2],-f[2],0,-dot(r,eye),-dot(u,eye),dot(f,eye),1],
 proj=[k,0,0,0,0,k,0,0,0,0,-(far+n)/(far-n),-1,0,0,-2*far*n/(far-n),0],m=[];
 for(let c=0;c<4;c++)for(let q=0;q<4;q++){let s=0;for(let i=0;i<4;i++)s+=proj[i*4+q]*view[c*4+i];m[c*4+q]=s}return m}
const COATS=[['#5aa9ff','#ff6f7d'],['#ff9f45','#7b5cff'],['#e86bd6','#ffe45e'],['#35d0ba','#f4f1ff']];
const coat=id=>{const ids=[myId,...others.map(o=>o.id)].sort();return COATS[ids.indexOf(id)%4]};
function kid(x,z,face,walk,[body,hat]){const y=Math.abs(Math.sin(walk*Math.PI))*.14,X=x-5,Z=z-5;
 box(X,.02,Z,.6,.02,.6,'#05081c',1,0,.45);
 for(const s of[-1,1]){part(X,y,Z,face,s*.13,.12,0,.14,.22,.18,'#2b2f55');part(X,y,Z,face,s*.29,.4,0,.1,.28,.14,body)}
 part(X,y,Z,face,0,.4,0,.44,.38,.3,body);part(X,y,Z,face,0,.78,0,.44,.38,.4,'#ffd2a8');
 for(const s of[-1,1])part(X,y,Z,face,s*.11,.8,.205,.08,.1,.02,'#141a3a',1);
 part(X,y,Z,face,0,1.02,0,.52,.14,.48,hat);part(X,y,Z,face,0,1.13,-.02,.32,.14,.3,hat)}
function frog(f){const p=frogAt(f),X=p.x-5,Z=p.y-5,y=p.hop*.45,r=p.face;
 box(X,.02,Z,.66,.02,.66,'#05081c',1,0,.4);
 part(X,y,Z,r,0,.24,0,.62,.34,.56,'#7ddc45');part(X,y,Z,r,0,.17,.2,.5,.16,.2,'#d9f7a0');
 for(const s of[-1,1]){part(X,y,Z,r,s*.34,.1,-.14,.18,.16,.34,'#4d9a2a');part(X,y,Z,r,s*.24,.08,.27,.14,.12,.18,'#4d9a2a');
  part(X,y,Z,r,s*.18,.49,.14,.2,.2,.2,'#8be04e');part(X,y,Z,r,s*.18,.5,.245,.12,.12,.02,'#ffffff',1);part(X,y,Z,r,s*.18,.5,.262,.05,.07,.02,'#141a3a',1)}}
const rnd=(a,b)=>{const s=Math.sin(a*12.9+b*78.2)*43758.5;return s-Math.floor(s)};
const inHole=(x,y)=>map[Math.round(y)]?.[Math.round(x)]==='T';
const rise=(x,y)=>{const p=Math.min(1,Math.max(0,introT/1.2*1.6-(x+y)*.05));return-(1-p*p*(3-2*p))*7};
function draw(){if(!gl)return;
 const size=Math.min(640,Math.round(cv.clientWidth*(window.devicePixelRatio||1)));if(cv.width!==size){cv.width=cv.height=size}
 gl.viewport(0,0,cv.width,cv.height);gl.clearColor(.05,.07,.19,1);gl.clear(gl.COLOR_BUFFER_BIT|gl.DEPTH_BUFFER_BIT);
 gl.uniformMatrix4fv(U.vp,false,camera());
 const dark=!!MODES[mode].dark,ready=introT>.85,mx=me.px+(me.x-me.px)*me.m,my=me.py+(me.y-me.py)*me.m;
 gl.uniform1f(U.amb,dark?.3:1);gl.uniform1f(U.rad,dark?3.4:2.4);
 const live=flies.map((f,i)=>got.has(i)?null:[f.x-5+Math.sin(t*1.7+i*2)*.12,.65+Math.sin(t*3+i)*.14,f.y-5+Math.cos(t*1.3+i)*.12]).filter(Boolean);
 const open=got.size===total,lamps=[...(dark?[[mx-5,.9,my-5]]:[]),...live,...(open?[[home.x-5,1,home.y-4.4]]:[])].slice(0,8);while(lamps.length<8)lamps.push([0,-99,0]);
 gl.uniform3fv(U.lamp,lamps.flat());gl.disable(gl.BLEND);
 const g0=rise(0,0);
 box(0,-.9+g0,0,40,.1,40,'#16345c');
 box(0,-.5+g0,0,11.6,.7,11.6,'#6b4a35');
 map.forEach((row,y)=>[...row].forEach((c,x)=>{const X=x-5,Z=y-5,q=rnd(x,y),dy=rise(x,y);
  box(X,-.08+dy,Z,1,.16,1,(x+y)%2?'#3f8f55':'#479a5c');
  if(c==='#'){const h=.42+q*.16;box(X,h/2+dy,Z,.92,h,.92,'#1f6b4c');box(X+(q-.5)*.2,h+.12+dy,Z,.62,.26,.62,'#2f8f6b',0,q);
   if(q>.72)box(X+.18,h+.28+dy,Z+.12,.14,.1,.14,q>.86?'#ff8fb1':'#ffd6f0',.6)}
  else if(c==='T'){const hz=!isSolid(map,x-1,y)||!isSolid(map,x+1,y);
   box(X,.3+dy,Z,.92,.6,.92,'#5b4a8a');box(X,.66+dy,Z,.7,.12,.7,'#7a63b8',0,q);
   for(const[fx,fz]of hz?[[-1,0],[1,0]]:[[0,-1],[0,1]]){
    box(X+fx*.465,.27+dy,Z+fz*.465,fx?.03:.56,.5,fz?.03:.56,'#ffe45e',1);
    box(X+fx*.478,.25+dy,Z+fz*.478,fx?.03:.38,.4,fz?.03:.38,'#06081a',1)}
   box(X,1+dy+Math.sin(t*3+x)*.06,Z,.14,.14,.14,'#d9b8ff',1,t*2)}
  else if(q>.66){box(X+q*.6-.4,.07+dy,Z+rnd(y,x)*.6-.3,.05,.14,.05,'#7fd27a');if(q>.9)box(X+q*.6-.4,.16+dy,Z+rnd(y,x)*.6-.3,.12,.07,.12,'#f4f1ff',.4)}}));
 for(let i=0;i<22;i++){const a=i/22*6.283,R=7.1+rnd(i,3)*1.4,X=Math.cos(a)*R,Z=Math.sin(a)*R;
  box(X,-.82+g0,Z,.7,.05,.7,'#3aa06a',0,a*3);if(i%3===0){box(X+.2,-.45+g0,Z,.08,.8,.08,'#7fd27a');box(X+.2,.02+g0,Z,.16,.3,.16,'#b8895a')}}
 const hx=home.x-5,hz=home.y-5,hd=rise(home.x,home.y);
 box(hx,.32+hd,hz,.74,.64,.66,'#c99a66');for(let i=0;i<4;i++)box(hx,.69+i*.12+hd,hz,.96-i*.24,.12,.86-i*.08,'#d9515f');
 box(hx,.22+hd,hz+.34,.24,.42,.03,open?'#ffe45e':'#4a3a2a',open?1:0);box(hx+.24,1+hd,hz-.1,.12,.34,.12,'#8a8fa8');
 if(ready){
  for(const f of frogDefs)frog(f);
  for(const o of others)if(o.in&&o.r===round&&o.lv===level){const s=o.show||(o.show=shown.get(o.id)||{x:o.x,y:o.y,face:0,w:0});const dx=o.x-s.x,dy=o.y-s.y,d=Math.hypot(dx,dy);
   if(d>3){s.x=o.x;s.y=o.y}else if(d>.01){const k=Math.min(1,.12/d);s.x+=dx*k;s.y+=dy*k;s.face=Math.atan2(dx,dy);s.w+=.14}else s.w=0;
   shown.set(o.id,s);if(!inHole(s.x,s.y))kid(s.x,s.y,s.face,s.w,coat(o.id))}
  if((state!=='play'||safe<=0||Math.floor(t*10)%2)&&!inHole(mx,my)){kid(mx,my,me.face,me.m<1?me.m:0,coat(myId));
   box(mx-5,1.55+Math.sin(t*4)*.08,my-5,.16,.16,.16,'#ffffff',1,t*2)}}
 gl.enable(gl.BLEND);gl.depthMask(false);
 for(let i=0;i<50;i++){const x=rnd(i,1)*18-9,z=rnd(i,2)*18-9;if(Math.abs(x)>6||Math.abs(z)>6)box(x,-.83+g0,z,.07,.02,.07,'#cfe6ff',1,0,.4+.4*Math.sin(t*2+i))}
 if(ready)live.forEach(([x,y,z],i)=>{box(x,y,z,.16,.16,.16,'#fff6b0',1,t*3);box(x,y,z,.42,.42,.42,'#ffe45e',1,t,.22);
  const w=Math.sin(t*30+i)*.05;for(const s of[-1,1])box(x+s*.13,y+.08+w,z,.14,.03,.1,'#d8f3ff',1,0,.8)});
 gl.depthMask(true)}
const shown=new Map();
function loop(now){const dt=Math.min(.05,(now-last)/1000||0);last=now;t+=dt;if(introT<9)introT+=dt;
 if(state==='play')update(dt);else if(net&&state==='win')clock+=dt;draw();requestAnimationFrame(loop)}

/* ---------- controls ---------- */
const DIRS={u:[0,-1],d:[0,1],l:[-1,0],r:[1,0]},KEYS={ArrowUp:'u',ArrowDown:'d',ArrowLeft:'l',ArrowRight:'r',w:'u',s:'d',a:'l',d:'r'};
const press=k=>{const v=DIRS[k];held=held.filter(h=>h!==v);held.push(v);queued=v},release=k=>{held=held.filter(h=>h!==DIRS[k])};
addEventListener('keydown',e=>{if(e.target.tagName==='INPUT')return;const k=KEYS[e.key];if(k){e.preventDefault();if(!e.repeat)press(k)}});
addEventListener('keyup',e=>{const k=KEYS[e.key];if(k)release(k)});
addEventListener('blur',()=>held=[]);
for(const k in DIRS){const b=$(k);b.onpointerdown=e=>{e.preventDefault();press(k)};b.onpointerup=b.onpointercancel=b.onpointerleave=()=>release(k);b.oncontextmenu=e=>e.preventDefault()}
let sw=null;
cv.onpointerdown=e=>{sw=[e.clientX,e.clientY]};
cv.onpointermove=e=>{if(!sw)return;const dx=e.clientX-sw[0],dy=e.clientY-sw[1];if(Math.hypot(dx,dy)<18)return;held=[DIRS[Math.abs(dx)>Math.abs(dy)?(dx>0?'r':'l'):(dy>0?'d':'u')]];queued=held[0];sw=[e.clientX,e.clientY]};
cv.onpointerup=cv.onpointercancel=()=>{sw=null;held=[]};
$('snd').onclick=()=>{sound=!sound;$('snd').textContent=sound?'SOUND ON':'SOUND OFF'};
$('menu').onclick=()=>{joining++;menu()};
menu();if(!gl)panel('3D not available','This browser could not start 3D graphics. Try another browser.',[]);
requestAnimationFrame(loop);
