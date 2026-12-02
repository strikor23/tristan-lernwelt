// Aufgaben-Generatoren der Größen-Saga (übernommen aus der ersten App, Zufall jetzt mit Seed).
import { rnd, R, pick, shuf } from '../../core/rng.js';
const NB=' ',TS=' ';
const rnd6=x=>Math.round(x*1e6)/1e6;
const decs=v=>(String(rnd6(v)).split('.')[1]||'').length;
const grp=i=>i.length>=5?i.replace(/\B(?=(\d{3})+(?!\d))/g,TS):i;
function fmt(x){x=rnd6(x);const neg=x<0;x=Math.abs(x);let [i,d]=String(x).split('.');return (neg?'−':'')+grp(i)+(d?','+d:'')}
function fmt2(v){const s=rnd6(v).toFixed(2).split('.');return grp(s[0])+','+s[1]}
const pad2=n=>String(n).padStart(2,'0');
const SYS={
 len:{n:'Längen',units:['mm','cm','dm','m','km'],f:{mm:1,cm:10,dm:100,m:1000,km:1e6},cols:{km:3,m:3,dm:1,cm:1,mm:1}},
 wt:{n:'Gewichte',units:['mg','g','kg','t'],f:{mg:1,g:1e3,kg:1e6,t:1e9},cols:{t:3,kg:3,g:3,mg:3}},
 eur:{n:'Geld',units:['ct','€'],f:{ct:1,'€':100},cols:{'€':4,ct:2}},
 time:{n:'Zeit',units:['s','min','h','d'],f:{s:1,min:60,h:3600,d:86400}}
};
const MIXP={len:[['m','cm'],['km','m'],['cm','mm'],['m','dm'],['dm','cm']],wt:[['t','kg'],['kg','g'],['g','mg']],eur:[['€','ct']],time:[['h','min'],['min','s'],['d','h']]};
function val(sk,base,u){const v=rnd6(base/SYS[sk].f[u]);return u==='€'&&!Number.isInteger(v)?fmt2(v):fmt(v)}
const Q=(sk,base,u)=>val(sk,base,u)+NB+u;
function MIX(sk,base,big,small){const S=SYS[sk];const a=Math.floor(rnd6(base/S.f[big]));const r=rnd6((base-a*S.f[big])/S.f[small]);if(!a)return fmt(r)+NB+small;return a+NB+big+(r?' '+fmt(r)+NB+small:'')}
function TMIX(base){const out=[];let r=base;for(const [u,f] of [['d',86400],['h',3600],['min',60],['s',1]]){const k=Math.floor(r/f);r-=k*f;if(k)out.push(k+NB+u)}return out.join(' ')||'0'+NB+'s'}
function F(ans,suf,o){return Object.assign({ans:rnd6(ans),suf:suf||'',w:Math.max(2,fmt(ans).length)},o||{})}
function reps(sk,base){const S=SYS[sk],out=[],seen=new Set();const maxD=sk==='time'?0:(sk==='eur'?2:3);
 const add=(t,u)=>{if(!seen.has(t)){seen.add(t);out.push({t,u})}};
 for(const u of S.units){const v=rnd6(base/S.f[u]);if(v>=0.001&&v<1e7&&decs(v)<=maxD)add(Q(sk,base,u),u)}
 for(const [b,s] of MIXP[sk]){if(base>S.f[b]&&base%S.f[b]!==0&&base%S.f[s]===0)add(MIX(sk,base,b,s),b+s)}
 if(sk==='time'&&base>3600&&base%60)add(TMIX(base),'hms');
 return out}
function pickRep(sk,base,avoid){const L=reps(sk,base);const f=L.filter(x=>x.u!==avoid);return pick(f.length?f:L)}
function commonUnit(sk,bases){const U=SYS[sk].units;let best=U[0];for(const u of U){if(bases.every(b=>Math.abs(b/SYS[sk].f[u]-Math.round(b/SYS[sk].f[u]))<1e-9))best=u}return best}
function baseRand(sk){
 if(sk==='len'){const ty=pick(['mcm','mcm','kmm','cmmm','mdm']);
  if(ty==='mcm')return {base:(R(1,20)*100+R(1,99))*10,step:10};
  if(ty==='kmm')return {base:(R(1,15)*1000+R(1,99)*10)*1000,step:10000};
  if(ty==='cmmm')return {base:R(21,600),step:1};
  return {base:(R(2,30)*10+R(1,9))*100,step:100}}
 if(sk==='wt'){const ty=pick(['kgg','kgg','tkg','gmg']);
  if(ty==='kgg')return {base:(R(1,20)*1000+R(1,99)*10)*1000,step:10000};
  if(ty==='tkg')return {base:(R(1,9)*1000+R(1,99)*10)*1e6,step:1e7};
  return {base:R(1,60)*1000+R(1,99)*10,step:10}}
 if(sk==='eur')return {base:R(105,4999),step:1};
 const ty=pick(['hm','ms','dh']);
 if(ty==='hm')return {base:(R(1,9)*60+R(1,59))*60,step:60};
 if(ty==='ms')return {base:R(61,3599),step:1};
 return {base:(R(1,6)*24+R(1,23))*3600,step:3600}}
/* ---------- Visualisierungen ---------- */
function stairs(sk,a,b){const S=SYS[sk],U=S.units.slice().reverse();const ia=U.indexOf(a),ib=U.indexOf(b);const lo=Math.min(ia,ib),hi=Math.max(ia,ib);
 return `<div class="stairs" aria-label="Einheiten-Treppe">`+U.map((u,k)=>{let h=`<div class="st${k>=lo&&k<=hi&&a!==b?' on':''}${u===a?' from':''}${u===b&&a!==b?' to':''}" style="--k:${k}"><b>${u}</b></div>`;if(k<U.length-1){const f=fmt(S.f[u]/S.f[U[k+1]]);h+=`<div class="sf${k>=lo&&k<hi?' on':''}" style="--k:${k}"><span>·${f} ↘</span><span>↖ :${f}</span></div>`}return h}).join('')+`</div>`}
function placeTable(sk,base,u1,u2){const S=SYS[sk];if(!S.cols)return '';
 const U=S.units.slice().reverse();const pos=u=>Math.round(Math.log10(S.f[u]));
 const hi=Math.max(pos(u1),pos(u2)),lo=Math.min(pos(u1),pos(u2));const dg=String(Math.round(base));const top=Math.max(hi,dg.length-1);
 const SUB={1:['E'],2:['Z','E'],3:['H','Z','E'],4:['T','H','Z','E']};
 let h1='',h2='',r='';
 for(const u of U){const c=S.cols[u],p0=pos(u);h1+=`<th colspan="${c}">${u}</th>`;for(let k=c-1;k>=0;k--){const p=p0+k;h2+=`<th>${c>1?SUB[c][c-1-k]:''}</th>`;let d='';if(p<=top&&p>=lo)d=p<dg.length?dg[dg.length-1-p]:'0';r+=`<td class="${p===pos(u2)?'mk':''}${p===pos(u1)?' mk2':''}">${d}</td>`}}
 return `<div><div class="ptw"><table class="pt"><tr>${h1}</tr><tr class="sub">${h2}</tr><tr>${r}</tr></table></div><p class="cap">Stellenwerttafel: Blau umrandet ist die Spalte von <b>${u1}</b>, rot die Spalte von <b>${u2}</b>. Dort steht jeweils die letzte Ziffer vor dem Komma.</p></div>`}
const hm=m=>{m=((m%1440)+1440)%1440;return pad2(Math.floor(m/60))+':'+pad2(m%60)};
function durTxt(m){const h=Math.floor(m/60),mm=m%60;return ((h?h+NB+'h':'')+(h&&mm?' ':'')+(mm?mm+NB+'min':''))||'0'+NB+'min'}
function hopsFor(s,e){const hops=[];let cur=s;if(cur%60){const nx=Math.min(e,cur+(60-cur%60));hops.push([cur,nx]);cur=nx}if(e-cur>=60){const nx=cur+Math.floor((e-cur)/60)*60;hops.push([cur,nx]);cur=nx}if(e>cur)hops.push([cur,e]);return hops}
function timeline(hops){return `<div class="tl" aria-label="Zeitstrahl">`+hops.map(([a,b],i)=>`${i===0?`<span class="tt">${hm(a)}</span>`:''}<span class="th">+${durTxt(b-a)}</span><span class="tt">${hm(b)}</span>`).join('')+`</div>`}
function clockSVG(h,m){const a=(m/60)*360,b=((h%12)+m/60)*30;let t='';for(let i=0;i<60;i++){const r=i%5?62:56,an=i*6*Math.PI/180;t+=`<line x1="${75+r*Math.sin(an)}" y1="${75-r*Math.cos(an)}" x2="${75+66*Math.sin(an)}" y2="${75-66*Math.cos(an)}" stroke="currentColor" stroke-width="${i%5?1:3}"/>`}
 let n='';for(let i=1;i<=12;i++){const an=i*30*Math.PI/180;n+=`<text x="${75+46*Math.sin(an)}" y="${75-46*Math.cos(an)+5}" text-anchor="middle" font-size="14" font-weight="900" fill="currentColor">${i}</text>`}
 return `<svg class="clock" viewBox="0 0 150 150" role="img" aria-label="Analoge Uhr"><circle cx="75" cy="75" r="70" fill="var(--pa)" stroke="currentColor" stroke-width="4"/>${t}${n}<line x1="75" y1="75" x2="${75+34*Math.sin(b*Math.PI/180)}" y2="${75-34*Math.cos(b*Math.PI/180)}" stroke="currentColor" stroke-width="7" stroke-linecap="round"/><line x1="75" y1="75" x2="${75+54*Math.sin(a*Math.PI/180)}" y2="${75-54*Math.cos(a*Math.PI/180)}" stroke="var(--red)" stroke-width="4" stroke-linecap="round"/><circle cx="75" cy="75" r="5" fill="currentColor"/></svg>`}
/* ---------- Umrechnen ---------- */
const PAIRS={len:{1:[['mm','cm'],['cm','dm'],['dm','m'],['m','km'],['cm','m']],2:[['cm','m'],['dm','m'],['mm','cm'],['m','km'],['mm','m'],['cm','dm']],3:[['cm','m'],['mm','cm'],['m','km'],['dm','m'],['mm','m']]},
 wt:{1:[['mg','g'],['g','kg'],['kg','t']],2:[['mg','g'],['g','kg'],['kg','t']],3:[['mg','g'],['g','kg'],['kg','t']]},eur:{1:[['ct','€']],2:[['ct','€']],3:[['ct','€']]}};
