const HAND=[
["First Glow",["###########","#P.......F#","#.##.#.##.#","#.........#","#.##.#.##.#","#....F....#","#.##.#.##.#","#.........#","#.##.#.##.#","#F.......H#","###########"]],
["Meet the Frog",["###########","#P...#...F#","#.##.#.##.#","#.#.....#.#","#...###...#","###.....###","#....h....#","#.##.#.##.#","#.#..#..#.#","#F...F..#H#","###########"]],
["Two Hoppers",["###########","#P..F.....#","#.###.###.#","#....h....#","###.###.###","#F.......F#","###.###.###","#....h....#","#.###.###.#","#F.......H#","###########"]],
["Up and Down",["###########","#P..#....F#","#.#.#.###.#","#.#...#v..#","#.###.#.#.#","#...F...#.#","#.#.###.#.#","#.#v#.....#","#.#.#.###.#","#F..#...FH#","###########"]],
["Lily Lanes",["###########","#P.......F#","#.#.#.#.#.#","#F...h....#","#.#.#.#.#.#","#....h....#","#.#.#.#.#.#","#....h...F#","#.#.#.#.#.#","#F.......H#","###########"]],
["The Orchard",["###########","#P...F....#","#.##.#.##.#","#.#v...v#.#","#.#.###.#.#","#F..#H#..F#","#.#.#.#.#.#","#.#.....#.#","#.##.#.##.#","#F...h...F#","###########"]],
["Crossroads",["###########","#P..#F#..F#","#.#.#.#.#.#","#....h....#","##.##v##.##","#F...#...F#","##.##.##.##","#....h....#","#.#.#.#.#.#","#F..#.#..H#","###########"]],
["Frog Choir",["###########","#P.......F#","###.#.#.###","#F..v.v...#","#.#.#.#.#.#","#.#.....#.#","#.#.#.#.#.#","#....h....#","###.#.#.###","#F...h..FH#","###########"]],
["Moonless Night",["###########","#P..#....F#","#.#...##..#","#.###v...##","#...#.##..#","##F...h..F#","#..##.#.#.#","#.#...#v#.#","#.#.#...#.#","#F..#.#..H#","###########"]],
["Grand Lantern",["###########","#P...F...F#","#.#v#.#v#.#","#F...h....#","#.#.#.#.#.#","#....F....#","#.#.#.#.#.#","#....h...F#","#.#.#.#.#.#","#F...h..FH#","###########"]]
];
const LEVELS_N=100,NB=[[1,0],[-1,0],[0,1],[0,-1]];
function mulberry(s){let a=s>>>0;return()=>{a=(a+0x6D2B79F5)>>>0;let t=a;t=Math.imul(t^t>>>15,t|1);t^=t+Math.imul(t^t>>>7,t|61);return((t^t>>>14)>>>0)/4294967296}}
const isSolid=(m,x,y)=>{const c=m[y]?.[x];return c===undefined||c==='#'||c==='T'};
function bfsDist(m,sx,sy){const d=Array.from({length:11},()=>Array(11).fill(-1));d[sy][sx]=0;const q=[[sx,sy]];
 for(let i=0;i<q.length;i++){const[x,y]=q[i];for(const[a,b]of NB){const X=x+a,Y=y+b;if(!isSolid(m,X,Y)&&d[Y][X]<0){d[Y][X]=d[y][x]+1;q.push([X,Y])}}}return d}
/* tunnel = a hole in a one-cell-thick wall; you enter on one side and come out on the other */
function addTunnels(m,count,R){
 for(let k=0;k<count;k++){const d=bfsDist(m,1,1),cand=[];
  for(let y=1;y<10;y++)for(let x=1;x<10;x++){if(m[y][x]!=='#')continue;
   for(const[a,b]of[[1,0],[0,1]]){const ax=x-a,ay=y-b,bx=x+a,by=y+b;
    if(isSolid(m,ax,ay)||isSolid(m,bx,by))continue;
    if(m[y+a]?.[x+b]!=='#'||m[y-a]?.[x-b]!=='#')continue;
    const sc=Math.abs(d[ay][ax]-d[by][bx]);if(d[ay][ax]>=0&&d[by][bx]>=0&&sc>=6)cand.push([sc,x,y])}}
  if(!cand.length)break;cand.sort((p,q)=>q[0]-p[0]);const c=cand[R()*Math.min(4,cand.length)|0];m[c[2]][c[1]]='T'}}
function makeFrogs(m){const out=[];
 m.forEach((row,y)=>[...row].forEach((c,x)=>{if(c!=='h'&&c!=='v')return;const dx=c==='h'?1:0,dy=1-dx;let a=0,b=0;
  while(!isSolid(m,x-dx*(a+1),y-dy*(a+1)))a++;while(!isSolid(m,x+dx*(b+1),y+dy*(b+1)))b++;
  out.push({x:x-dx*a,y:y-dy*a,dx,dy,len:a+b,off:a})}));return out}
function frogPos(f,clock,step){const n=clock/step+f.off,k=Math.floor(n),m=Math.min(1,(n-k)*step/.22),L=f.len||1,
 at=i=>{const p=((i%(2*L))+2*L)%(2*L);return f.len?(p<=L?p:2*L-p):0},a=at(k-1),b=at(k),s=a+(b-a)*m;
 return{x:f.x+f.dx*s,y:f.y+f.dy*s,hop:a!==b&&m<1?Math.sin(m*Math.PI):0,face:Math.atan2(f.dx*(b-a),f.dy*(b-a))}}