function facInfo(sk,src,tgt){const S=SYS[sk],U=S.units;const i=U.indexOf(src),j=U.indexOf(tgt);const down=j<i;const path=down?U.slice(j,i+1).reverse():U.slice(i,j+1);const facs=[];for(let k=0;k<path.length-1;k++){const a=S.f[path[k]],b=S.f[path[k+1]];facs.push(Math.max(a,b)/Math.min(a,b))}return {down,path,facs,F:facs.reduce((x,y)=>x*y,1),n:path.length-1}}
function convSteps(sk,base,src,tgt,srcTxt,mixed,small){const S=SYS[sk];const st=[];
 if(mixed){const a=Math.floor(rnd6(base/S.f[src]));const rest=base-a*S.f[src];
  st.push(`Das ist eine <b>gemischte Angabe</b>. Zerlege sie in zwei Teile und wandle jeden Teil in <b>${tgt}</b> um.`);
  const fi=facInfo(sk,src,tgt);st.push(`${a}${NB}${src} = ${Q(sk,a*S.f[src],tgt)}  (${fi.path.join(' → ')}: ${fi.facs.map(f=>'·'+fmt(f)).join(' ')})`);
  if(small!==tgt)st.push(`${Q(sk,rest,small)} = ${Q(sk,rest,tgt)}`);else st.push(`Die ${Q(sk,rest,small)} sind schon in ${tgt}.`);
  st.push(`Zusammen: ${val(sk,a*S.f[src],tgt)} + ${val(sk,rest,tgt)} = <b>${Q(sk,base,tgt)}</b>`);
  if(sk==='eur'&&rest<10)st.push(`Achtung, Falle! ${rest}${NB}ct sind „0${rest}“, denn Cent haben immer zwei Stellen. Darum ${srcTxt} = ${Q(sk,base,'ct')} und nicht ${a}${rest}${NB}ct.`);
  if(sk==='time')st.push('Bei der Zeit wird mit 60 (bzw. 24 bei Tagen) gerechnet, nicht mit 10 oder 100!');
  return st}
 const r=facInfo(sk,src,tgt);
 st.push(`Von <b>${src}</b> nach <b>${tgt}</b> sind es <b>${r.n} Stufe${r.n>1?'n':''} ${r.down?'runter':'hoch'}</b> auf der Einheiten-Treppe: ${r.path.join(' → ')}.`);
 st.push(r.down?`Runter heißt <b>mal</b>: ${r.facs.map(f=>'·'+fmt(f)).join(' ')}${r.n>1?' = ·'+fmt(r.F):''}. Die Einheit wird kleiner, also wird die Zahl größer (in ein ${src} passen viele ${tgt}).`:`Hoch heißt <b>geteilt</b>: ${r.facs.map(f=>':'+fmt(f)).join(' ')}${r.n>1?' = :'+fmt(r.F):''}. Die Einheit wird größer, also wird die Zahl kleiner.`);
 const sv=rnd6(base/S.f[src]),tv=rnd6(base/S.f[tgt]);
 if(S.cols){const k=Math.round(Math.log10(r.F));
  if(!Number.isInteger(sv)||!Number.isInteger(tv))st.push(`Mit Komma: ${r.down?'mal':'geteilt durch'} ${fmt(r.F)} heißt, das Komma rutscht <b>${k} Stelle${k>1?'n':''} nach ${r.down?'rechts':'links'}</b>. Fehlende Stellen füllst du mit Nullen auf.`);
  else st.push(r.down?`Ohne Komma ganz einfach: hänge ${k} Null${k>1?'en':''} an.`:`Ohne Komma ganz einfach: streiche ${k} Null${k>1?'en':''}.`)}
 else st.push('Bei der Zeit wird mit 60 (bzw. 24 bei Tagen) gerechnet, nicht mit 10 oder 100!');
 st.push(`${sk==='eur'&&src==='€'?fmt2(sv):fmt(sv)} ${r.down?'·':':'} ${fmt(r.F)} = ${fmt(tv)}`);
 st.push(`<b>Ergebnis: ${srcTxt} = ${Q(sk,base,tgt)}</b>`);
 return st}
function convHint(sk,src,tgt){const S=SYS[sk];const a=S.f[src],b=S.f[tgt];const big=a>b?src:tgt,small=a>b?tgt:src;const U=S.units;
 const near=U.slice(Math.min(U.indexOf(src),U.indexOf(tgt)),Math.max(U.indexOf(src),U.indexOf(tgt))+1);
 const chain=[];for(let i=near.length-1;i>0;i--)chain.push(`1${NB}${near[i]} = ${fmt(S.f[near[i]]/S.f[near[i-1]])}${NB}${near[i-1]}`);
 return `${chain.join(', ')}. ${a>b?'Die Einheit wird kleiner, also wird die Zahl größer.':'Die Einheit wird größer, also wird die Zahl kleiner.'}`+(big&&small&&sk==='time'?' Denk dran: 60er-Schritte!':'')}
function gConv(sk,t){
 if(sk==='time')return gConvTime(t);
 const S=SYS[sk];if(t>=4)return gConvFar(sk);
 const [small,big]=pick(PAIRS[sk][t]);const ratio=S.f[big]/S.f[small];
 let base,src,tgt,srcTxt,mixed=false,sm=small;
 if(t===1){if(sk==='eur'&&rnd()<.5){base=R(1,30)*100+pick([50,20,75,99,10,5]);src='€';tgt='ct'}
  else{const k=R(2,ratio>=100?30:90);base=k*S.f[big]*(ratio<=10&&rnd()<.3?10:1);[src,tgt]=rnd()<.5?[big,small]:[small,big]}}
 else if(t===2){if(rnd()<.65){const a=R(1,sk==='wt'?40:25);const r=rnd()<.45?R(1,9):R(1,ratio-1);base=a*S.f[big]+r*S.f[small];mixed=true;src=big;tgt=small;srcTxt=`${a}${NB}${big} ${r}${NB}${small}`;
   if(sk==='len'&&small!=='mm'&&rnd()<.3)tgt=S.units[S.units.indexOf(small)-1]}
  else{const k=R(2,99)*pick([1,10]);base=k*S.f[big];[src,tgt]=rnd()<.5?[big,small]:[small,big]}}
 else{const w=rnd()<.3?0:R(1,12);let fr;
  if(ratio===10)fr=R(1,9);else if(ratio===100)fr=pick([R(1,9),R(10,99)]);else fr=pick([R(1,9)*100,R(10,99)*10,R(101,999),R(1,9)*10]);
  if(fr%ratio===0)fr=1;base=(w*ratio+fr)*S.f[small];[src,tgt]=rnd()<.5?[big,small]:[small,big]}
 if(!srcTxt)srcTxt=Q(sk,base,src);
 return {sys:sk,kind:'fill',prompt:'Gib in der Einheit an, die in der Klammer steht.',parts:[`${srcTxt} (${tgt}) =`,F(base/S.f[tgt],tgt)],hint:convHint(sk,mixed?small:src,tgt),steps:convSteps(sk,base,src,tgt,srcTxt,mixed,sm),vis:stairs(sk,src,tgt)+placeTable(sk,base,src,tgt)}}
function gConvFar(sk){const S=SYS[sk];let base,src,tgt,srcTxt,mixed=false,small;
 if(sk==='len'){const ty=pick(['dmkm','mmm','kmdm']);
  if(ty==='dmkm'){base=R(101,999)*1e5;src='dm';tgt='km'}
  else if(ty==='mmm'){base=R(1,12)*1000+R(1,99)*10;src='m';tgt='mm'}
  else{const a=R(1,9),r=R(1,99)*10;base=a*1e6+r*1000;src='km';small='m';tgt='dm';mixed=true;srcTxt=`${a}${NB}km ${r}${NB}m`}}
 else if(sk==='wt'){const ty=pick(['kgmg','tg','mgkg']);
  if(ty==='kgmg'){const a=R(2,9),r=R(101,999);base=a*1e6+r*1e3;src='kg';small='g';tgt='mg';mixed=true;srcTxt=`${a}${NB}kg ${r}${NB}g`}
  else if(ty==='tg'){const a=R(2,9),r=R(1,99)*10;base=a*1e9+r*1e6;src='t';small='kg';tgt='g';mixed=true;srcTxt=`${a}${NB}t ${r}${NB}kg`}
  else{base=R(11,99)*1e5;src='mg';tgt='kg'}}
 else return gConv(sk,3);
 if(!srcTxt)srcTxt=Q(sk,base,src);
 return {sys:sk,kind:'fill',prompt:'Gib in der Einheit an, die in der Klammer steht.',parts:[`${srcTxt} (${tgt}) =`,F(base/S.f[tgt],tgt)],hint:convHint(sk,mixed?small:src,tgt),steps:convSteps(sk,base,src,tgt,srcTxt,mixed,small),vis:stairs(sk,src,tgt)+placeTable(sk,base,src,tgt)}}
const NUMW=['ein','zwei','drei','vier','fünf','sechs'];
function gConvTime(t){const S=SYS.time;let base,src,tgt,srcTxt,mixed=false,small,steps;
 if(t===1){const [sm,bg]=pick([['s','min'],['min','h'],['h','d']]);const k=R(2,bg==='d'?7:12);base=k*S.f[bg];[src,tgt]=rnd()<.5?[bg,sm]:[sm,bg]}
 else if(t===2){const [sm,bg]=pick([['s','min'],['min','h'],['h','d'],['min','h']]);const a=R(1,bg==='d'?6:9);const r=R(1,S.f[bg]/S.f[sm]-1);base=a*S.f[bg]+r*S.f[sm];src=bg;small=sm;tgt=sm;mixed=true;srcTxt=`${a}${NB}${bg} ${r}${NB}${sm}`}
 else if(rnd()<.6){const [word,bg,sm]=pick([['Stunden','h','min'],['Minuten','min','s'],['Tage','d','h']]);const ratio=S.f[bg]/S.f[sm];
  let w,fr,txt;if(bg==='h'&&rnd()<.25){w=0;fr=.75;txt='eine Dreiviertelstunde'}else{w=R(1,6);const ff=pick([['einhalb',.5],['einviertel',.25]]);fr=ff[1];txt=NUMW[w-1]+ff[0]+' '+word}
  base=(w+fr)*S.f[bg];src=bg;tgt=sm;srcTxt=txt;
  steps=[`1${NB}${bg} = ${ratio}${NB}${sm}.`,w?`${w}${NB}${bg} = ${w}·${ratio} = ${w*ratio}${NB}${sm}.`:'',`${fr===.5?'Ein halbes':fr===.25?'Ein Viertel':'Drei Viertel'} ${bg} = ${fr*ratio}${NB}${sm} (${ratio} : ${fr===.75?'4 · 3':fr===.5?'2':'4'}).`,`<b>Zusammen: ${txt} = ${w*ratio} + ${fr*ratio} = ${fmt((w+fr)*ratio)}${NB}${sm}</b>`].filter(Boolean)}
 else{const [sm,bg]=pick([['min','h'],['h','d'],['s','min']]);const k=R(3,bg==='d'?40:20);base=k*S.f[bg];src=sm;tgt=bg}
 if(!srcTxt)srcTxt=Q('time',base,src);
 return {sys:'time',kind:'fill',prompt:'Gib in der Einheit an, die in der Klammer steht.',parts:[`${srcTxt} (${tgt}) =`,F(base/S.f[tgt],tgt)],hint:convHint('time',mixed?small:src,tgt),steps:steps||convSteps('time',base,src,tgt,srcTxt,mixed,small),vis:stairs('time',src,tgt)}}
/* ---------- Fehlende Einheit ---------- */
function gFill(sk){const S=SYS[sk],U=S.units;const i=R(0,U.length-2);let j=i+1;if(sk==='len'&&rnd()<.4&&i<U.length-2)j=i+2;
 const big=U[j],small=U[i];const k=R(2,sk==='time'?9:40)*(sk!=='time'&&rnd()<.3?10:1);const base=k*S.f[big];const showBig=rnd()<.5;
 const left=showBig?Q(sk,base,big):Q(sk,base,small);const rv=val(sk,base,showBig?small:big);const au=showBig?small:big;
 return {sys:sk,kind:'choice',prompt:'Welche Einheit fehlt im Kästchen?',fig:`<div class="eq"><span>${left} = ${rv} ▢</span></div>`,opts:U.slice(),ans:U.indexOf(au),
  hint:`Wird die Zahl ${showBig?'größer':'kleiner'}, muss die Einheit ${showBig?'kleiner':'größer'} werden.`,
  steps:[`Vergleiche die Zahlen: ${val(sk,base,showBig?big:small)} → ${rv}. Die Zahl wird <b>${showBig?'größer':'kleiner'}</b>.`,`Also muss die Einheit <b>${showBig?'kleiner':'größer'}</b> werden.`,`1${NB}${big} = ${fmt(S.f[big]/S.f[small])}${NB}${small}, darum gilt: <b>${left} = ${rv}${NB}${au}</b>.`],vis:stairs(sk,showBig?big:small,au)}}
/* ---------- Sinnvolle Einheit / Schätzen ---------- */
const SENSE={len:[['die Länge eines Fußballfelds','m','Ein Fußballfeld ist etwa 105 m lang.'],['die Dicke einer Münze','mm','Eine Münze ist nur etwa 2 mm dick, also weniger als 1 cm.'],['die Strecke Hamburg–München','km','Etwa 780 km. In m wäre die Zahl riesig (780 000 m).'],['die Länge eines Bleistifts','cm','Etwa 17 cm, ungefähr eine Handspanne.'],['die Höhe eines Hauses','m','Ein Haus mit 3 Stockwerken ist etwa 10 m hoch.'],['die Länge einer Ameise','mm','Etwa 5 mm, winzig.'],['die Länge eines Marathons','km','Gut 42 km.'],['die Höhe eines Manga-Bands','cm','Etwa 18 cm.'],['die Breite deines Daumennagels','mm','Etwa 15 mm, also gut 1 cm.']],
 wt:[['ein Hühnerei','g','Etwa 60 g.'],['ein Nashorn','t','Etwa 2 t, das sind 2000 kg!'],['ein voller Schulrucksack','kg','Etwa 5 kg.'],['ein Ahornsamen','mg','Nur etwa 150 mg, viel leichter als 1 g.'],['ein Reisebus','t','Etwa 18 t.'],['ein Luftballon','g','Etwa 3 g.'],['eine Feder','mg','Nur wenige Milligramm.'],['ein Fußball','g','Etwa 430 g.'],['ein Kind aus der 5. Klasse','kg','Etwa 35 kg.'],['ein Sandkorn','mg','Weniger als 1 mg.']],
 time:[['ein Fußballspiel ohne Pause','min','2 · 45 min = 90 min.'],['die Sommerferien','d','Etwa 42 Tage.'],['ein Wimpernschlag','s','Viel kürzer als 1 s.'],['ein Schultag','h','Etwa 6 h.'],['ein 100-m-Lauf','s','Profis brauchen etwa 10 s.'],['eine Zugfahrt Köln–Berlin','h','Etwa 4 h.'],['eine Anime-Folge','min','Etwa 24 min.'],['einmal Zähneputzen','min','Etwa 3 min.']]};
function gSense(sk){const [it,u,why]=pick(SENSE[sk]);const U=SYS[sk].units;
 return {sys:sk,kind:'choice',prompt:'Welche Einheit ist hier am sinnvollsten?',fig:`<div class="eq"><span>${it[0].toUpperCase()+it.slice(1)}</span></div>`,opts:U.slice(),ans:U.indexOf(u),
  hint:'Sinnvoll ist die Einheit, bei der eine gut vorstellbare Zahl herauskommt, nicht riesig und nicht winzig.',
  steps:[`${why}`,`Mit <b>${u}</b> bekommst du eine handliche Zahl. Mit einer viel größeren Einheit hättest du eine Kommazahl wie 0,00…, mit einer viel kleineren eine riesige Zahl.`]}}
const MATCH={len:[['Auto',4000,'4 m'],['Bett',2000,'2 m'],['Bleistift',170,'17 cm'],['Stecknadel',28,'28 mm'],['Ameise',5,'5 mm'],['Fußballfeld',105000,'105 m'],['Marathon',42195000,'42 km'],['Daumenbreite',20,'2 cm'],['Turnschuh',280,'28 cm']],
 wt:[['Kleinwagen',1e9,'1 t'],['Elefant',5e9,'5 t'],['Fahrrad',13e6,'13 kg'],['Wassermelone',4e6,'4 kg'],['Basketball',6e5,'600 g'],['Tafel Schokolade',1e5,'100 g'],['Rotkehlchen',18e3,'18 g'],['Feder',5,'5 mg'],['Büroklammer',1e3,'1 g'],['Ahornsamen',150,'150 mg']]};
const REFS={len:'Vergleichsgrößen: 1 mm ≈ Dicke einer Münze, 1 cm ≈ Breite eines Fingers, 10 cm ≈ Handbreite, 1 m ≈ ein großer Schritt, 10 m ≈ Haus mit 3 Stockwerken.',wt:'Vergleichsgrößen: 1 g ≈ Kugelschreibermine, 100 g ≈ Tafel Schokolade, 1 kg ≈ Tüte Milch, 10 kg ≈ voller Schulranzen mal zwei, 1 t ≈ ein Auto.'};
function gMatch(sk){const P=shuf(MATCH[sk]);const ch=[];for(const p of P){if(ch.every(c=>Math.max(c[1],p[1])/Math.min(c[1],p[1])>=2.5))ch.push(p);if(ch.length===4)break}
 const right=shuf(ch.map((c,i)=>i));
 return {sys:sk,kind:'match',prompt:'Schätze! Tippe einen Gegenstand an und dann die passende Angabe.',left:ch.map(c=>c[0]),right:right.map(i=>ch[i][2]),pairs:ch.map((c,i)=>right.indexOf(i)),
  hint:REFS[sk],steps:[...ch.map(c=>`${c[0]}: <b>${c[2]}</b>`),REFS[sk]]}}
/* ---------- Vergleichen, Ordnen, Kärtchen, Ausreißer ---------- */
function gCmp(sk,t){if(sk==='mix')sk=pick(['len','wt','time','eur']);let a,b,A,B;
 if(sk==='time'&&rnd()<.5){const [bg,sm]=pick([['h','min'],['min','s'],['d','h']]);const S=SYS.time,ratio=S.f[bg]/S.f[sm];const x=R(1,5);const y=pick([x*100,x*ratio,x*ratio+R(1,15),x*ratio-R(1,15)]);a=x*S.f[bg];b=y*S.f[sm];A={t:Q('time',a,bg),u:bg};B={t:Q('time',b,sm),u:sm}}
 else{const br=baseRand(sk);a=br.base;const st=br.step;const r=rnd();
  if(r<.3)b=a;else if(r<.7)b=a+pick([-1,1])*st*R(1,9);else{b=pick([a*10,a/10]);if(!Number.isInteger(b)||!reps(sk,b).length)b=a+st*R(1,9)}
  if(b<=0)b=a+st;A=pickRep(sk,a);B=pickRep(sk,b,A.u);if(A.t===B.t&&a===b)B=pickRep(sk,b,A.u)}
 const sym=a<b?'<':a>b?'>':'=';const cu=commonUnit(sk,[a,b]);
 return {sys:sk,kind:'choice',sym:1,prompt:'Setze das richtige Zeichen ein: <, = oder >',fig:`<div class="eq"><span>${A.t}</span><span class="sep">▢</span><span>${B.t}</span></div>`,opts:['<','=','>'],ans:['<','=','>'].indexOf(sym),
  hint:'Bring beide Angaben in dieselbe Einheit. Erst dann kannst du die Zahlen vergleichen.'+(sk==='time'?' Bei der Zeit: 1 h = 60 min, nicht 100!':''),
  steps:[`Gleiche Einheit, hier <b>${cu}</b>:`,`${A.t} = ${Q(sk,a,cu)}`,`${B.t} = ${Q(sk,b,cu)}`,`${val(sk,a,cu)} ${sym} ${val(sk,b,cu)}, also <b>${A.t} ${sym} ${B.t}</b>.`],vis:sk==='time'?'':stairs(sk,SYS[sk].units[SYS[sk].units.length-1],cu)}}
function gOrder(sk,t){if(sk==='mix')sk=pick(['len','wt','time']);const n=t>=3?5:4;const asc=rnd()<.6;
 for(let tries=0;tries<50;tries++){const {base:c,step}=baseRand(sk);const vals=[];let g=0;
  while(vals.length<n&&g++<200){const v=c+pick([-1,1])*(R(0,6)*step*10+R(0,9)*step);if(v>0&&!vals.includes(v)&&reps(sk,v).length)vals.push(v)}
  if(vals.length<n)continue;
  const items=[];const used=new Set();let lastU;for(const v of vals){const L=reps(sk,v).filter(x=>!used.has(x.t));const r=pick(L.filter(x=>x.u!==lastU).length?L.filter(x=>x.u!==lastU):L);lastU=r.u;used.add(r.t);items.push(r.t)}
  const idx=vals.map((v,i)=>i).sort((x,y)=>asc?vals[x]-vals[y]:vals[y]-vals[x]);const cu=commonUnit(sk,vals);
  return {sys:sk,kind:'order',prompt:`Ordne der Größe nach. Beginne mit der ${asc?'kleinsten':'größten'} Angabe. Tippe die Kärtchen nacheinander an.`,items,ord:idx,asc,
   hint:`Schreib im Kopf alle Angaben in dieselbe Einheit (zum Beispiel ${cu}). Dann vergleichst du nur noch Zahlen.`,
   steps:[`Alles in <b>${cu}</b>:`,...vals.map((v,i)=>`${items[i]} = ${Q(sk,v,cu)}`),`Sortiert: <b>${idx.map(i=>items[i]).join(asc?' < ':' > ')}</b>`]}}
 return gCmp(sk,t)}
function mkExpr(sk,v,step){const ty=pick(['+','−','·',':','+']);
 if(ty==='·'){for(const k of shuf([2,3,4,5,6,7,8,9])){if(v%(k*step)===0){const r=reps(sk,v/k);if(r.length)return pick(r).t+' · '+k}}}
 if(ty===':'){const k=R(2,9);const r=reps(sk,v*k);if(r.length)return pick(r).t+' : '+k}
 if(ty==='−'){const y=step*R(1,99);const rx=reps(sk,v+y),ry=reps(sk,y);if(rx.length&&ry.length)return pick(rx).t+' − '+pick(ry).t}
 const nn=Math.round(v/step);if(nn<2)return null;const y=step*R(1,nn-1);const rx=reps(sk,v-y),ry=reps(sk,y);if(rx.length&&ry.length)return pick(rx).t+' + '+pick(ry).t;return null}
function gSame(sk){if(sk==='mix')sk=pick(['len','wt','eur']);
 for(let tr=0;tr<40;tr++){const {base,step}=baseRand(sk);const vals=[base];
  for(const v of shuf([base*10,base/10,base+step*R(1,9),base-step*R(1,9),base+step*10*R(1,4),base-step*10*R(1,4)])){if(vals.length>=4)break;if(v>0&&Number.isInteger(v)&&!vals.includes(v)&&reps(sk,v).length)vals.push(v)}
  if(vals.length<4)continue;const ex=vals.map(v=>mkExpr(sk,v,step));if(ex.some(e=>!e))continue;
  const o=shuf([0,1,2,3]);const tgt=pickRep(sk,base);const cu=commonUnit(sk,vals);
  return {sys:sk,kind:'choice',prompt:'Auf welchem Kärtchen steht dieselbe Größe?',fig:`<div class="eq"><span>${tgt.t}</span></div>`,opts:o.map(i=>ex[i]),ans:o.indexOf(0),
   hint:'Rechne jedes Kärtchen aus und schreib alles in dieselbe kleine Einheit.',
   steps:[`Gesucht: ${tgt.t} = <b>${Q(sk,base,cu)}</b>. Jetzt jedes Kärtchen in ${cu}:`,...o.map(i=>`${ex[i]} = ${Q(sk,vals[i],cu)}${i===0?' ✔ passt!':''}`)]}}
 return gCmp(sk)}