function layout(i,R){
 const m=Array.from({length:11},(_,y)=>Array.from({length:11},(_,x)=>x%10===0||y%10===0?'#':'.'));
 if(R()<.5){for(let y=2;y<=8;y+=2)for(let x=2;x<=8;x+=2)m[y][x]='#';
  const dens=.05+.1*Math.min(1,i/70);for(let y=1;y<10;y++)for(let x=1;x<10;x++)if(m[y][x]==='.'&&x+y>4&&R()<dens)m[y][x]='#'}
 else{for(let y=1;y<10;y++)for(let x=1;x<10;x++)m[y][x]='#';m[1][1]='.';const st=[[1,1]];
  while(st.length){const[x,y]=st[st.length-1],o=[];for(const[a,b]of NB){const X=x+2*a,Y=y+2*b;if(X>0&&X<10&&Y>0&&Y<10&&m[Y][X]==='#')o.push([a,b])}
   if(!o.length){st.pop();continue}const[a,b]=o[R()*o.length|0];m[y+b][x+a]='.';m[y+2*b][x+2*a]='.';st.push([x+2*a,y+2*b])}
  for(let n=8+(R()*8|0);n>0;n--){const x=1+(R()*9|0),y=1+(R()*9|0);if((x+y)%2===1)m[y][x]='.'}
  for(let n=2+(R()*2|0);n>0;n--){const px=1+2*(R()*4|0),py=1+2*(R()*4|0);for(let y=py;y<py+3;y++)for(let x=px;x<px+3;x++)m[y][x]='.'}}
 return m}
const WA=['Mossy','Silent','Amber','Hidden','Misty','Golden','Whispering','Sleepy','Starlit','Frosty','Lazy','Windy','Sunny','Quiet','Dusty','Velvet','Crystal','Wild','Gentle','Lucky'],
 WB=['Hollow','Meadow','Pond','Orchard','Glade','Marsh','Thicket','Garden','Creek','Hill','Grove','Lagoon','Path','Burrow','Clearing'];
function genLevel(i){const tn=i<20?1:i<60?1+(i%2):2;
 for(let att=0;att<80;att++){const R=mulberry(i*7919+att*104729+11),m=layout(i,R),d0=bfsDist(m,1,1);
  for(let y=1;y<10;y++)for(let x=1;x<10;x++)if(m[y][x]==='.'&&d0[y][x]<0)m[y][x]='#';
  const cells=[];for(let y=1;y<10;y++)for(let x=1;x<10;x++)if(d0[y][x]>=0)cells.push([x,y]);
  if(cells.length<40)continue;
  let H=cells[0],best=-1;for(const c of cells){const v=d0[c[1]][c[0]]+R()*1.5;if(v>best){best=v;H=c}}
  if(d0[H[1]][H[0]]<10)continue;
  m[1][1]='P';m[H[1]][H[0]]='H';
  const nF=Math.min(10,3+Math.floor(i/14)),fl=[];
  for(let t=0;fl.length<nF&&t<400;t++){const c=cells[R()*cells.length|0];if(m[c[1]][c[0]]!=='.'||d0[c[1]][c[0]]<3)continue;
   if(fl.some(f=>Math.abs(f[0]-c[0])+Math.abs(f[1]-c[1])<3))continue;fl.push(c);m[c[1]][c[0]]='F'}
  if(fl.length<3)continue;
  /* frogs patrol straight runs where every cell has a side pocket, so a player can always step aside */
  const runs=[];for(const[x,y]of cells)for(const[dx,dy]of[[1,0],[0,1]]){if(!isSolid(m,x-dx,y-dy))continue;let L=0;while(!isSolid(m,x+dx*(L+1),y+dy*(L+1)))L++;if(L<2)continue;
   let ok=true;for(let k=0;k<=L;k++){const cx=x+dx*k,cy=y+dy*k;if(isSolid(m,cx+dy,cy+dx)&&isSolid(m,cx-dy,cy-dx)||Math.abs(cx-1)+Math.abs(cy-1)<=2){ok=false;break}}
   if(ok)runs.push({x,y,dx,dy,L})}
  const want=Math.min(8,1+Math.floor((i-10)/12)),cu=new Set(),pu=new Set();let got=0;
  for(let t=0;got<want&&t<300&&runs.length;t++){const r=runs[R()*runs.length|0],cs=[],ps=[];
   for(let k=0;k<=r.L;k++){const cx=r.x+r.dx*k,cy=r.y+r.dy*k;cs.push([cx,cy]);for(const q of[[cx+r.dy,cy+r.dx],[cx-r.dy,cy-r.dx]])if(!isSolid(m,q[0],q[1]))ps.push(q)}
   if(cs.some(c=>cu.has(c+'')||pu.has(c+''))||ps.some(c=>cu.has(c+'')))continue;
   const free=cs.filter(c=>m[c[1]][c[0]]==='.');if(!free.length)continue;
   const c=free[R()*free.length|0];m[c[1]][c[0]]=r.dx?'h':'v';cs.forEach(q=>cu.add(q+''));ps.forEach(q=>pu.add(q+''));got++}
  if(got<(att<50?Math.max(1,Math.ceil(want*.7)):1))continue;
  addTunnels(m,tn,R);
  return[WA[R()*WA.length|0]+' '+WB[R()*WB.length|0],m.map(r=>r.join(''))]}
 throw Error('level '+i)}
const _cache=[];
function getLevel(i){if(_cache[i])return _cache[i];let r;
 if(i<HAND.length){const m=HAND[i][1].map(s=>[...s]);if(i>=2)addTunnels(m,1,mulberry(i*31+5));r=[HAND[i][0],m.map(x=>x.join(''))]}
 else r=genLevel(i);return _cache[i]=r}