function gOdd(sk){if(sk==='mix')sk=pick(['len','wt','eur','time']);
 for(let i=0;i<60;i++){const {base,step}=baseRand(sk);const good=shuf(reps(sk,base)).slice(0,3);if(good.length<3)continue;
  const tv=pick([base*10,base/10,base+step*R(1,9),base*100]);if(!Number.isInteger(tv)||tv===base)continue;const tr=reps(sk,tv);if(!tr.length)continue;const trap=pick(tr);
  if(good.some(g=>g.t===trap.t))continue;
  const L=shuf([...good.map(g=>({t:g.t,v:base})),{t:trap.t,v:tv,x:1}]);const cu=commonUnit(sk,[base,tv]);
  return {sys:sk,kind:'choice',prompt:'Drei Angaben sind gleich groß. Eine gehört nicht dazu. Welche?',opts:L.map(x=>x.t),ans:L.findIndex(x=>x.x),
   hint:'Schreib alle vier in dieselbe Einheit. Die eine, die anders ist, ist der Ausreißer.',
   steps:[`Alles in <b>${cu}</b>:`,...L.map(x=>`${x.t} = ${Q(sk,x.v,cu)}${x.x?' ← anders!':''}`)]}}
 return gCmp(sk)}
/* ---------- Geld: drei Schreibweisen ---------- */
function gThree(sk,t){const c=t===1?R(101,2999):pick([R(1001,9999),R(1,99),R(100,999),R(1,30)*100+R(1,9)]);const e=Math.floor(c/100),r=c%100;const giv=pick(t===1?['com','ct']:['com','ct','mix']);
 let parts;if(giv==='com')parts=[`${fmt2(c/100)}${NB}€ =`,F(e,'€'),F(r,'ct ='),F(c,'ct')];else if(giv==='ct')parts=[`${fmt(c)}${NB}ct =`,F(e,'€'),F(r,'ct ='),F(c/100,'€')];else parts=[`${e}${NB}€ ${r}${NB}ct =`,F(c/100,'€ ='),F(c,'ct')];
 return {sys:'eur',kind:'fill',prompt:'Gib den Geldbetrag in den anderen Schreibweisen an.',parts,hint:'1 € = 100 ct. Nach dem Komma stehen immer genau zwei Ziffern: das sind die Cent.',
  steps:['1 € = 100 ct. Vor dem Komma stehen die Euro, nach dem Komma die Cent, und zwar immer <b>zwei</b> Stellen.',`${fmt2(c/100)} €: vor dem Komma ${e}, nach dem Komma ${pad2(r)} → <b>${e} € ${r} ct</b>.`,`${e} € = ${e*100} ct, dazu ${r} ct → ${e*100} + ${r} = <b>${c} ct</b>.`,r<10?`Falle: ${r} ct schreibt man mit Komma als ,0${r}. Also ${fmt2(c/100)} €, nicht ${e},${r} €!`:''].filter(Boolean),vis:placeTable('eur',c,'€','ct')}}
/* ---------- Rechnen ---------- */
const CP={len:[['m','cm'],['km','m'],['cm','mm'],['m','dm'],['dm','cm']],wt:[['kg','g'],['t','kg'],['g','mg']]};
function gCalc(sk,t){if(sk==='eur')return gCalcEur(t);if(sk==='time')return gCalcTime(t);
 const S=SYS[sk];const [big,small]=pick(CP[sk]);const fb=S.f[big],fs=S.f[small],ratio=fb/fs;let A,B=0,op,k,mode;
 if(t===1){op='+';A=R(2,9)*fb;B=R(2,Math.min(ratio*2,999))*fs;mode='small'}
 else if(t===2){if(rnd()<.75){op=pick(['+','−']);A=R(2,12)*fb+(rnd()<.5?R(1,ratio-1)*fs:0);B=R(Math.max(1,ratio/10),ratio*3)*fs;if(op==='−'&&A-B<fs)A+=R(2,4)*fb;mode='mixed'}
  else{op='·';k=R(3,8);A=R(1,4)*fb+(ratio>=1000?R(1,99)*10:R(1,ratio-1))*fs;mode='mixed'}}
 else{const r=rnd();
  if(r<.55){op=pick(['+','−']);const fr=ratio>=1000?R(1,99)*10:R(1,ratio-1);A=(R(1,15)*ratio+fr)*fs;B=R(Math.max(1,ratio/10),ratio*2)*fs;if(op==='−'&&A-B<fs)A+=R(2,4)*fb;mode='big'}
  else if(r<.8){op='·';k=R(3,8);A=R(1,6)*fb+(ratio>=1000?R(1,9)*100:R(1,ratio-1))*fs;mode='big'}
  else{op=':';const a=R(2,9);k=pick([2,4,5,8].filter(x=>(a*ratio)%x===0));A=a*fb;mode='big'}}
 const aT=A%fb?MIX(sk,A,big,small):Q(sk,A,big);const bT=Q(sk,B,small);
 const ex=op==='·'?`${aT} · ${k}`:op===':'?`${aT} : ${k}`:`${aT} ${op} ${bT}`;
 const res=op==='+'?A+B:op==='−'?A-B:op==='·'?A*k:A/k;
 const parts=[ex+' ='];if(mode==='small')parts.push(F(res/fs,small));else if(mode==='mixed')parts.push(F(Math.floor(res/fb),big),F((res%fb)/fs,small));else parts.push(F(res/fb,big));
 const pr=mode==='small'?`Berechne. Gib das Ergebnis in ${small} an.`:mode==='mixed'?'Berechne und gib das Ergebnis in gemischter Schreibweise an.':'Berechne und gib das Ergebnis in der größeren Einheit an (mit Komma).';
 const kk=Math.round(Math.log10(ratio));
 const steps=[op==='·'||op===':'?`Erst in die kleinere Einheit umwandeln: ${aT} = ${Q(sk,A,small)}.`:`Erst alles in <b>dieselbe Einheit</b> (die kleinere: ${small}): ${aT} = ${Q(sk,A,small)}, und ${bT} bleibt ${bT}.`,
  `Jetzt rechnen: ${fmt(A/fs)} ${op} ${op==='·'||op===':'?k:fmt(B/fs)} = <b>${Q(sk,res,small)}</b>`,
  mode==='small'?`<b>Ergebnis: ${Q(sk,res,small)}</b>`:mode==='mixed'?`${Q(sk,res,small)} = <b>${MIX(sk,res,big,small)}</b>, denn ${fmt(ratio)}${NB}${small} = 1${NB}${big}.`:`${Q(sk,res,small)} = <b>${Q(sk,res,big)}</b> (geteilt durch ${fmt(ratio)}: Komma ${kk} Stelle${kk>1?'n':''} nach links).`,
  op==='+'||op==='−'?`Merke: Nie verschiedene Einheiten direkt verrechnen! ${aT} ${op} ${bT} ist nicht ${fmt(rnd6(A/fb)+(op==='+'?1:-1)*rnd6(B/fs))}.`:''].filter(Boolean);
 if(mode==='mixed'&&parts[2].ans===0)parts[2].ans=0;
 return {sys:sk,kind:'fill',prompt:pr+(mode==='mixed'?' (Bleibt nichts übrig, trag 0 ein.)':''),parts,hint:`Bring zuerst beide Angaben in dieselbe Einheit: 1${NB}${big} = ${fmt(ratio)}${NB}${small}.`,steps,vis:stairs(sk,big,small)}}
function gCalcEur(t){let A,B,op,k,ex,res;
 if(t===1){A=R(150,999);B=R(15,99);op='+';ex=`${fmt2(A/100)}${NB}€ + ${B}${NB}ct`;res=A+B}
 else if(t===2){A=R(300,2000);B=R(100,A-50);if(B%100===0)B+=35;op='−';ex=rnd()<.5?`${fmt2(A/100)}${NB}€ − ${fmt2(B/100)}${NB}€`:`${fmt2(A/100)}${NB}€ − ${B}${NB}ct`;res=A-B}
 else if(rnd()<.5){k=R(2,9);A=R(105,999);op='·';ex=`${k} · ${fmt2(A/100)}${NB}€`;res=A*k}
 else{res=R(55,450);k=R(2,6);A=res*k;op=':';ex=`${fmt2(A/100)}${NB}€ : ${k}`}
 return {sys:'eur',kind:'fill',prompt:'Berechne und schreibe das Ergebnis in Euro (mit Komma).',parts:[ex+' =',F(res/100,'€')],hint:'Rechne alles in Cent, dann gibt es kein Komma-Chaos. Am Ende wieder in Euro: 100 ct = 1 €.',
  steps:[op==='·'?`In Cent: ${fmt2(A/100)} € = ${A} ct.`:op===':'?`In Cent: ${fmt2(A/100)} € = ${A} ct.`:`Beides in Cent: ${fmt2(A/100)} € = ${A} ct und ${B} ct.`,`Rechnen: ${A} ${op} ${op==='·'||op===':'?k:B} = ${res} ct.`,`${res} ct = <b>${fmt2(res/100)} €</b> (zwei Stellen nach dem Komma sind die Cent).`,op==='·'?`Probe: ${fmt2(res/100)} € : ${k} = ${fmt2(A/100)} € ✓`:op===':'?`Probe: ${k} · ${fmt2(res/100)} € = ${fmt2(A/100)} € ✓`:''].filter(Boolean),vis:placeTable('eur',res,'ct','€')}}
function gCalcTime(t){const [B,s]=pick([['h','min'],['min','s']]);const typ=t===1?'+':t===2?pick(['+c','+c','-']):pick(['-b','-b','+c']);let a1,a2,b1,b2;
 if(typ==='+'){a1=R(1,9);b1=R(1,9);a2=R(1,40);b2=R(1,59-a2)}
 else if(typ==='+c'){a1=R(1,B==='min'?50:9);b1=R(1,B==='min'?40:9);a2=R(20,59);b2=R(60-a2,59)}
 else if(typ==='-'){a1=R(4,12);b1=R(1,a1-1);a2=R(20,59);b2=R(0,a2-1)}
 else{a1=R(3,12);b1=R(1,a1-1);a2=R(0,30);b2=R(a2+1,59)}
 const A=a1*60+a2,Bv=b1*60+b2,add=typ[0]==='+';const res=add?A+Bv:A-Bv;const tx=(x,y)=>`${x}${NB}${B}${y?' '+y+NB+s:''}`;
 let parts,fin;
 if(B==='h'){parts=[F(Math.floor(res/60),'h'),F(res%60,'min')];fin=durTxt(res)}
 else if(add){parts=[F(Math.floor(res/3600),'h'),F(Math.floor(res/60)%60,'min'),F(res%60,'s')];fin=TMIX(res)}
 else{parts=[F(Math.floor(res/60),'min'),F(res%60,'s')];fin=TMIX(res).replace(/^(\d+) h (\d+)/,'')||TMIX(res)}
 if(B==='min'&&!add)fin=`${Math.floor(res/60)}${NB}min ${res%60}${NB}s`;
 let steps;
 if(add){const sm=a2+b2,bg=a1+b1;steps=[`${B} zu ${B}, ${s} zu ${s}: ${a1} + ${b1} = ${bg}${NB}${B} und ${a2} + ${b2} = ${sm}${NB}${s}.`];
  if(sm>=60)steps.push(`${sm}${NB}${s} sind mehr als 60${NB}${s}! 60${NB}${s} = 1${NB}${B}, also ${sm}${NB}${s} = 1${NB}${B} ${sm-60}${NB}${s}. Das ergibt ${bg+1}${NB}${B} ${sm-60}${NB}${s}.`);
  if(B==='min'&&Math.floor(res/60)>=60)steps.push(`Und ${Math.floor(res/60)} min sind mehr als 60 min: 60 min = 1 h.`);
  steps.push(`<b>Ergebnis: ${fin}</b>`)}
 else if(typ==='-'){steps=[`${B} minus ${B}: ${a1} − ${b1} = ${a1-b1}${NB}${B}. ${s} minus ${s}: ${a2} − ${b2} = ${a2-b2}${NB}${s}.`,`<b>Ergebnis: ${fin}</b>`]}
 else{const d=b2-a2;steps=[`Geh schrittweise rückwärts (wie auf einem Zeitstrahl):`,`${tx(a1,a2)} − ${b1}${NB}${B} = ${tx(a1-b1,a2)}`];if(a2)steps.push(`− ${a2}${NB}${s} = ${tx(a1-b1,0)} (volle ${B==='h'?'Stunde':'Minute'})`);steps.push(`− noch ${d}${NB}${s} = ${tx(a1-b1-1,60-d)}, denn 1${NB}${B} = 60${NB}${s}.`,`<b>Ergebnis: ${fin}</b>`)}
 steps.push('Bei der Zeit niemals wie mit Kommazahlen rechnen: 1 h = 60 min und 1 min = 60 s!');
 return {sys:'time',kind:'fill',prompt:'Berechne. Gib das Ergebnis in gemischter Schreibweise an.'+(parts.length===3?' (Gibt es keine volle Stunde, trag 0 ein.)':''),parts:[`${tx(a1,a2)} ${add?'+':'−'} ${tx(b1,b2)} =`,...parts],hint:'Achtung: 60 min = 1 h und 60 s = 1 min. Bei der Zeit rechnest du in 60er-Schritten!',steps}}
/* ---------- Zeit: Uhrzeiten, Monate ---------- */
function gClock(sk,t){const typ=t===1?pick(['fwd','dur']):t===2?pick(['fwd','dur','ana']):pick(['fwd','dur','ana']);
 if(typ==='fwd'){let s=R(6,20)*60+R(0,11)*5,d;if(t===1){d=R(1,5)*60+R(5,40);if(s%60+d%60>=60)s-=s%60}else d=R(1,10)*60+R(1,59);if(t===3){s=R(19,23)*60+R(0,59);d=R(2,10)*60+R(1,59)}
  const e=s+d;const hops=[[s,s+Math.floor(d/60)*60],[s+Math.floor(d/60)*60,e]].filter(h=>h[1]>h[0]);
  return {sys:'time',kind:'fill',prompt:'Wie spät ist es dann?',text:`Es ist <b>${hm(s)} Uhr</b>. Wie spät ist es <b>${durTxt(d)}</b> später?`,parts:[F(Math.floor(e/60)%24,':',{mod:24,w:2}),F(e%60,'Uhr',{w:2})],
   hint:'Erst die Stunden dazu, dann die Minuten. Kommst du über 60 Minuten, ist es eine Stunde später.'+(e>=1440?' Nach 24:00 Uhr beginnt der neue Tag bei 0:00 Uhr.':''),
   steps:['Erst die vollen Stunden, dann die Minuten:',`${hm(s)} + ${Math.floor(d/60)}${NB}h = ${hm(s+Math.floor(d/60)*60)} Uhr`,`${hm(s+Math.floor(d/60)*60)} + ${d%60}${NB}min = <b>${hm(e)} Uhr</b>`+((s+Math.floor(d/60)*60)%60+d%60>=60?' (über die volle Stunde: 60 min = 1 h)':''),e>=1440?'Über Mitternacht: Nach 23:59 kommt 0:00 Uhr am nächsten Tag.':''].filter(Boolean),vis:timeline(hops)}}
 let s,e,fig='',intro;
 if(typ==='dur'){s=R(6,19)*60+R(1,11)*5-R(0,4);e=s+R(45,300);if(e>=1440)e=1430;
  intro=pick([`Der Zug fährt um <b>${hm(s)} Uhr</b> ab und kommt um <b>${hm(e)} Uhr</b> an. Wie lange dauert die Fahrt?`,`Das Training beginnt um <b>${hm(s)} Uhr</b> und endet um <b>${hm(e)} Uhr</b>. Wie lange dauert es?`,`Der Film startet um <b>${hm(s)} Uhr</b> und ist um <b>${hm(e)} Uhr</b> zu Ende. Wie lange läuft er?`])}
 else{s=R(12,16)*60+R(1,11)*5;e=s+R(4,60)*5;if(e>=1440)e=1435;const h=Math.floor(e/60),m=e%60;fig=clockSVG(h,m);intro=`Es ist <b>${hm(s)} Uhr</b>. Wie viel Zeit ist vergangen bis zur abgebildeten Uhrzeit am selben Tag?`}
 const d=e-s;const hops=hopsFor(s,e);
 return {sys:'time',kind:'fill',prompt:'Bestimme die Zeitspanne.',fig,text:intro,parts:[F(Math.floor(d/60),'h'),F(d%60,'min')],hint:'Benutze den Zeitstrahl: erst bis zur nächsten vollen Stunde, dann volle Stunden, dann die restlichen Minuten.',
  steps:[typ==='ana'?`Die Uhr zeigt ${Math.floor(e/60)%12||12}:${pad2(e%60)}. Am Nachmittag ist das <b>${hm(e)} Uhr</b>.`:'',`Zeitstrahl in Sprüngen: ${hops.map(([a,b])=>`${hm(a)} → ${hm(b)}: ${durTxt(b-a)}`).join('; ')}.`,`Zusammen: <b>${durTxt(d)}</b>`].filter(Boolean),vis:timeline(hops)}}
const MON=[['Januar',31],['Februar',28],['März',31],['April',30],['Mai',31],['Juni',30],['Juli',31],['August',31],['September',30],['Oktober',31],['November',30],['Dezember',31]];
function gMonths(){const [m,d]=pick(MON);return {sys:'time',kind:'choice',prompt:'Wie viele Tage hat dieser Monat (kein Schaltjahr)?',fig:`<div class="eq"><span>${m}</span></div>`,opts:['28','30','31'],ans:['28','30','31'].indexOf(String(d)),hint:'Knöchelregel: Fäuste zusammen, Januar auf den ersten Knöchel. Knöchel = 31 Tage, Lücke = 30 (Februar 28).',steps:[`Knöchelregel: Auf einem Knöchel landet ein Monat mit 31 Tagen, in einer Lücke ein Monat mit 30 Tagen. Der Februar hat 28 Tage (im Schaltjahr 29).`,`<b>${m} hat ${d} Tage.</b>`,'Ein Jahr hat 365 Tage, ein Schaltjahr 366. Eine Woche hat immer 7 Tage.']}}
function gHowmany(sk){if(sk==='mix')sk=pick(['wt','len','time']);const D={wt:[[500,'g',3,'kg'],[2,'kg',1,'t'],[300,'mg',6,'g'],[250,'kg',1,'t'],[125,'mg',20,'g'],[250,'g',4,'kg'],[200,'g',5,'kg']],len:[[25,'cm',3,'m'],[50,'m',2,'km'],[5,'mm',4,'cm'],[20,'cm',6,'m'],[250,'m',5,'km']],time:[[15,'min',3,'h'],[20,'s',5,'min'],[6,'h',3,'d'],[45,'min',6,'h']]};
 let [p,pu,T,tu]=pick(D[sk]);const mult=pick([1,2,3]);T*=mult;const S=SYS[sk];const tot=T*S.f[tu],pc=p*S.f[pu];
 return {sys:sk,kind:'fill',prompt:'Berechne. Das Ergebnis ist eine Anzahl, also ohne Einheit.',text:`Wie oft passen <b>${p}${NB}${pu}</b> in <b>${T}${NB}${tu}</b>?`,parts:[F(tot/pc,'mal')],hint:`Bring beides in dieselbe Einheit: ${T}${NB}${tu} = ${Q(sk,tot,pu)}. Dann teilen.`,
  steps:[`Gleiche Einheit: ${T}${NB}${tu} = ${Q(sk,tot,pu)}.`,`${fmt(tot/S.f[pu])} : ${p} = <b>${fmt(tot/pc)}</b>`,'Teilt man eine Größe durch eine Größe, kommt eine <b>Anzahl</b> heraus, keine Einheit.']}}
/* ---------- Runden ---------- */
function gRound(sk,t){if(sk==='eur'){const to=pick(t===1?[1,1,10]:[1,10,100]);const c=to===1?R(105,20000):to===10?R(1001,99999):R(10001,999999);const r=Math.round(c/(to*100))*to*100;const dig=String(Math.floor(c/(to*10))%10);
  return {sys:'eur',kind:'fill',prompt:`Runde auf ${to}${NB}€.`,parts:[`${fmt2(c/100)}${NB}€ ≈`,F(r/100,'€')],hint:'Schau auf die Ziffer direkt rechts von der Rundungsstelle: 0 bis 4 abrunden, 5 bis 9 aufrunden.',
   steps:[`Rundungsstelle: ${to===1?'die Einer-Euro':to===10?'die Zehner-Euro':'die Hunderter-Euro'}. Die Ziffer rechts daneben ist <b>${dig}</b>.`,+dig>=5?`${dig} ist 5 oder mehr → <b>aufrunden</b>.`:`${dig} ist 4 oder weniger → <b>abrunden</b>.`,`<b>${fmt2(c/100)} € ≈ ${fmt(r/100)} €</b>`]}}
 const [su,bu,s2]=pick([['g','kg','wt'],['mm','m','len'],['ct','€','eur'],['m','km','len']]);const S=SYS[s2];const v=R(1000,99999);const r=Math.round(v/100)*100;const ans=r*S.f[su]/S.f[bu];const z=Math.floor(v/10)%10;
 return {sys:'mix',kind:'fill',prompt:'Runde zuerst auf Hunderter. Notiere dann in der Einheit, die in der Klammer steht.',parts:[`${fmt(v)}${NB}${su} (${bu}) ≈`,F(ans,bu)],hint:'Erst runden (Zehnerziffer anschauen), dann umrechnen. 1 kg = 1000 g, 1 m = 1000 mm, 1 € = 100 ct, 1 km = 1000 m.',
  steps:[`Auf Hunderter runden: Die Zehnerziffer ist <b>${z}</b> → ${z>=5?'aufrunden':'abrunden'}: ${fmt(v)} ≈ ${fmt(r)}${NB}${su}.`,`Umrechnen: ${fmt(r)}${NB}${su} = <b>${bu==='€'?fmt(rnd6(ans)):fmt(ans)}${NB}${bu}</b> (geteilt durch ${fmt(S.f[bu]/S.f[su])}).`],vis:stairs(s2,su,bu)}}
/* ---------- Wahr oder falsch ---------- */
const TF=[['Wenn man einen Geldbetrag in Euro in Cent umwandelt, hängt man immer zwei Nullen an.',0,'Nur bei ganzen Euro! 2,50 € = 250 ct: Hier rutscht das Komma 2 Stellen nach rechts, man hängt keine zwei Nullen an.'],
 ['Rundet man einen Geldbetrag auf ganze Euro, weicht er höchstens 50 ct ab.',1,'Stimmt: Ab 50 ct rundet man auf, darunter ab. Der Unterschied ist also nie mehr als 50 ct.'],
 ['Teilt man eine Länge durch eine Länge, ist das Ergebnis keine Länge mehr.',1,'Stimmt: 6 m : 2 m = 3. Das ist eine Anzahl („3-mal“).'],
 ['Multipliziert man eine Länge mit einer Zahl, muss diese Zahl auch eine Länge sein.',0,'Falsch: 3 · 4 m = 12 m. Die 3 ist nur eine Anzahl ohne Einheit.'],
 ['Teilt man ein Gewicht durch ein anderes Gewicht, erhält man wieder ein Gewicht.',0,'Falsch: 90 kg : 15 kg = 6. Das Ergebnis ist eine Anzahl.'],
 ['1 h hat 100 min.',0,'Falsch! 1 h = 60 min. Bei der Zeit gibt es 60er-Schritte.'],
 ['Ein halber Tag hat 12 Stunden.',1,'Stimmt: 1 d = 24 h, die Hälfte davon sind 12 h.'],
 ['Wird die Maßeinheit kleiner, wird die Maßzahl größer.',1,'Stimmt: 1 m = 100 cm. Kleinere Einheit, größere Zahl.'],
 ['2,5 h sind 2 h 50 min.',0,'Falsch: 0,5 h ist eine halbe Stunde = 30 min. Also 2,5 h = 2 h 30 min.'],
 ['0,5 kg sind 50 g.',0,'Falsch: 0,5 kg = 500 g, denn 1 kg = 1000 g.'],
 ['1 km ist das Tausendfache von 1 m.',1,'Stimmt: 1 km = 1000 m.'],
 ['Jeder Monat hat mindestens 28 Tage.',1,'Stimmt: Der kürzeste Monat ist der Februar mit 28 (im Schaltjahr 29) Tagen.'],
 ['3,6 km sind 3 km 6 m.',0,'Falsch: 3,6 km = 3 km 600 m. Die erste Stelle nach dem Komma bei km sind die Hunderter-Meter.'],
 ['1 dm = 10 cm = 100 mm.',1,'Stimmt: 1 dm = 10 cm und 1 cm = 10 mm, also 1 dm = 100 mm.'],
 ['5 ct sind 0,5 €.',0,'Falsch: 5 ct = 0,05 €. 0,50 € wären 50 ct.']];
function gTf(){const [s,tr,why]=pick(TF);return {sys:'mix',kind:'choice',prompt:'Wahr oder falsch?',fig:`<div class="stxt"><b>„${s}“</b></div>`,opts:['Wahr','Falsch'],ans:tr?0:1,hint:'Probier es mit einem Beispiel aus. Ein einziges Gegenbeispiel reicht, um „falsch“ zu beweisen.',steps:[`<b>${tr?'Wahr':'Falsch'}.</b> ${why}`]}}
/* ---------- Finde den Fehler ---------- */
function E(sys,wrong,fields,steps,hint){return {sys,kind:'fill',prompt:'Finde den Fehler! Diese Rechnung ist falsch. Wie lautet das richtige Ergebnis?',fig:`<div class="wrong">${wrong}</div>`,parts:['Richtig:',...fields],steps,hint}}
const ERR={
 eur:[()=>{const X=R(10,50);let Y=R(100,X*100-150);if(Y%100===0)Y+=35;const c=X*100-Y,w=c+100;return E('eur',`${X}${NB}€ − ${fmt2(Y/100)}${NB}€ = ${fmt2(w/100)}${NB}€`,[F(c/100,'€')],[`Rechne in Cent: ${X*100} ct − ${Y} ct = ${c} ct = <b>${fmt2(c/100)} €</b>.`,'Der Fehler: Beim Abziehen wurde vergessen, dass man sich 1 € „ausleihen“ muss. Darum ist das falsche Ergebnis genau 1 € zu groß.',`Probe: ${fmt2(c/100)} € + ${fmt2(Y/100)} € = ${X} € ✓`],'Rechne in Cent und mach die Probe.')},
  ()=>{const a=R(105,999),d=R(1,9),e=R(1,9);const b=d*100+e*10,w=a+d*100+e,c=a+b;return E('eur',`${fmt2(a/100)}${NB}€ + ${d},${e}${NB}€ = ${fmt2(w/100)}${NB}€`,[F(c/100,'€')],[`${d},${e} € heißt ${d},${e}0 €, also ${d} € ${e*10} ct und nicht ${d} € ${e} ct!`,`Richtig: ${a} ct + ${b} ct = ${c} ct = <b>${fmt2(c/100)} €</b>.`],'Wie viele Cent sind ,'+e+' €?')},
  ()=>{const d=R(2,8),p=R(d*10+1,99),w=p-d,c=p-d*10;return E('eur',`0,${pad2(p)}${NB}€ − 0,${d}${NB}€ = ${p}${NB}ct − ${d}${NB}ct = ${w}${NB}ct`,[F(c,'ct')],[`0,${d} € sind ${d*10} ct, nicht ${d} ct! Die erste Stelle nach dem Komma sind Zehner-Cent.`,`Richtig: ${p} ct − ${d*10} ct = <b>${c} ct</b>.`],`Wie viele Cent sind 0,${d} €?`)}],
 len:[()=>{const a=R(12,95),b=R(2,9)*10;return E('len',`${a}${NB}cm + ${b}${NB}dm = ${a+b}${NB}dm`,[F(a+b*10,'cm')],[`Fehler: Zwei verschiedene Einheiten wurden einfach zusammengezählt.`,`Erst umrechnen: ${b} dm = ${b*10} cm.`,`Dann: ${a} cm + ${b*10} cm = <b>${a+b*10} cm</b>.`],'Bevor man rechnet, müssen beide Angaben dieselbe Einheit haben.')},
  ()=>{const a=R(1,9)*100,x=R(1,9);return E('len',`${a}${NB}m + 0,${x}${NB}km = ${a+x*100}${NB}m`,[F(a+x*1000,'m')],[`Fehler: 0,${x} km wurde als ${x*100} m gelesen. Richtig ist 0,${x} km = ${x*1000} m (1 km = 1000 m).`,`${a} m + ${x*1000} m = <b>${a+x*1000} m</b>.`],'Wie viele Meter sind 0,'+x+' km? Denk an 1 km = 1000 m.')},
  ()=>{const k=R(2,90);return E('len',`${fmt(k*1e6)}${NB}mm = ${fmt(k/10)}${NB}km`,[F(k,'km')],['Von mm nach km: mm → cm → dm → m (:10 :10 :10 = :1000), dann m → km (:1000). Zusammen :1 000 000.',`${fmt(k*1e6)} : 1${TS}000${TS}000 = <b>${k} km</b>. Da wurde eine Null zu viel gestrichen.`],'Zähl die Stufen von mm bis km: :10, :10, :10, :1000.')},
  ()=>{const k=R(1,5),d=pick([20,25,40,50]);return E('len',`${k}${NB}km : ${d} = ${fmt(k*1000/d)}${NB}km`,[F(k*1000/d,'m')],[`Fehler: Die Rechnung ${k*1000} : ${d} gilt für <b>Meter</b>, nicht für km.`,`${k} km = ${k*1000} m. ${k*1000} m : ${d} = <b>${fmt(k*1000/d)} m</b>.`],'Wandle zuerst die km in m um und teile dann.')}],
 wt:[()=>{const k=R(11,99)*100;return E('wt',`${fmt(k)}${NB}g = ${fmt(k/100)}${NB}kg`,[F(k/1000,'kg')],['1 kg = 1000 g, also durch 1000 teilen (Komma 3 Stellen nach links), nicht durch 100.',`${fmt(k)} g = <b>${fmt(k/1000)} kg</b>.`],'Wie viele Gramm hat 1 kg?')},
  ()=>{const a=R(8,20),b=R(1,6);return E('wt',`${a}${NB}kg − ${b},5${NB}kg = ${a-b-1}${NB}kg 50${NB}g`,[F(a-b-1,'kg'),F(500,'g')],[`0,5 kg sind 500 g, nicht 50 g! (1 kg = 1000 g, die Hälfte ist 500 g.)`,`${a} kg − ${b} kg = ${a-b} kg. Davon noch 500 g weg: <b>${a-b-1} kg 500 g</b>.`],'Wie viele Gramm sind 0,5 kg?')},
  ()=>{const k=R(3,9),p=pick([12,15,20,25]);return E('wt',`${k*p}${NB}kg : ${p}${NB}kg = ${k}${NB}kg`,[F(k,'(ohne Einheit)')],[`Fehler: Gewicht durch Gewicht ergibt eine <b>Anzahl</b>, kein Gewicht.`,`${k*p} kg : ${p} kg = <b>${k}</b>, also „${k}-mal“.`],'Was kommt heraus, wenn man ein Gewicht durch ein Gewicht teilt?')}],
 time:[()=>{const m=R(5,55);return E('time',`1${NB}h ${m}${NB}min = ${100+m}${NB}min`,[F(60+m,'min')],['Fehler: 1 h wurde als 100 min gerechnet. Richtig: <b>1 h = 60 min</b>.',`60 min + ${m} min = <b>${60+m} min</b>.`],'Wie viele Minuten hat eine Stunde?')},
  ()=>{const h=R(1,5);const [dz,mn,nm]=pick([[5,30,'halbe'],[25,15,'viertel'],[75,45,'dreiviertel']]);return E('time',`${h},${dz}${NB}h = ${h}${NB}h ${dz<10?dz*10:dz}${NB}min`,[F(h,'h'),F(mn,'min')],[`Fehler: Die Ziffern nach dem Komma sind <b>keine Minuten</b>! 0,${dz} h ist eine ${nm} Stunde.`,`Eine ${nm} Stunde = ${mn} min (60 : ${nm==='halbe'?'2':nm==='viertel'?'4':'4 · 3'}).`,`Also: <b>${h} h ${mn} min</b>.`],`0,${dz} h ist welcher Teil einer Stunde?`)},
  ()=>{const h1=R(7,14),m1=R(35,55),h2=h1+R(1,3),m2=R(0,m1-10);const w=(h2*100+m2)-(h1*100+m1);const s=h1*60+m1,e=h2*60+m2;return E('time',`Von ${h1}:${pad2(m1)} Uhr bis ${h2}:${pad2(m2)} Uhr sind es ${Math.floor(w/100)}${NB}h ${w%100}${NB}min.`,[F(Math.floor((e-s)/60),'h'),F((e-s)%60,'min')],['Fehler: Da wurde wie mit normalen Zahlen subtrahiert. Aber eine Stunde hat nur 60 min, nicht 100!',`Zeitstrahl: ${hopsFor(s,e).map(([a,b])=>`${hm(a)} → ${hm(b)}: ${durTxt(b-a)}`).join('; ')}.`,`Zusammen: <b>${durTxt(e-s)}</b>.`],'Benutze einen Zeitstrahl in Sprüngen bis zur vollen Stunde.')}]};
function gErr(sk){return Object.assign(pick(ERR[sk])(),{})}
/* ---------- Sachaufgaben ---------- */
const NAMES=['Kai','Mila','Jonas','Lea','Emre','Sofia','Ben','Noah','Lina','Finn','Aylin','Luca'];
const V='<b>1. Verstehen:</b> ',RW='<b>2. Rechenweg:</b> ',AW='<b>3. Rückschau und Antwort:</b> ';
function SA(sys,t,text,parts,steps,hint,o){return Object.assign({sys,kind:'fill',prompt:'Sachaufgabe: Lies genau, rechne Schritt für Schritt.',text,parts,steps,hint:hint||'Was ist gesucht? Was ist gegeben? Schreib alles in dieselbe Einheit.'},o||{})}
const SACH={
 eur:[[1,()=>{const nm=pick(NAMES),n=R(4,10),p=pick([25,30,35,40,45]),q=R(11,19)*5,T=n*p+q,X=T<450?pick([5,10]):10,c=X*100-T;return SA('eur',1,`${nm} kauft beim Bäcker ${n} Brötchen zu je ${p}${NB}ct und eine Brezel für ${q}${NB}ct. ${nm} bezahlt mit einem ${X}-€-Schein. Wie viel Geld bekommt ${nm} zurück?`,[F(c/100,'€')],[V+'Gesucht ist das Rückgeld. Wichtig: Anzahl und Preise und der Schein.',RW+`${n} · ${p} ct = ${n*p} ct. Plus Brezel: ${n*p} + ${q} = ${T} ct.`,`Rückgeld: ${X*100} ct − ${T} ct = ${c} ct = <b>${fmt2(c/100)} €</b>.`,AW+`Probe: ${fmt2(T/100)} € + ${fmt2(c/100)} € = ${X} € ✓`])}],
  [2,()=>{const k=pick([24,25,26,28,30]),p=pick([3,4,5,6])*100+pick([0,0,50]);const tot=k*p;const A=Math.round(tot*.6/100)*100,B=tot-A;return SA('eur',2,`Die ${k} Kinder der 5b gehen in den Zoo. Für den Eintritt zahlen sie zusammen ${fmt2(A/100)}${NB}€, für das gemeinsame Eisessen ${fmt2(B/100)}${NB}€. Wie viel muss jedes Kind bezahlen?`,[F(p/100,'€')],[V+'Gesucht: Betrag pro Kind. Gegeben: zwei Gesamtbeträge und die Anzahl der Kinder.',RW+`Zusammen: ${fmt2(A/100)} € + ${fmt2(B/100)} € = ${fmt2(tot/100)} € = ${tot} ct.`,`Pro Kind: ${tot} ct : ${k} = ${p} ct = <b>${fmt2(p/100)} €</b>.`,AW+`Probe: ${k} · ${fmt2(p/100)} € = ${fmt2(tot/100)} € ✓`])}],
  [2,()=>{const T=R(10,16)*100,c=R(30,55)*10,d=R(18,32)*10;const tot=T+c+2*d;const half=tot/2;return SA('eur',2,`Bastian und Anne zahlen für ihre Kinokarten zusammen ${fmt2(T/100)}${NB}€. Dazu teilen sie sich eine Tüte Popcorn für ${fmt2(c/100)}${NB}€ und kaufen zwei Getränke für je ${fmt2(d/100)}${NB}€. Sie teilen alles gerecht. Wie viel gibt jeder aus?`,[F(half/100,'€')],[V+'Gesucht: Ausgaben pro Person. Alles wird gerecht durch 2 geteilt.',RW+`Getränke: 2 · ${fmt2(d/100)} € = ${fmt2(2*d/100)} €.`,`Alles zusammen: ${fmt2(T/100)} + ${fmt2(c/100)} + ${fmt2(2*d/100)} = ${fmt2(tot/100)} €.`,`Pro Person: ${fmt2(tot/100)} € : 2 = <b>${fmt2(half/100)} €</b>.`,AW+`Probe: 2 · ${fmt2(half/100)} € = ${fmt2(tot/100)} € ✓`])}],
  [3,()=>{const nm=pick(NAMES),P=R(30,60)*10-1,S=R(100,250),G=pick([20,30,50]),M=pick([8,10,12,15]);const rest=P-S-G;const mo=Math.ceil(rest/M);return SA('eur',3,`${nm} möchte sich ein Fahrrad für ${P}${NB}€ kaufen und hat schon ${S}${NB}€ gespart. Oma schenkt ${G}${NB}€ dazu. Jeden Monat kann ${nm} ${M}${NB}€ sparen. Wie viele Monate muss ${nm} noch sparen, bis das Geld reicht?`,[F(mo,'Monate')],[V+'Gesucht: Anzahl der Monate. Gegeben: Preis, Erspartes, Geschenk, Sparbetrag pro Monat.',RW+`Es fehlen noch: ${P} − ${S} − ${G} = ${rest} €.`,`${rest} : ${M} = ${Math.floor(rest/M)} Rest ${rest%M}.`+(rest%M?` Nach ${Math.floor(rest/M)} Monaten fehlen also noch ${rest%M} €, darum braucht es <b>${mo} Monate</b>.`:` Genau <b>${mo} Monate</b>.`),AW+`Probe: ${S} + ${G} + ${mo} · ${M} = ${S+G+mo*M} € ≥ ${P} € ✓`],'Rechne erst aus, wie viel Geld noch fehlt. Achtung beim Rest!')}],
  [3,()=>{const k=pick([80,90,100,110]),s=pick([40,50,60]),n=R(5,12);const c=2*k+s;const B=n*c+R(0,c-10);return SA('eur',3,`Leni hat ${fmt2(B/100)}${NB}€. Wie oft kann sie davon Eis essen gehen, wenn sie immer zwei Kugeln zu je ${fmt2(k/100)}${NB}€ mit Sahne für ${fmt2(s/100)}${NB}€ bestellt?`,[F(n,'-mal')],[V+'Gesucht: wie oft. Erst den Preis für einen Eisbesuch ausrechnen.',RW+`Ein Besuch: 2 · ${k} ct + ${s} ct = ${c} ct.`,`${B} ct : ${c} ct = ${n} Rest ${B-n*c} ct → <b>${n}-mal</b>.`,AW+`${n} · ${fmt2(c/100)} € = ${fmt2(n*c/100)} € ≤ ${fmt2(B/100)} € ✓`])}]],
 len:[[2,()=>{const n=R(3,6),b=pick([40,50,80,120,250]);return SA('len',2,`Christoph läuft beim Crosslauf ${n}-mal die 1${NB}km ${b}${NB}m lange Runde. Wie lang ist seine Strecke? Gib sie in Metern an.`,[F(n*(1000+b),'m')],[V+`Gesucht: Gesamtstrecke in m.`,RW+`1 km ${b} m = 1000 m + ${b} m = ${1000+b} m.`,`${n} · ${1000+b} m = <b>${fmt(n*(1000+b))} m</b>.`,AW+`Das sind ${MIX('len',n*(1000+b)*1000,'km','m')}.`])}],
  [2,()=>{const n=R(5,9),b=pick([20,30,50,60]);const tot=n*(400+b);return SA('len',2,`Auf einen Autozug-Waggon passen ${n} Autos von je 4${NB}m ${b}${NB}cm Länge hintereinander. Wie lang ist der Waggon mindestens?`,[F(Math.floor(tot/100),'m'),F(tot%100,'cm')],[V+'Gesucht: Gesamtlänge aller Autos.',RW+`4 m ${b} cm = ${400+b} cm.`,`${n} · ${400+b} cm = ${tot} cm = <b>${MIX('len',tot*10,'m','cm')}</b>.`,AW+'Der Waggon muss mindestens so lang sein.'])}],
  [3,()=>{const c=pick([5,6,7,8]),n=R(20,60);const L=c*n;return SA('len',3,`Wie viele ${c}${NB}cm lange Streichhölzer braucht man, um eine Strecke von ${fmt(L/100)}${NB}m zu legen?`,[F(n,'Stück')],[V+'Gesucht: Anzahl der Streichhölzer.',RW+`Gleiche Einheit: ${fmt(L/100)} m = ${L} cm.`,`${L} cm : ${c} cm = <b>${n}</b>.`,AW+`Probe: ${n} · ${c} cm = ${L} cm ✓`])}],
  [3,()=>{const k=R(3,5),r=R(2,3);const tot=1000+k*800+(k-1)*200+r*400;return SA('len',3,`Moritz trainiert auf der 400-m-Bahn: 1${NB}km einlaufen, dann ${k}-mal 800${NB}m, dazwischen je 200${NB}m Trabpause, zum Schluss ${r} Runden auslaufen. Wie viele Kilometer läuft er insgesamt?`,[F(tot/1000,'km')],[V+`Gesucht: Gesamtstrecke in km. Achtung: Bei ${k} Läufen gibt es nur ${k-1} Pausen dazwischen!`,RW+`1000 m + ${k} · 800 m + ${k-1} · 200 m + ${r} · 400 m`,`= 1000 + ${k*800} + ${(k-1)*200} + ${r*400} = ${tot} m.`,`${tot} m = <b>${fmt(tot/1000)} km</b>.`,AW+'Kommazahl in km: Komma 3 Stellen nach links.'])}],
  [3,()=>{const [f,j]=pick([[2,30],[2,40],[2,60],[3,30],[3,60],[4,40],[4,60]]),h=pick([150,160,170,180]);const x=j*10/f;const res=h*x/100;return SA('len',3,`Ein Floh ist ungefähr ${f}${NB}mm groß und springt ${j}${NB}cm hoch. Wie hoch könnte ein ${fmt(h/100)}${NB}m großer Mensch springen, wenn er so stark wäre wie ein Floh? Gib das Ergebnis in Metern an.`,[F(res,'m')],[V+'Erst herausfinden, das Wievielfache seiner Größe der Floh springt.',RW+`${j} cm = ${j*10} mm. ${j*10} mm : ${f} mm = ${fmt(x)} → der Floh springt das ${fmt(x)}-fache seiner Größe.`,`Mensch: ${x} · ${fmt(h/100)} m = <b>${fmt(res)} m</b>.`,AW+'Ganz schön hoch, oder?'])}]],
 wt:[[1,()=>{const n=R(30,60),g=pick([100,120,125,150]);return SA('wt',1,`In der Mensa essen ${n} Kinder Nudeln. Man rechnet mit ${g}${NB}g Nudeln pro Person. Wie viele Kilogramm Nudeln werden gebraucht?`,[F(n*g/1000,'kg')],[V+'Gesucht: Nudeln insgesamt in kg.',RW+`${n} · ${g} g = ${n*g} g.`,`${n*g} g = <b>${fmt(n*g/1000)} kg</b> (1 kg = 1000 g).`,AW+'Sinnvolle Menge für eine Mensa ✓'])}],
  [2,()=>{const z=R(8,25);return SA('wt',2,`Früher sagte man Zentner und Pfund: 1${NB}Ztr = 50${NB}kg und 1${NB}Pfd = 500${NB}g. Bauer Schulze erntet ${z} Zentner Kartoffeln. Wie viele Kilogramm sind das?`,[F(z*50,'kg')],[V+'Gesucht: kg. Gegeben: 1 Ztr = 50 kg.',RW+`${z} · 50 kg = <b>${z*50} kg</b>.`,AW+`Das sind ${z*100} Pfund.`])}],
  [2,()=>{const kg=pick([5,6,6.5,7.5]),p=pick([250,125]);const n=kg*1000/p;return SA('wt',2,`Eine Person isst im Jahr etwa ${fmt(kg)}${NB}kg Butter. Wie vielen Packungen zu ${p}${NB}g entspricht das?`,[F(n,'Packungen')],[V+'Gesucht: Anzahl der Packungen.',RW+`${fmt(kg)} kg = ${kg*1000} g.`,`${kg*1000} g : ${p} g = <b>${n}</b>.`,AW+`Probe: ${n} · ${p} g = ${kg*1000} g ✓`])}],
  [3,()=>{const S=pick([2,2.5,3]),g=pick([80,90,110,120]);const d=Math.floor(S*1000/g);return SA('wt',3,`Janas Katze bekommt jeden Tag ${g}${NB}g Trockenfutter. Wie viele volle Tage reicht ein ${fmt(S)}-kg-Sack?`,[F(d,'Tage')],[V+'Gesucht: Anzahl voller Tage.',RW+`${fmt(S)} kg = ${S*1000} g.`,`${S*1000} : ${g} = ${d} Rest ${S*1000-d*g}. Der Rest reicht nicht für einen ganzen Tag → <b>${d} Tage</b>.`,AW+`Reicht das für 4 Wochen (28 Tage)? ${d>=28?'Ja.':'Nein!'}`])}],
  [3,()=>{const a=R(1100,1600),add=R(25,60)*10,p=pick([10,20,25]);const cost=add*p;return SA('wt',3,`Familie Frisch kauft Natursteine für ${p}${NB}ct pro kg. Ihr Auto wiegt vorher ${fmt(a/1000)}${NB}t und mit den Steinen ${fmt((a+add)/1000)}${NB}t. Wie viel bezahlt die Familie?`,[F(cost/100,'€')],[V+'Gesucht: Preis. Erst das Gewicht der Steine ausrechnen.',RW+`${fmt((a+add)/1000)} t = ${a+add} kg, ${fmt(a/1000)} t = ${a} kg.`,`Steine: ${a+add} − ${a} = ${add} kg.`,`Preis: ${add} · ${p} ct = ${cost} ct = <b>${fmt2(cost/100)} €</b>.`,AW+'Erst alles in kg, dann rechnen ✓'])}]],
 time:[[2,()=>{const nm=pick(NAMES),s=R(15,17)*60+R(0,11)*5,e=s+R(9,15)*5+R(1,2)*60,k=pick([1,2]);const d=e-s-k*5;return SA('time',2,`Es ist ${hm(s)} Uhr. ${nm} muss um ${hm(e)} Uhr mit Lernen fertig sein und plant ${k===1?'eine':'zwei'} 5-minütige Pause${k>1?'n':''} ein. Wie viele Minuten kann ${nm} Vokabeln lernen?`,[F(d,'min')],[V+'Gesucht: reine Lernzeit in Minuten.',RW+`Zeitspanne ${hm(s)} bis ${hm(e)}: ${durTxt(e-s)} = ${e-s} min.`,`Minus Pausen: ${e-s} − ${k*5} = <b>${d} min</b>.`,AW+'Pausen nicht vergessen ✓'],null,{vis:timeline(hopsFor(s,e))})}],
  [2,()=>{const h=R(40,50),m=R(30,40),q=pick([1.25,1.5]);const H=6*h,M=7*m,T=4*q*60;const L=[['Hanna',H],['Mieke',M],['Tim',T]].sort((a,b)=>b[1]-a[1]);if(L[0][1]===L[1][1])return SACH.time[0][1]();return {sys:'time',kind:'choice',prompt:'Sachaufgabe: Wer übt pro Woche am längsten?',text:`Hanna übt jeden Tag außer sonntags ${h}${NB}min Geige. Mieke übt täglich ${m}${NB}min. Tim übt viermal pro Woche jeweils ${q===1.25?'eineinviertel':'eineinhalb'} Stunden.`,opts:['Hanna','Mieke','Tim'],ans:['Hanna','Mieke','Tim'].indexOf(L[0][0]),hint:'Rechne für alle drei die Minuten pro Woche aus. Eine Woche hat 7 Tage.',steps:[`Hanna: 6 Tage · ${h} min = ${H} min.`,`Mieke: 7 Tage · ${m} min = ${M} min.`,`Tim: ${q===1.25?'eineinviertel':'eineinhalb'} h = ${q*60} min, 4 · ${q*60} min = ${T} min.`,`<b>${L[0][0]} übt am längsten (${L[0][1]} min).</b>`]}}],
  [3,()=>{const d=pick([20,25,30,35]),s=R(14,17)*60+R(0,59),e=s+R(150,260);const T=e-s,n=Math.floor(T/d);return SA('time',3,`Hannah hört im Zug Hörgeschichten, die immer ${d}${NB}min dauern. Der Zug fährt um ${hm(s)} Uhr ab und kommt um ${hm(e)} Uhr an. Wie viele Geschichten kann sie vollständig hören?`,[F(n,'Geschichten')],[V+'Gesucht: Anzahl vollständiger Geschichten.',RW+`Fahrzeit: ${hopsFor(s,e).map(([a,b])=>durTxt(b-a)).join(' + ')} = ${durTxt(T)} = ${T} min.`,`${T} : ${d} = ${n} Rest ${T-n*d} → <b>${n} Geschichten</b> (die nächste wird nicht fertig).`,AW+`${n} · ${d} min = ${n*d} min ≤ ${T} min ✓`],null,{vis:timeline(hopsFor(s,e)),key:'hoer'})}],
  [3,()=>{const st=pick([475,480,490]),p1=pick([5,10]),p2=pick([15,20,25]);const e=st+6*45+3*0+2*p1+2*p2-(p1);/* nach 1.,3.,5. Stunde p1 (nur 1. und 3. zählen, nach der 6. keine), nach 2. und 4. p2 */const end=st+6*45+2*p1+2*p2+p1;return SA('time',3,`Johns Unterricht beginnt um ${hm(st)} Uhr. Er hat sechs Schulstunden zu je 45${NB}min. Nach der 1., 3. und 5. Stunde ist je ${p1}${NB}min Pause, nach der 2. und 4. Stunde je ${p2}${NB}min. Wann endet sein Schultag?`,[F(Math.floor(end/60)%24,':',{mod:24,w:2}),F(end%60,'Uhr',{w:2})],[V+'Gesucht: Uhrzeit am Ende. Alles zusammenzählen: Unterricht + Pausen.',RW+`Unterricht: 6 · 45 min = 270 min. Pausen: 3 · ${p1} + 2 · ${p2} = ${3*p1+2*p2} min.`,`Zusammen ${270+3*p1+2*p2} min = ${durTxt(270+3*p1+2*p2)}.`,`${hm(st)} + ${durTxt(270+3*p1+2*p2)} = <b>${hm(end)} Uhr</b>.`,AW+'Uhrzeit am Mittag passt ✓'])}],
  [3,()=>{const s=R(8,11)*60+R(0,59),dl=R(8,25),e=s+dl+R(140,230);const d=e-(s+dl);return SA('time',3,`Ein Zug soll um ${hm(s)} Uhr abfahren, fährt aber mit ${dl}${NB}min Verspätung ab. Er kommt um ${hm(e)} Uhr an. Wie lange dauert die Fahrt?`,[F(Math.floor(d/60),'h'),F(d%60,'min')],[V+'Gesucht: Fahrtdauer ab der echten Abfahrt.',RW+`Echte Abfahrt: ${hm(s)} + ${dl} min = ${hm(s+dl)} Uhr.`,`Zeitstrahl ${hm(s+dl)} → ${hm(e)}: ${hopsFor(s+dl,e).map(([a,b])=>durTxt(b-a)).join(' + ')} = <b>${durTxt(d)}</b>.`,AW+'Verspätung zuerst einrechnen ✓'],null,{vis:timeline(hopsFor(s+dl,e))})}]],
 mix:[[2,()=>{const p=pick([200,250,300,350]);const five=4*p;const save=p-five/5;return SA('mix',2,`Peter geht schwimmen. Die Einzelkarte kostet ${fmt2(p/100)}${NB}€. Eine Fünferkarte ist viermal so teuer wie eine Einzelkarte. Wie viel Geld spart er pro Besuch mit der Fünferkarte?`,[F(save/100,'€')],[V+'Gesucht: Ersparnis pro Besuch.',RW+`Fünferkarte: 4 · ${fmt2(p/100)} € = ${fmt2(five/100)} €.`,`Pro Besuch: ${fmt2(five/100)} € : 5 = ${fmt2(five/500)} €.`,`Ersparnis: ${fmt2(p/100)} € − ${fmt2(five/500)} € = <b>${fmt2(save/100)} €</b>.`,AW+'Fünf Besuche zum Preis von vier ✓'])}],
  [3,()=>{const r=R(2,4);const tot=(7*r+21)*400;return SA('mix',3,`Kai trainiert Langlauf auf der 400-m-Bahn. Am ersten Tag läuft er ${r} Runden, an jedem weiteren Tag eine Runde mehr. Wie viele Kilometer schafft er in einer Woche (7 Tage)?`,[F(tot/1000,'km')],[V+'Gesucht: Strecke einer Woche in km.',RW+`Runden: ${Array.from({length:7},(_,i)=>r+i).join(' + ')} = ${7*r+21} Runden.`,`${7*r+21} · 400 m = ${tot} m = <b>${fmt(tot/1000)} km</b>.`,AW+'Komma 3 Stellen nach links für km ✓'])}],
  [2,()=>pick(SACH.eur)[1]()],[2,()=>SACH.time[0][1]()],[2,()=>pick(SACH.wt)[1]()],[3,()=>pick(SACH.len)[1]()],[3,()=>SACH.time[2][1]()]]};
function gSach(sk,t,key){if(key==='hoer')return SACH.time[2][1]();const L=SACH[sk]||SACH.mix;let c=L.filter(x=>x[0]===t);if(!c.length)c=L.filter(x=>x[0]<=t);if(!c.length)c=L;return pick(c)[1]()}
function gLotto(){const W=pick([600,900,1200]),H=pick([80,100,120,150]);const n2=W*1000/3,v2=n2*2,n10=H*1000/2,v10=n10*10;const ans=v2>v10?0:v2<v10?1:2;
 return {sys:'mix',kind:'choice',prompt:'Endboss-Knobelei: Für welchen Gewinn entscheidest du dich?',text:`Bei einer Lotterie kannst du wählen: Entweder so viele 2-ct-Münzen, dass damit ein ${W}${NB}kg schweres Auto aufgewogen wird, oder so viele 10-ct-Münzen, dass du damit einen ${H}${NB}m hohen Turm stapeln kannst. Eine 2-ct-Münze wiegt ca. 3${NB}g, eine 10-ct-Münze ist ca. 2${NB}mm dick.`,opts:['2-ct-Münzen (Auto)','10-ct-Münzen (Turm)','Beide gleich viel'],ans,
  hint:'Rechne für beide Gewinne aus, wie viele Münzen es sind, und dann, wie viel Geld das ist. Gleiche Einheiten: kg in g, m in mm.',
  steps:[`Auto: ${W} kg = ${fmt(W*1000)} g. ${fmt(W*1000)} g : 3 g = ${fmt(n2)} Münzen. ${fmt(n2)} · 2 ct = ${fmt(v2)} ct = <b>${fmt(v2/100)} €</b>.`,`Turm: ${H} m = ${fmt(H*1000)} mm. ${fmt(H*1000)} mm : 2 mm = ${fmt(n10)} Münzen. ${fmt(n10)} · 10 ct = ${fmt(v10)} ct = <b>${fmt(v10/100)} €</b>.`,`<b>${['Die 2-ct-Münzen bringen mehr.','Die 10-ct-Münzen bringen mehr.','Beide sind gleich viel wert.'][ans]}</b>`]}}
const GEN={conv:gConv,fill:gFill,sense:gSense,match:gMatch,cmp:gCmp,three:gThree,calc:gCalc,order:gOrder,same:gSame,odd:gOdd,err:gErr,sach:gSach,round:gRound,tf:gTf,clock:gClock,months:gMonths,howmany:gHowmany,lotto:gLotto};
const SELF_MIX=['cmp','order','same','odd','round','tf','sach','howmany','lotto'];
function make(g,sk,t,key){let s=sk;if(s==='mix'&&!SELF_MIX.includes(g))s=pick(['len','wt','time','eur']);if(g==='fill'&&s==='eur')s='len';
 const task=GEN[g](s,t,key);task.g=g;task.sys=task.sys||s;task.skill=g+':'+task.sys;task.tier=t;task.uid=rnd().toString(36).slice(2);return task}
function ansText(t){if(t.kind==='fill')return t.parts.filter(p=>typeof p!=='string').map(p=>(p.mod||p.suf==='Uhr'&&p.w===2?pad2(p.ans):/^€/.test(p.suf)&&!Number.isInteger(p.ans)?fmt2(p.ans):fmt(p.ans))+(p.suf?(p.suf===':'?':':' '+p.suf):'')).join(' ').replace(/: /g,':');
 if(t.kind==='choice')return t.opts[t.ans];if(t.kind==='order')return t.ord.map(i=>t.items[i]).join(t.asc?' < ':' > ');if(t.kind==='match')return t.left.map((l,i)=>l+' – '+t.right[t.pairs[i]]).join('; ');return ''}

export { NB, TS, rnd6, fmt, fmt2, pad2, SYS, Q, MIX, TMIX, F, reps, val, stairs, placeTable, hm, durTxt, hopsFor, timeline, clockSVG, GEN, make, ansText, MATCH, SENSE, TF, NAMES, SACH, ERR, CP };
