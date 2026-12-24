"use strict";
/* KaraokeStudio, nya gränssnittet. Motorn (ljud, AI, text, lagring) ligger i index.html och anropas härifrån.
   Tre utseenden delar samma logik: Rösterna (3D-gestalter), Textarket (raderna) och Banden (tyg). */
if(V2.on){
const G=i=>document.getElementById(i),root=document.documentElement,mix2=(a,b,t)=>a+(b-a)*t,cl=(v,a=0,b=1)=>Math.min(b,Math.max(a,v));
const still=matchMedia("(prefers-reduced-motion:reduce)").matches;
const ST=[["lead","Huvudsång"],["kor","Kör"],["inst","Musik"]],SN=Object.fromEntries(ST),ORD=["kor","lead","inst"];
const LOOK=[["rost","Rösterna"],["ark","Textarket"],["band","Banden"]];
const DUO=["Ta bort mannens röst, behåll kvinnans","Ta bort kvinnans röst, behåll mannens"];
const CHIPS=["Ta bort huvudsången, behåll kören","Jag tar refrängen, originalet tar versen","Varannan rad är min","Lämna rösten svagt som stöd","Sänk två tonsteg och ta det lugnare","Återställ allt"];
const svg=p=>`<svg viewBox="0 0 24 24" aria-hidden="true">${p}</svg>`,IP=svg('<path d="M8 5v14l11-7z"/>'),IS=svg('<path d="M7 5h4v14H7zM13 5h4v14h-4z"/>');
const el=document.createElement("div");el.id="v2";
el.innerHTML=`<canvas id="gl" aria-hidden="true"></canvas><div id="vArk"></div><div id="vTop"></div>
<button id="vNow" aria-label="Byt låt"><span></span>${svg('<path d="M6 9l6 6 6-6"/>')}</button>
<section id="vLyr"><span id="vWho"></span><div id="vL1"></div><div id="vL2"></div><div id="vDots" hidden><i></i><i></i><i></i></div><button id="vAdd" hidden>Lägg in texten</button></section>
<div id="vTags">${ST.map(([s,n])=>`<button data-s="${s}"><span>${n}</span><small></small></button>`).join("")}</div>
<div id="vRows">${ORD.map(s=>`<label data-s="${s}"><span>${SN[s]}</span><output></output><input type="range" min="0" max="100" value="100" aria-label="${SN[s]}, nivå"></label>`).join("")}</div>
<section id="vEmpty"><h1>Vilken låt vill du sjunga?</h1><p>Välj en fil från telefonen. Appen tar bort sången och lägger texten i takt.</p><label>Välj låtar<input type="file" id="vFile" multiple accept="audio/*,video/*,.mp3,.wav,.m4a,.aac,.flac,.ogg,.opus,.mp4,.mov,.webm,.mkv"></label></section>
<section id="vDock">
 <div id="vSay" aria-live="polite"><p id="vAns"></p><button id="vAct" hidden></button></div><div id="vJob" hidden><i></i></div>
 <div id="vChips">${CHIPS.map(c=>`<button type="button">${c}</button>`).join("")}</div>
 <form id="vF"><input id="vQ" autocomplete="off" enterkeyhint="send" maxlength="400" aria-label="Beskriv vad som ska hända med rösterna" placeholder="Ta bort rösten men behåll …"><button type="button" class="ic" id="vMic" hidden aria-label="Prata in">${svg('<rect x="9" y="3" width="6" height="11" rx="3"/><path d="M5 11a7 7 0 0 0 14 0M12 18v3"/>')}</button><button class="ic fill" aria-label="Skicka">${svg('<path d="M12 19V5M6 11l6-6 6 6"/>')}</button></form>
 <div id="vTune"><div><button id="vKd" aria-label="Sänk tonarten">−</button><span id="vKv"></span><button id="vKu" aria-label="Höj tonarten">+</button></div><div><button id="vTd" aria-label="Långsammare">−</button><span id="vTv"></span><button id="vTu" aria-label="Snabbare">+</button></div></div>
 <div id="vBar"><button class="ic fill" id="vPlay" aria-label="Spela">${IP}</button><input type="range" id="vSeek" min="0" max="1000" step="1" value="0" aria-label="Plats i låten"><time id="vT">0:00</time><button id="vSing">Sjung</button></div>
 <nav id="vNav"><button data-sh="sh-lib">Låtar</button><button data-sh="sh-text">Text</button><button data-sh="sh-look">Utseende</button><button data-sh="sh-save">Spara</button><button data-sh="sh-more">Mer</button></nav>
</section>`;
document.body.insertBefore(el,document.body.firstChild);
delete root.dataset.theme;

/* ── mixen: varje spår har en nivå per textrad ── */
let LN=[],starts=[],con=LS.get("ks_look","rost"),singing=false,follow=true,shown="",hist=[],histId=null;
if(!LOOK.some(l=>l[0]===con))con="rost";
const n1=()=>Math.max(1,LN.length);
const split=()=>!!(baseBufs&&baseBufs.kor);
function plan(){
  if(!cur)return null;const n=n1();let p=cur.plan;
  if(!p)p=cur.plan={lead:Array(n).fill(0),kor:Array(n).fill(0),inst:Array(n).fill(1)};
  for(const[s]of ST){const a=p[s];if(a.length!==n){const same=a.every(x=>x===a[0]);p[s]=Array.from({length:n},(_,i)=>same?a[0]:(a[i]??a[a.length-1]));}}
  return p;
}
function lineAt(t){let lo=0,hi=starts.length-1,r=0;while(lo<=hi){const m=(lo+hi)>>1;if(starts[m]<=t){r=m;lo=m+1;}else hi=m-1;}return r;}
const lv=(s,t)=>{const p=cur&&cur.plan;if(!p)return s==="inst"?1:0;const a=p[s];return a[Math.min(a.length-1,lineAt(t+.15))]??1;};
V2.gain=(ch,t)=>lv(ch==="voc"?"lead":ch==="kor"?"kor":"inst",t);
/* det som syns: utan uppdelning följer kören huvudsången */
const see=(s,t)=>s==="kor"?(cur&&cur.kor==="none"?0:split()?lv("kor",t):lv("lead",t)):lv(s,t);
setInterval(()=>{if(playing&&nodes&&V2.on)applyGains();},45);
const snap=()=>JSON.stringify({p:plan(),semi,tempo});
function push(){if(!cur)return;if(histId!==cur.id){hist=[];histId=cur.id;}hist.push(snap());if(hist.length>40)hist.shift();}
const setKey=v=>{semi=cl(Math.round(v),-12,12);semiKnob.set(semi);liveChange();tune();};
const setTem=v=>{tempo=cl(Math.round(v*20)/20,.5,1.5);tempoKnob.set(tempo);liveChange();tune();};
function undo(){const j=hist.pop();if(!j||!cur)return;const o=JSON.parse(j);cur.plan=o.p;if(o.semi!==semi)setKey(o.semi);if(o.tempo!==tempo)setTem(o.tempo);did();say("Ångrat.");}
function did(){if(cur)saveRec(cur);applyGains();rowsUI();labels(true);shown="";needSplit();}
/* kören måste räknas fram när huvudsång och kör ska behandlas olika */
function needSplit(){
  const p=cur&&cur.plan;if(!p||split()||cur.kor==="none"||!analyzed)return;
  if(!p.lead.some((x,i)=>Math.abs(x-p.kor[i])>.05&&(x<.5)!==(p.kor[i]<.5)&&p.kor[i]>.05))return;
  if(!stereo)return;
  splitVoices(true).then(ok=>{if(ok)say(cur.kor==="none"?"Hittade ingen kör i den här låten.":"Huvudsång och kör är uppdelade.");});
}

/* ── rader och ordtider ── */
const chor=i=>{const s=cur&&cur.sec&&cur.sec.length===LN.length?cur.sec[i]:null;if(s)return/chorus|refr|hook|kertos/i.test(s);return LN[i].rep;};
const secN=s=>{const m=String(s).toLowerCase(),n=(m.match(/\d+/)||[""])[0];const k=[[/pre.?chorus/,"Brygga till refräng"],[/chorus|refr|hook|kertos/,"Refräng"],[/verse|vers/,"Vers"],[/bridge|brygga|stick/,"Stick"],[/intro/,"Intro"],[/outro/,"Outro"]].find(x=>x[0].test(m));return k?k[1]+(n?" "+n:""):String(s);};
function build(){
  const norm=t=>t.toLowerCase().replace(/[^\p{L}\p{N} ]/gu,"").trim(),c={};lyrSorted.forEach(l=>{const k=norm(l.t);c[k]=(c[k]||0)+1;});
  LN=lyrSorted.map((l,i)=>{
    const ws=(l.t.trim()||"♪").split(/\s+/),nx=lyrSorted[i+1],span=nx?nx.s-l.s:6;let st=l.w,end=l.e;
    if(!st||st.length!==ws.length){const q=ws.map(sylW),tot=q.reduce((a,b)=>a+b,0),d=Math.min(span,8)*.88;let k=0;st=q.map(x=>{const v=k/tot*d;k+=x;return v;});end=l.brk&&l.e?l.e:d;}
    if(end==null)end=st[st.length-1]+.6;
    return{s:l.s,ws,st,end,t:l.t,rep:c[norm(l.t)]>1};
  });
  starts=LN.map((l,i)=>i?l.s+lyrOffset-.2:-1e9);
}
const span=l=>l.ws.map(w=>{const x=document.createElement("span");x.className="w";x.textContent=w;return x;});
function paint(l,els,tt){const r=tt-l.s,n=l.ws.length;for(let j=0;j<n&&j<els.length;j++){const a=l.st[j],b=j+1<n?l.st[j+1]:l.end,p=cl((r-a)/Math.max(.1,(b-a)*.9));const v=100-100*p;if(els[j]._v!==v){els[j]._v=v;els[j].style.backgroundPosition=v+"% 0";}}}
const who=i=>{const p=cur.plan;return p.lead[i]>.4?"orig":split()&&chor(i)&&p.kor[i]>.4?"kor":"du";};
const WT={orig:"Originalet",du:"Du",kor:"Du och kören"};
/* ── man eller kvinna, per rad: "m", "k", "b" (båda) eller "" (vet inte) ── */
let SEX=[],KSEX=[];const GN={m:"Mannen",k:"Kvinnan",b:"Båda"};
V2.segs=()=>LN.map(l=>[l.s+lyrOffset-.05,l.s+lyrOffset+Math.max(.8,Math.min(12,l.end))]);
V2.voxKey=()=>(split()?"2|":"1|")+LN.map(l=>Math.round((l.s+lyrOffset)*4)).join();
const secSex=s=>{if(!s)return"";const x=s.toLowerCase(),k=/female|woman|girl|kvinn|tjej/.test(x),m=/(^|[^e])male|(^|[^o])\bman\b|\bboy|\bmen\b|mans?röst|kille/.test(x);return/both|duet|båda|together|tillsammans/.test(x)||(k&&m)?"b":k?"k":m?"m":"";};
function sexes(){
  const v=cur&&cur.vox,ok=v&&v.lead&&v.lead.length===LN.length,fx=cur&&cur.voxFix||[],sec=cur&&cur.sec&&cur.sec.length===LN.length?cur.sec:[];
  const g=x=>x==null?"":x<-.8?"m":x>.8?"k":"?";
  SEX=LN.map((_,i)=>ok?g(v.lead[i]):"");KSEX=LN.map((_,i)=>ok&&v.kor?g(v.kor[i]).replace("?",""):"");
  /* osäkra rader följer grannen i samma del */
  SEX=SEX.map((x,i)=>{if(x&&x!=="?")return x;if(!ok)return"";for(let d=1;d<4;d++)for(const j of[i-d,i+d])if(SEX[j]&&SEX[j]!=="?"&&sec[j]===sec[i])return SEX[j];return"";});
  /* enstaka avvikande rader är oftast felhörda: kräv minst två rader och 15 % för att kalla det duett */
  if(ok){const m=SEX.filter(x=>x==="m").length,k=SEX.filter(x=>x==="k").length,lo=Math.min(m,k);if(lo&&lo<Math.max(2,LN.length*.15)){const w=m>k?"m":"k";SEX=SEX.map(x=>x?w:x);}}
  SEX=SEX.map((x,i)=>fx[i]||secSex(sec[i])||x);
}
const duet=()=>SEX.some(x=>x==="m"||x==="b")&&SEX.some(x=>x==="k"||x==="b");
const lab=i=>{const w=who(i),d=duet();return w==="orig"?(d&&GN[SEX[i]]||WT.orig):d&&SEX[i]&&SEX[i]!=="b"?WT[w]+", "+(SEX[i]==="m"?"mannens":"kvinnans")+" rad":WT[w];};
V2.fix=i=>{sexes();$("fixVox").querySelectorAll("button").forEach(b=>b.setAttribute("aria-pressed",b.dataset.g===SEX[i]));};
let voxT=0;function hear(){clearTimeout(voxT);voxT=setTimeout(()=>{if(cur&&!playing&&!fgBusy()&&cur.lyrState==="synced"&&ai.state==="done"&&!cur.instr&&!(cur.vox&&cur.vox.key===V2.voxKey())&&Date.now()>(hear.wait||0))hearVoices(false).then(ok=>{if(!ok)hear.wait=Date.now()+120000;});},4000);}
let rows=[];
function ark(){
  const A=G("vArk");A.textContent="";rows=[];const sec=cur&&cur.sec&&cur.sec.length===LN.length?cur.sec:null;let last=null;
  LN.forEach((l,i)=>{
    if(sec&&sec[i]!==last){last=sec[i];if(last){const h=document.createElement("h2");h.textContent=secN(last);A.append(h);}}
    const b=document.createElement("button");b.type="button";b.dataset.i=i;b.append(...span(l),document.createElement("small"));A.append(b);rows.push(b);
  });rowsUI();
}
function rowsUI(){if(cur&&plan())rows.forEach((b,i)=>{const w=who(i);b.dataset.w=w;const t=lab(i);if(b.lastChild.textContent!==t)b.lastChild.textContent=t;});}
let arkKey="";
V2.changed=()=>{build();if(cur)plan();sexes();hear();const k=(cur?cur.id:"")+"|"+(cur&&cur.sec||"")+"|"+LN.map(l=>l.t).join("\n");if(k!==arkKey){arkKey=k;ark();}else rowsUI();shown="";V2.song();labels(true);chips();};
V2.song=()=>{
  const has=!!cur;el.classList.toggle("song",has);el.classList.toggle("has",has&&LN.length>0);
  G("vEmpty").hidden=has;G("vNow").hidden=!has;if(!has&&singing)sing(false);
  if(has)G("vNow").firstChild.textContent=cur.title;
  el.classList.toggle("wait",has&&ai.state!=="done"&&ai.state!=="fail"&&stereo&&!cur.instr);
  tune();idle();dockH();
};
function tune(){G("vKv").textContent="Tonart "+(semi>0?"+":semi<0?"−":"")+Math.abs(semi);G("vTv").textContent="Tempo "+Math.round(tempo*100)+" %";}

/* ── vad appen säger ── */
let job=null,msg=null,busy=false;
function put(a,b,act,fn){const p=G("vAns");p.textContent=a||"";if(b){const s=document.createElement("span");s.textContent=b;p.append(s);}const x=G("vAct");x.hidden=!act;x.textContent=act||"";x.onclick=fn||null;dockH();}
const clean=s=>String(s||"").replace(/[\u{1F300}-\u{1FAFF}\u2600-\u27BF]\uFE0F?\s*/gu,"").replace(/…$/,"").trim();
V2.job=o=>{el.classList.toggle("wait",!!cur&&ai.state!=="done"&&ai.state!=="fail"&&stereo&&!cur.instr);if(!o){if(job){job=null;G("vJob").hidden=true;idle();}return;}job=Object.assign(job||{},Object.fromEntries(Object.entries(o).filter(e=>e[1]!=null)));if(!busy)idle();};
function say(a,b){msg={a,b,id:cur&&cur.id};idle();}V2.say=say;
function idle(){
  if(busy||!cur)return;
  if(job){G("vJob").hidden=false;G("vJob").firstChild.style.width=cl(job.p||0,0,100)+"%";
    /* tydliga steg: var i arbetet är vi, och vad händer sen */
    const lb=clean(job.label),st=/Skapar|Skiljer|kör-modellen/i.test(lb)?0:/Delar upp|Analys/i.test(lb)&&!analyzed?1:/lyssn|takt|orden|Gemini|ljudet|text/i.test(lb)?3:2,of=lyrics.length?3:2,nm=["","Förbereder låten","Tar bort sången","Lägger texten i takt"][st];
    put(st&&ai.state!=="done"||st===3?"Steg "+st+" av "+of+": "+nm+", "+Math.round(job.p||0)+" %":lb+", "+Math.round(job.p||0)+" %",st===1?"Sedan tas sången bort. Det tar några minuter.":/Hämtar/.test(lb)?"Hämtar det som behövs. "+clean(job.sub):clean(job.sub),job.x?"Avbryt":"",()=>$("jobX").click());return;}
  G("vJob").hidden=true;
  if(msg&&msg.id===cur.id){put(msg.a,msg.b,hist.length&&histId===cur.id?"Ångra":"",undo);return;}
  if(ai.state==="fail")put("Sången kunde inte tas bort helt.",ai.err,"Försök igen",()=>$("bAiRun").click());
  else if(!stereo)put("Låten är i mono.","Då går det inte att ta bort sången.");
  else if(ai.state==="done"&&!lyrics.length)put("Sången är borta.","Lägg in texten så kan du sjunga med.");
  else if(ai.state==="done")put("Klar att sjunga. Säg hur du vill ha låten.",{rost:"Eller tryck på en röst för att ta bort den.",ark:"Eller tryck på en rad för att byta. Tryck på namnet under för att rätta.",band:"Eller dra ett band i sidled."}[con]);
  else put("Förbereder låten.");
}
function dockH(){const h=G("vDock").offsetHeight;if(h!==dockH.v){dockH.v=h;el.style.setProperty("--dh",h+"px");layout();}}
let layout=()=>{};

/* ── förstå önskemålet: Gemini om nyckel finns, annars enkel ordtolkning ── */
let talk={id:0,t:[]};
const ask=t=>`Du är mixhjärnan i en karaokeapp. Användaren beskriver på svenska hur låten ska bli. Översätt till ändringar i mixen.
Spår: lead=huvudsång (originalsångaren), kor=kör och stämmor, inst=all musik i ett enda spår (enskilda instrument kan INTE styras).
Låtens rader (nummer: del: text):
${LN.map((l,i)=>i+": "+(cur.sec&&cur.sec.length===LN.length&&cur.sec[i]||(l.rep?"upprepas, troligen refräng":"-"))+(SEX[i]?" ["+{m:"man",k:"kvinna",b:"man och kvinna"}[SEX[i]]+(KSEX[i]&&split()&&KSEX[i]!==SEX[i]?", kör: "+(KSEX[i]==="m"?"man":"kvinna"):"")+"]":"")+": "+l.t).join("\n")||"0: hela låten, ingen text finns"}
Nuvarande nivåer 0-100 per rad: ${JSON.stringify(Object.fromEntries(ST.map(([s])=>[s,plan()[s].map(x=>Math.round(x*100))])))}
Tonart nu: ${semi} halvtoner (tillåtet -12 till 12, ett helt tonsteg = 2). Tempo nu: ${Math.round(tempo*100)} % (50-150).
Regler: Där användaren själv ska sjunga är lead 0. Där originalet ska sjunga är lead 100. "Rösten", "sången" eller "rösterna" betyder både lead och kor om kören inte nämns för sig. Stöd eller "lite kvar" är 15-25. Inom hakparentes står vem som hörs sjunga raden. "Ta bort mannen" betyder lead 0 på mannens rader och lead 100 på kvinnans rader, och tvärtom. Står kören som man eller kvinna gäller samma sak för kor på de raderna. Ska användaren sjunga mannens del är det samma sak som att ta bort mannen. Ändra bara det som efterfrågas. rader är en lista med radnummer, eller "alla". Återställ betyder alla spår 100, ton 0, tempo 100. Går önskan inte att göra med dessa spår: förklara kort i svar och lämna andringar tom. Är önskan verkligen oklar: ställ en kort fråga i svar och ändra inget. Rättar användaren dig, utgå från samtalet hittills och gör om det som blev fel.
Rättar användaren vem som sjunger en rad, fyll i sangare (m=man, k=kvinna, b=båda). Vill användaren höra ett ställe eller börja sjunga därifrån, sätt spela till radnumret.
Samtalet hittills: ${JSON.stringify(talk.id===cur.id?talk.t:[])}
Svara ENBART med JSON: {"svar":"en kort mening på svenska, du-tilltal, om vad som nu gäller","andringar":[{"spar":"lead","rader":[0,1],"niva":0}],"sangare":[{"rader":[2],"vem":"k"}],"ton":null,"tempo":null,"spela":null}
Användarens önskan: ${JSON.stringify(t)}`;
function apply(p){
  push();const P=plan();let n=0;
  for(const a of Array.isArray(p.andringar)?p.andringar:[]){const v=+a.niva;if(!P[a.spar]||!isFinite(v)||a.niva===null)continue;(Array.isArray(a.rader)?a.rader:[...P[a.spar].keys()]).forEach(i=>{i=+i;if(i>=0&&i<P[a.spar].length){P[a.spar][i]=cl(v/100);n++;}});}
  if(typeof p.ton==="number"&&isFinite(p.ton)){setKey(p.ton);n++;}
  if(typeof p.tempo==="number"&&isFinite(p.tempo)){setTem(p.tempo/100);n++;}
  if(!n)hist.pop();
  const f=cur.voxFix&&cur.voxFix.length===LN.length?cur.voxFix:Array(LN.length).fill("");let sx=0;
  for(const a of Array.isArray(p.sangare)?p.sangare:[])if("mkb".includes(a.vem)&&a.vem&&Array.isArray(a.rader))a.rader.forEach(i=>{if(i>=0&&i<f.length){f[i]=a.vem;sx=1;}});
  if(sx){cur.voxFix=f;sexes();}
  did();
  if(typeof p.spela==="number"&&LN[p.spela]&&cur.lyrState==="synced"){seek(Math.max(0,LN[p.spela].s+lyrOffset-1.5));follow=true;if(!playing)togglePlay();}
  return n;
}
function local(t){
  t=t.toLowerCase();const all=[...Array(n1()).keys()],ref=LN.length?all.filter(chor):[],ver=all.filter(i=>!ref.includes(i)),A=[],p={andringar:A,ton:null,tempo:null},said=[];
  const add=(spar,rader,niva)=>A.push({spar,rader,niva}),has=r=>r.test(t);
  if(has(/återställ|börja om|som original/)){ST.forEach(([s])=>add(s,all,100));p.ton=0;p.tempo=100;p.svar="Allt är som i originalet igen.";return p;}
  const mw="(?:man|kill|pojk|herr)\\p{L}*|han|honom",kw="(?:kvinn|tjej|flick|dam)\\p{L}*|hon|henne",cutW="(?:ta bort|utan|bort med|tysta|stäng av|jag (?:sjunger|tar|är|vill sjunga|gör))",near=w=>new RegExp(cutW+"[^,.]*?(?<!\\p{L})(?:"+w+")(?!\\p{L})","u"),only=w=>new RegExp("(?:behåll|bara|låt|spara)[^,.]*?(?<!\\p{L})(?:"+w+")(?!\\p{L})","u");
  const cm=near(mw).exec(t),ck=near(kw).exec(t),g=cm&&(!ck||cm[0].length<=ck[0].length)?"m":ck?"k":only(mw).test(t)?"k":only(kw).test(t)?"m":"";
  if(g&&duet()){
    const o=g==="m"?"k":"m",mine=all.filter(i=>SEX[i]===g),his=all.filter(i=>SEX[i]===o),both=all.filter(i=>SEX[i]==="b");
    add("lead",mine,0);add("lead",his,100);add("lead",both,split()?0:100);
    if(split()){add("kor",all.filter(i=>KSEX[i]===g),0);add("kor",all.filter(i=>KSEX[i]===o),100);}
    p.svar=(g==="m"?"Mannens":"Kvinnans")+" rader är dina. "+(o==="m"?"Mannen":"Kvinnan")+" sjunger resten.";return p;
  }
  if(g){p.svar=SEX.some(Boolean)?"Jag hör bara "+(SEX.includes("k")?"en kvinna":"en man")+" i den här låten. Är det fel, rätta raden genom att trycka på den.":LN.length?"Jag vet inte vem som sjunger raderna än.":"Lägg in texten först, så hör jag vem som sjunger varje rad.";return p;}
  const wantRef=has(/refräng/)&&!has(/vers/),noRef=has(/refräng/)&&!ref.length;
  if(noRef){p.svar="Jag vet inte vilka rader som är refräng. Klistra in texten med rubriker som [Chorus], eller välj rader i Textarket.";return p;}
  const where=wantRef?ref:has(/vers/)&&!has(/refräng/)?ver:all;
  if(has(/varannan/)){add("lead",all.filter(i=>i%2),0);add("lead",all.filter(i=>!(i%2)),100);said.push("du har varannan rad");}
  else if(has(/jag.*refräng.*(original|orginal|han|hon|sångar).*vers/)){add("lead",ref,0);add("lead",ver,100);said.push("refrängen är din, originalet tar versen");}
  else if(has(/jag.*vers.*(original|orginal|han|hon|sångar).*refräng/)){add("lead",ver,0);add("lead",ref,100);said.push("versen är din, originalet tar refrängen");}
  else if(has(/bara (sången|rösten|rösterna)|a ?cap/)){add("inst",all,0);add("lead",all,100);add("kor",all,100);said.push("bara rösterna är kvar");}
  else{
    const soft=has(/svagt|lite|stöd|dämpa|lägre/),q=soft?20:0,cut=has(/ta bort|bort|utan|tyst|stäng|dämpa|sänk (rösten|sången)|svagt|stöd|jag sjunger/),keepK=has(/behåll[^,]*kör|kören kvar|med kör|inte kören/),onlyK=has(/(bort|utan) (kör|bakgrund|stämm)/);
    if(cut&&!onlyK&&has(/huvud|sång|röst|lead|sjunger/)){add("lead",where,q);said.push(q?"huvudsången ligger svagt kvar":"huvudsången är borta");if(!keepK&&!has(/huvud|lead/)&&!soft)add("kor",where,0);}
    if(onlyK){add("kor",where,0);said.push("kören är borta");}
    if(keepK){add("kor",all,100);said.push("kören är kvar");}
    if(has(/(tillbaka|lägg till|vill höra)[^,]*(sång|röst)/)){add("lead",where,100);said.push("huvudsången är tillbaka");}
  }
  const m=t.match(/(\d+|ett|två|tre|en|fyra)\s*(hela |halv)?\s*ton/);if(m){const n={en:1,ett:1,"två":2,tre:3,fyra:4}[m[1]]||+m[1],d=(has(/höj|upp/)?1:-1)*n*(m[2]==="halv"?1:2);p.ton=semi+d;said.push("tonarten är "+(d<0?"sänkt":"höjd"));}
  if(has(/lugn|långsam/)){p.tempo=Math.round(tempo*100)-10;said.push("tempot är lägre");}else if(has(/snabb/)){p.tempo=Math.round(tempo*100)+10;said.push("tempot är högre");}
  const s=said.join(", ");p.svar=s?s[0].toUpperCase()+s.slice(1)+".":"Det förstod jag inte. Prova ”ta bort huvudsången men behåll kören”.";return p;
}
async function wish(t){
  t=t.trim();if(!t||busy||!cur)return;
  if(!analyzed){say("Vänta några sekunder, låten delas upp.");return;}
  G("vQ").value="";G("vQ").blur();busy=true;el.classList.add("think");put("Tolkar …","”"+t+"”");const id=cur.id;
  if(/(?<!\p{L})(man(nen|s|nens)?|mansröst\p{L}*|kill\p{L}*|kvinn\p{L}*|tjej\p{L}*|han|hon|honom|henne)(?!\p{L})/iu.test(t)&&LN.length&&!(cur.vox&&cur.vox.key===V2.voxKey())&&ai.state==="done"){put("Lyssnar efter vem som sjunger …","”"+t+"”");for(let i=0;voxBusy&&i<200;i++)await sleep(300);if(cur&&cur.id===id)await hearVoices(true);if(!cur||cur.id!==id){busy=false;el.classList.remove("think");idle();return;}}
  let p=null,src="";
  const claude_=V2.claude&&await Promise.race([V2.claude,sleep(10000)]);
  if(claude_){
    const c=new AbortController(),k=setTimeout(()=>c.abort(),60000);
    try{p=await claude_.json(ask(t),{signal:c.signal,cache:false});src="Tolkat av Claude";}
    catch(e){console.warn("Claude",e);p=null;src=e&&e.code==="not_granted"?"Du har inte tillåtit Claude här, enkel tolkning användes":e&&e.code==="rate_limited"?"Din Claude-gräns är nådd just nu, enkel tolkning användes":"Claude svarade inte, enkel tolkning användes";}
    clearTimeout(k);
  }else if(V2.claude)src="Claude är inte ansluten här, enkel tolkning användes";
  else if(gemKey){
    const c=new AbortController(),k=setTimeout(()=>c.abort(),30000);
    try{
      await gemModels();const tx=await gemCall({contents:[{parts:[{text:ask(t)}]}],generationConfig:{temperature:.1,responseMimeType:"application/json"}},c.signal);
      const a=tx.indexOf("{"),b=tx.lastIndexOf("}");p=JSON.parse(tx.slice(a,b+1));src="Tolkat av Gemini";
    }catch(e){console.warn("tolkning",e);p=null;src="Gemini svarade inte, enkel tolkning användes";}
    clearTimeout(k);
  }else src="Enkel tolkning. Lägg in Gemini-nyckeln under Text för fri tolkning";
  busy=false;el.classList.remove("think");if(!cur||cur.id!==id){idle();return;}
  if(!p||typeof p!=="object")p=local(t);
  LS.set("ks_wished",true);if(talk.id!==cur.id)talk={id:cur.id,t:[]};talk.t.push({anvandaren:t,du:String(p.svar||"")});talk.t=talk.t.slice(-6);say(typeof p.svar==="string"?p.svar:"Klart.",src);apply(p);chips();
  if(navigator.vibrate)try{navigator.vibrate(12);}catch(e){}
}
const SR=V2.claude?null:window.SpeechRecognition||window.webkitSpeechRecognition;
if(SR){const m=G("vMic");m.hidden=false;let r=null;
  m.onclick=()=>{if(r){r.stop();return;}
    if(playing)pause();r=new SR();r.lang="sv-SE";r.interimResults=true;let tx="";
    r.onresult=e=>{tx=[...e.results].map(x=>x[0].transcript).join(" ");G("vQ").value=tx;};
    r.onend=()=>{r=null;m.classList.remove("on");if(tx.trim())wish(tx);};
    r.onerror=e=>{if(e.error==="not-allowed")say("Mikrofonen är avstängd för appen.","Skriv i rutan i stället.");};
    try{r.start();m.classList.add("on");}catch(e){r=null;}};}

if(V2.claude&&window.claude&&claude.use)claude.use("dictation").then(d=>{if(!d)return;const m=G("vMic");m.hidden=false;let on=false,base="";
  d.onPartial(e=>{G("vQ").value=base+e.text;});d.onFinal(e=>{base+=e.text+" ";G("vQ").value=base;});
  d.onState(e=>{on=e.state==="listening";m.classList.toggle("on",on);if(on&&playing)pause();});
  m.onclick=()=>{if(on)d.stop().then(()=>wish(G("vQ").value)).catch(()=>{});else{base="";d.start().catch(e=>{if(e&&e.code==="not_granted")m.hidden=true;});}};}).catch(()=>{});

/* ── knappar ── */
function look(c){con=c;LS.set("ks_look",c);root.dataset.c=c;document.querySelectorAll(".looks button").forEach(b=>b.setAttribute("aria-pressed",b.dataset.c===c));follow=true;shown="";msg=null;const m=document.querySelector('meta[name="theme-color"]');if(m)m.content={rost:"#120a10",ark:"#d8412a",band:"#062a2e"}[c];idle();layout();}
function sing(on){singing=on;el.classList.toggle("sing",on);G("vSing").textContent=on?"Klar":"Sjung";follow=true;shown="";
  if(on&&cur&&!playing)togglePlay();dockH();}
const chips=()=>{const d=!!cur&&duet(),C=G("vChips");if(chips.d!==d){chips.d=d;C.textContent="";(d?[...DUO,...CHIPS]:CHIPS).forEach(c=>{const b=document.createElement("button");b.type="button";b.textContent=c;C.append(b);});C.scrollLeft=0;}
  C.hidden=LS.get("ks_wished",false)&&!d&&document.activeElement!==G("vQ");dockH();};
G("vChips").onpointerdown=e=>e.preventDefault();
G("vChips").onclick=e=>{const b=e.target.closest("button");if(b)wish(b.textContent);};
G("vQ").onfocus=chips;G("vQ").onblur=()=>setTimeout(chips,150);
G("vF").onsubmit=e=>{e.preventDefault();wish(G("vQ").value);};
G("vPlay").onclick=()=>togglePlay();G("vSing").onclick=()=>sing(!singing);
let drag=false;G("vSeek").oninput=e=>{drag=true;if(buf)G("vT").textContent=fmt(e.target.value/1000*buf.duration);};
G("vSeek").onchange=e=>{drag=false;if(buf)seek(e.target.value/1000*buf.duration);follow=true;};
G("vKd").onclick=()=>{push();setKey(semi-1);};G("vKu").onclick=()=>{push();setKey(semi+1);};
G("vTd").onclick=()=>{push();setTem(tempo-.05);};G("vTu").onclick=()=>{push();setTem(tempo+.05);};
G("vNow").onclick=()=>openSheet("sh-lib");G("vAdd").onclick=()=>openSheet("sh-text");
G("vNav").onclick=e=>{const b=e.target.closest("button");if(b){if(b.dataset.sh==="sh-save")film.sheet();openSheet(b.dataset.sh);}};
bindFiles("vFile",addFiles);
G("vL1").onclick=()=>{if(!singing&&idx>=0&&LN.length)openFix(idx);};
G("vTags").onclick=e=>{const b=e.target.closest("button");if(!b||!cur)return;const s=b.dataset.s;
  if(s==="kor"&&!split()){if(cur.kor==="none"){say("Den här låten har ingen kör.");return;}if(ai.state!=="done"){say("Vänta tills sången är borta.");return;}}
  push();const off=see(s,curT())<.05;plan()[s].fill(off?1:0);say(SN[s]+(off?" är tillbaka.":" är borta."));did();};
let rd=false;G("vRows").addEventListener("pointerdown",()=>rd=false);
G("vRows").oninput=e=>{if(!cur)return;const s=e.target.parentNode.dataset.s;if(!rd){push();rd=true;}plan()[s].fill(e.target.value/100);applyGains();rowsUI();labels(true);};
G("vRows").onchange=e=>{rd=false;const s=e.target.parentNode.dataset.s;say(SN[s]+" "+e.target.value+" %");did();};
let ft=0;["pointerdown","wheel"].forEach(x=>G("vArk").addEventListener(x,()=>{follow=false;clearTimeout(ft);ft=setTimeout(()=>follow=true,5000);},{passive:true}));
G("vArk").onclick=e=>{const b=e.target.closest("button");if(!b||!cur)return;const i=+b.dataset.i;if(!singing&&e.target.tagName==="SMALL"){openFix(i);return;}if(singing){seek(LN[i].s+lyrOffset-.5);follow=true;return;}
  push();const p=plan();p.lead[i]=p.lead[i]>.4?0:1;say(p.lead[i]?"Originalet sjunger raden.":"Raden är din.");did();};
$("fixVox").onclick=e=>{const b=e.target.closest("button");if(!b||!cur)return;const a=cur.voxFix&&cur.voxFix.length===LN.length?cur.voxFix:Array(LN.length).fill("");a[fx.i]=b.dataset.g;cur.voxFix=a;saveRec(cur);sexes();rowsUI();shown="";V2.fix(fx.i);chips();};
document.addEventListener("keydown",e=>{if(e.key==="Escape"&&singing)sing(false);});
if(window.visualViewport)visualViewport.addEventListener("resize",()=>{const v=visualViewport,k=innerHeight-v.height-v.offsetTop;G("vDock").style.transform=k>80&&document.activeElement===G("vQ")?`translateY(${-k}px)`:"";});

function labels(force){
  const t=buf?curT():0,k=ST.map(([s])=>Math.round(see(s,t)*100)),none=cur&&cur.kor==="none",key=k.join()+none+split()+analyzed;if(!force&&key===labels.k)return;labels.k=key;
  ST.forEach(([s],i)=>{
    const tx=!analyzed?"…":s==="kor"&&none?"Finns inte":s==="kor"&&!split()?(k[i]<5?"Borta":"Följer sången"):k[i]<5?(s==="lead"?"Din plats":"Borta"):k[i]<100?k[i]+" %":"Hörs";
    const b=G("vTags").children[i];b.classList.toggle("off",k[i]<5);b.lastChild.textContent=tx;b.setAttribute("aria-pressed",k[i]>=5);
    const r=G("vRows").children[ORD.indexOf(s)];r.children[1].textContent=k[i]>=5&&!(s==="kor"&&!split())?k[i]+" %":tx;r.lastChild.disabled=s==="kor"&&none;if(!rd)r.lastChild.value=k[i];});
}

/* ── texten i takt ── */
let idx=-1,wEls=[],mode="";
function fit(){const e=G("vL1");e.style.fontSize="";const max=innerHeight*(singing?.42:.17);let f=parseFloat(getComputedStyle(e).fontSize);for(let i=0;i<14&&(e.scrollHeight>max||e.scrollWidth>e.clientWidth+2)&&f>18;i++){f*=.93;e.style.fontSize=f+"px";}}
addEventListener("resize",()=>{shown="";dockH.v=0;dockH();layout();});
function words(t){
  const L=LN,add=G("vAdd");
  if(!cur)return;
  if(!L.length||cur.lyrState==="rough"){
    const k="x"+cur.id+L.length+syncBusy+(ai.state);if(k!==shown){shown=k;idx=-1;wEls=[];G("vLyr").className="";G("vWho").textContent="";G("vDots").hidden=true;
      G("vL1").textContent=L.length?(con==="band"||con==="rost"?L[0].t:""):cur.title;G("vL2").textContent=L.length?(syncBusy?"Lägger texten i takt …":ai.state==="done"?"Texten ligger inte i takt än.":"Texten läggs i takt när sången är borta."):"Ingen text än.";add.hidden=!!L.length;fit();rows.forEach(r=>r.classList.remove("now"));}
    return;
  }
  const tt=t-lyrOffset;let a=-1,lo=0,hi=L.length-1;while(lo<=hi){const m=(lo+hi)>>1;if(L[m].s<=tt){a=m;lo=m+1;}else hi=m-1;}
  const nx=L[a+1],gone=a<0||(tt-L[a].s>L[a].end+1.2&&(!nx||nx.s-tt>.4));
  const up=gone&&!!nx,i=up?a+1:Math.max(0,a),end=gone&&!nx;
  const k=i+(end?"e":"")+cur.id;
  if(k!==shown){shown=k;idx=i;add.hidden=true;
    if(end){G("vL1").textContent=singing?"Snyggt sjunget":"Slut";G("vL2").textContent="";wEls=[];G("vWho").textContent="";}
    else{wEls=span(L[i]);G("vL1").replaceChildren(...wEls);G("vL2").textContent=L[i+1]?L[i+1].t:"";const w=who(i);G("vLyr").className=w==="orig"?"":"du";G("vWho").textContent=w==="orig"?(duet()&&GN[SEX[i]]||"Originalet")+(SEX[i]==="b"&&duet()?" sjunger ihop":" sjunger"):duet()&&SEX[i]&&SEX[i]!=="b"?"Din rad, "+(SEX[i]==="m"?"mannens":"kvinnans"):w==="kor"?"Du och kören":"Din rad";}
    fit();rows.forEach((r,j)=>r.classList.toggle("now",j===i));labels();}
  if(wEls.length)paint(L[i],wEls,tt);
  const dt=up?nx.s-tt:9,D=G("vDots");D.hidden=!(playing&&up&&dt<=3.2);if(!D.hidden)[...D.children].forEach((d,j)=>d.classList.toggle("on",3-Math.ceil(dt)>=j-0&&dt<=3-j));
  if(con==="ark"){for(let j=Math.max(0,i-1);j<=Math.min(rows.length-1,i+1);j++)paint(L[j],rows[j].children,tt);
    if(follow&&(playing||singing)){const A=G("vArk"),y=rows[i].offsetTop-innerHeight*(singing?.24:.2);A.scrollTop+=still?y-A.scrollTop:(y-A.scrollTop)*.09;}}
}

/* ── hur starkt varje spår låter just nu (mäts före volymen, så gestalterna lever även när de är tysta) ── */
const VIS=["lead","kor","trum","bas","instr"],lev={},tdb=new Float32Array(512);VIS.forEach(s=>lev[s]={r:0,g:1,pk:.03,an:null});
let anOk=false;
function anSet(){if(anOk||!AC||!taps)return;anOk=true;const mk=(src,ty,f,q)=>{let n=src;if(ty){const b=AC.createBiquadFilter();b.type=ty;b.frequency.value=f;if(q)b.Q.value=q;src.connect(b);n=b;}const a=AC.createAnalyser();a.fftSize=512;n.connect(a);return a;};
  lev.lead.an=mk(taps.voc);lev.kor.an=mk(taps.kor);lev.bas.an=mk(taps.inst,"lowpass",140);lev.trum.an=mk(taps.inst,"highpass",5000);lev.instr.an=mk(taps.inst,"bandpass",900,.6);}
function levels(t){anSet();for(const s of VIS){const o=lev[s];let x=0;if(playing&&o.an){o.an.getFloatTimeDomainData(tdb);for(const v of tdb)x+=v*v;x=Math.sqrt(x/tdb.length);}
  o.pk=Math.max(o.pk*.9992,x,.01);const r=playing?cl(x/o.pk):0;o.r+=(r-o.r)*(r>o.r?.45:.12);
  const g=!cur?1:!analyzed?1:see(s==="lead"||s==="kor"?s:"inst",t);o.g+=(g-o.g)*.07;}
  if(!split())lev.kor.r=lev.lead.r;}

/* ── 3D ── */
let filmGL=null,filming=false;
let draw=()=>{};const mats={},rib={};
function boot3d(){
if(!window.THREE)return;
const T=THREE,STEMS=VIS;let R;try{R=new T.WebGLRenderer({canvas:G("gl"),antialias:true,alpha:true,powerPreference:"high-performance"});}catch(e){return;}
R.setPixelRatio(Math.min(devicePixelRatio||1,2));
const clamp=cl,mix=mix2,cam=new T.PerspectiveCamera(32,1,.1,60),S1=new T.Scene,S2=new T.Scene;
let seed=7;const rnd=()=>(seed=(seed*16807)%2147483647)/2147483647;
// Gestalter: punkter på ytan av enkla kroppsdelar. [ax,ay,az,bx,by,bz,ra,rb] = kapsel, {e:[c,r]} = ellipsoid
const body=(o={})=>{const P=[{e:[0,1.63,.01,.098,.128,.112]},[0,1.42,0,0,1.54,0,.05,.046],[-.15,1.39,0,.15,1.39,0,.06,.06],{e:[0,1.21,0,.172,.235,.108]},
  [.19,1.38,0,.31,1.15,.1,.05,.042],[.31,1.15,.1,.07,1.44,.21,.042,.03],{e:[.055,1.46,.215,.042,.045,.04]},[.09,1.38,.24,.02,1.56,.165,.013,.03]];
  if(o.up)P.push([-.19,1.38,0,-.4,1.52,.06,.05,.04],[-.4,1.52,.06,-.47,1.78,.1,.04,.028]);else P.push([-.19,1.38,0,-.31,1.13,.03,.05,.042],[-.31,1.13,.03,-.3,.88,.13,.042,.028]);
  if(o.dress)P.push([0,1.0,0,0,.28,0,.13,.33]);else P.push({e:[0,.95,0,.155,.13,.112]},[.08,.9,0,.12,.5,.03,.088,.06],[.12,.5,.03,.14,.07,0,.06,.042],[-.08,.9,0,-.13,.5,0,.088,.06],[-.13,.5,0,-.17,.07,-.02,.06,.042],[.14,.04,-.02,.16,.03,.14,.04,.032],[-.17,.04,-.04,-.21,.03,.11,.04,.032]);
  if(o.hair)P.push({e:[0,1.65,-.05,.125,.15,.115]},[0,1.62,-.08,0,1.36,-.11,.115,.09]);return P};
function sample(P,n,ox=0,oy=0,oz=0,sc=1){const area=P.map(p=>p.e?12*((p.e[3]*p.e[4]+p.e[4]*p.e[5]+p.e[3]*p.e[5])/3):6.3*(p[6]+p[7])/2*(Math.hypot(p[3]-p[0],p[4]-p[1],p[5]-p[2])+p[6]+p[7])),sum=area.reduce((a,b)=>a+b),pos=[],nor=[];
  const inside=(x,y,z,me)=>P.some((p,i)=>{if(i===me)return false;if(p.e){const e=p.e;return((x-e[0])/e[3])**2+((y-e[1])/e[4])**2+((z-e[2])/e[5])**2<.86}
    const d=[p[3]-p[0],p[4]-p[1],p[5]-p[2]],q=[x-p[0],y-p[1],z-p[2]],t=clamp((d[0]*q[0]+d[1]*q[1]+d[2]*q[2])/(d[0]**2+d[1]**2+d[2]**2)),r=mix(p[6],p[7],t)*.93;return(q[0]-d[0]*t)**2+(q[1]-d[1]*t)**2+(q[2]-d[2]*t)**2<r*r});
  P.forEach((p,i)=>{for(let k=Math.round(n*area[i]/sum);k--;){let x,y,z,a=rnd()*6.2832,u=rnd()*2-1,s=Math.sqrt(1-u*u),N=[s*Math.cos(a),u,s*Math.sin(a)];
    if(p.e){const e=p.e;x=e[0]+N[0]*e[3];y=e[1]+N[1]*e[4];z=e[2]+N[2]*e[5];N=[N[0]/e[3],N[1]/e[4],N[2]/e[5]];const l=Math.hypot(...N);N=N.map(v=>v/l)}
    else{const d=new T.Vector3(p[3]-p[0],p[4]-p[1],p[5]-p[2]),v=new T.Vector3(...N),h=d.clone().normalize(),t=rnd();v.addScaledVector(h,-v.dot(h)).normalize();const r=mix(p[6],p[7],t);x=p[0]+d.x*t+v.x*r;y=p[1]+d.y*t+v.y*r;z=p[2]+d.z*t+v.z*r;N=[v.x,v.y,v.z]}
    if(inside(x,y,z,i))continue;pos.push(ox+x*sc,oy+y*sc,oz+z*sc);nor.push(...N)}});return[pos,nor]}
const VS=`attribute vec3 nor;attribute float rn;uniform float t,gone,lev,px,mode;varying float a;varying float h;
void main(){vec3 p=position;float k=smoothstep(rn*.55,rn*.55+.45,gone);
if(mode<.5){p.x+=sin(t*.9+p.y*1.6)*.016*p.y;p+=nor*lev*(.012+.05*rn*rn);}
else if(mode<1.5){float d=length(p.xz);p.y+=sin(d*5.-t*5.)*.07*lev/(1.+d*.3);}
else if(mode<2.5){p.x+=sin(p.y*2.2+t*.8+rn*.4)*(.03+.12*lev);}
else p+=nor*lev*.16*rn;
if(mode<.5&&rn>.8)k=0.;p+=k*vec3(sin(rn*40.+p.y*3.+t*.3)*.7,rn*1.5+.25,cos(rn*53.+p.x*4.)*.6);
vec4 m=modelViewMatrix*vec4(p,1.);vec3 n=normalize(normalMatrix*nor);
float rim=pow(1.-abs(n.z),1.6),key=max(0.,dot(n,normalize(vec3(-.55,.6,.5))));
a=mode<.5?(n.z<-.05?.05:.07+.62*rim+.6*key):.42;a*=(.62+.75*lev);a*=1.-k;if(mode<.5&&rn>.8)a=max(a,rim*.4*step(-.05,n.z)*gone);h=key;
if(mode>.5&&mode<1.5)a*=smoothstep(5.2,.6,length(position.xz))*(.5+lev);
if(mode>1.5&&mode<2.5)a*=(.25+lev*.9);
gl_Position=projectionMatrix*m;gl_PointSize=px*(mode<.5?.0115:.015)*(1.+k*1.2)/-m.z;}`;
const FS=`precision mediump float;uniform vec3 c1,c2;varying float a,h;void main(){float d=length(gl_PointCoord-.5);if(d>.5||a<.01)discard;gl_FragColor=vec4(mix(c2,c1,clamp(h*1.4,0.,1.)),a*smoothstep(.5,.15,d));}`;
function cloud(s,[p,n],mode,c1,c2){const g=new T.BufferGeometry;g.setAttribute('position',new T.Float32BufferAttribute(p,3));g.setAttribute('nor',new T.Float32BufferAttribute(n,3));g.setAttribute('rn',new T.Float32BufferAttribute(Array.from({length:p.length/3},rnd),1));
  const m=mats[s]||(mats[s]=new T.ShaderMaterial({vertexShader:VS,fragmentShader:FS,transparent:true,depthWrite:false,depthTest:false,blending:T.AdditiveBlending,uniforms:{t:{value:0},gone:{value:0},lev:{value:0},px:{value:1},mode:{value:mode},c1:{value:new T.Color(c1)},c2:{value:new T.Color(c2)}}}));
  const o=new T.Points(g,m);o.frustumCulled=false;S1.add(o);return o}
cloud('lead',sample(body({up:1,hair:0}),30000),0,'#fff0dc','#ff8a5c');
cloud('kor',[[-1.0,-1.5,{dress:1,hair:1}],[1.0,-1.5,{dress:1,hair:1}],[-.5,-2.3,{}],[.52,-2.3,{}]].map(([x,z,o])=>sample(body(o),11000,x,0,z,.97)).reduce((a,b)=>[a[0].concat(b[0]),a[1].concat(b[1])]),0,'#ffd9e0','#c8506e');
{const p=[],n=[];for(let i=0;i<15000;i++){const r=.35+rnd()**.7*5,q=Math.round(r*9)/9,a=rnd()*6.2832;p.push(Math.cos(a)*q,0,Math.sin(a)*q-.6);n.push(0,1,0)}cloud('bas',[p,n],1,'#b98f9c','#8d5f70')}
{const p=[],n=[];for(let i=0;i<34;i++){const x=(i-16.5)*.17;for(let k=0;k<330;k++){p.push(x+(rnd()-.5)*.012,rnd()*3.4,-3.6+Math.cos(i*.33)*.25);n.push(0,0,1)}}cloud('instr',[p,n],2,'#e8c9c4','#a88896')}
{const p=[],n=[],ring=(x,y,z,r,h,k)=>{for(let i=0;i<k;i++){const a=rnd()*6.2832,top=rnd()<.35,q=top?Math.sqrt(rnd())*r:r;p.push(x+Math.cos(a)*q,y+(top?h:rnd()*h),z+Math.sin(a)*q);n.push(Math.cos(a)*(top?0:1),top?1:.2,Math.sin(a))}};
 ring(0,.02,0,.27,.4,1800);ring(-.36,.42,.1,.17,.14,1100);ring(.36,.3,.06,.21,.3,1300);ring(-.12,.72,-.12,.14,.17,900);ring(.17,.72,-.12,.15,.17,900);ring(-.52,.98,-.16,.24,.01,900);ring(.5,1.08,-.18,.27,.01,1000);
 for(let i=0;i<p.length;i+=3){p[i]=p[i]*.8-1.42;p[i+1]*=.8;p[i+2]=p[i+2]*.8-.35}cloud('trum',[p,n],3,'#ffe2cc','#c98a7a')}
const TAG={lead:[0,1.02,.2],kor:[-1.05,1.98,-1.5],inst:[1.1,1.98,-1.5]};
/* tyget */
const RV=`uniform float t,lev,w,idx,wind;varying vec3 vn;varying vec2 u;varying float z;
vec3 f(vec2 q){float x=q.x,s=q.y;float b=idx*1.7;float y=sin(x*.9+t*.5+b)*.16+sin(x*2.1-t*.8+b*2.)*.05*(1.+lev*2.);
float tw=sin(x*.55+t*.32+b)*1.05+sin(x*1.3-t*.27)*.35;float r=s*w*(1.+lev*.5+.12*sin(x*5.-t*3.)*lev);
float fold=sin(s*7.+x*1.1+t*.4+b)*.055*min(1.,w*3.);return vec3(x,y+r*cos(tw),r*sin(tw)+fold+sin(x*.7+b)*.3);}
void main(){vec2 q=vec2(position.x,position.y);vec3 p=f(q),a=f(q+vec2(.02,0.))-p,b=f(q+vec2(0.,.02))-p;vn=normalMatrix*normalize(cross(a,b));u=vec2(q.x,q.y);z=p.z;gl_Position=projectionMatrix*modelViewMatrix*vec4(p,1.);}`;
const RF=`precision highp float;uniform vec3 c1,c2;uniform float w,lev,op;varying vec3 vn;varying vec2 u;varying float z;
void main(){vec3 n=normalize(vn);float f=abs(n.z),k=abs(dot(n,normalize(vec3(-.4,.75,.55)))),s=pow(k,14.),r=pow(1.-f,2.);
float weave=.97+.03*sin(u.y*220.)*sin(u.x*160.);vec3 c=mix(c2,c1,.15+.85*k)*weave+c1*s*.5+c1*r*.12;c*=.78+.3*lev+z*.18;
float e=smoothstep(1.,.96,abs(u.y));gl_FragColor=vec4(c,e*op);}`;
const RO=[["kor","#f7b9b4","#8a2f3e"],["lead","#ffd8c0","#c4532f"],["instr","#fff4df","#a8987c"],["bas","#5fb3ac","#0e4a50"],["trum","#c9e6da","#3f7a74"]];
RO.forEach(([s,a,b],i)=>{const o=new T.Mesh(new T.PlaneGeometry(9,2,220,16),new T.ShaderMaterial({vertexShader:RV,fragmentShader:RF,side:T.DoubleSide,transparent:true,uniforms:{t:{value:0},lev:{value:0},w:{value:.3},idx:{value:i},op:{value:1},c1:{value:new T.Color(a)},c2:{value:new T.Color(b)}}}));o.frustumCulled=false;S2.add(o);rib[s]=o;});
let W,H,sm=0,time=0,ys=[];const v=new T.Vector3;
layout=()=>{W=innerWidth;H=innerHeight;R.setSize(W,H,false);cam.aspect=W/H;cam.updateProjectionMatrix();Object.values(mats).forEach(m=>m.uniforms.px.value=R.domElement.height*1.75);
  const top=H*.32,bot=H-(dockH.v||300)+30;ys=[0,1,2].map(i=>mix(top,bot,(i+.42)/3));[...G("vRows").children].forEach((r,i)=>r.style.top=ys[i]+"px");};
draw=dt=>{
  if(filming)sm=1;else sm+=((singing?1:0)-sm)*(still?1:.06);if(!still&&!filming)time+=dt;
  if(con==="rost"){
    for(const s of VIS){const m=mats[s].uniforms;m.t.value=time;m.lev.value=lev[s].r*(.25+.75*lev[s].g);m.gone.value=1-lev[s].g;}
    const dist=Math.max(5.6,4.4/Math.min(cam.aspect*1.25,1))+sm*.2+(filming&&W>H?1.1:0),a=Math.sin(time*.13)*.13,sp=2*dist*Math.tan(16*Math.PI/180),dh=dockH.v||300;
    const c=mix(cur?(H*.27+H-dh+30)/2/H:.325,filming?(W>H?.735:.63):(H*.44+H-150)/2/H,sm),cy=1.02+(c-.5)*sp;
    cam.position.set(Math.sin(a)*dist,cy+.12,Math.cos(a)*dist);cam.lookAt(0,cy,0);R.render(S1,cam);
    const low=G("vLyr").offsetTop+G("vLyr").offsetHeight+4;
    if(!singing&&!filming&&cur)[...G("vTags").children].forEach(b=>{v.set(...TAG[b.dataset.s]).project(cam);const w=b.offsetWidth;b.style.transform=`translate(${cl((v.x+1)/2*W-w/2,6,W-w-6)}px,${Math.max((1-v.y)/2*H-22,low)}px)`;});
  }else if(con==="band"){
    const dist=7;cam.position.set(0,0,dist);cam.lookAt(0,0,0);const per=2*dist*Math.tan(16*Math.PI/180)/H,far=[.08,.42,.17,.74,.84];
    RO.forEach(([s],i)=>{const o=rib[s],m=o.material.uniforms,near=i<2?ys[i]-12:ys[2]-12+(i-3)*26,y=cur?mix(near,far[i]*H,sm):[.1,.24,.36,.48,.58][i]*H;
      m.t.value=time;m.lev.value=lev[s].r*lev[s].g;m.w.value=mix(.012,i<2?.34:.24,lev[s].g);m.op.value=s==="lead"?1-sm*mix(1,.72,lev[s].g):1;o.position.y=(H/2-y)*per;o.position.z=s==="lead"?-.6*sm:(i>2?-.12*(i-2):0);o.rotation.z=(i-2)*.03;});
    R.render(S2,cam);}
};
layout();
/* samma scen, ritad bild för bild till en videofil */
filmGL=(w,h)=>{const keep={sm,time,lev:JSON.stringify(VIS.map(s=>[lev[s].r,lev[s].g]))};R.setPixelRatio(1);R.setSize(w,h,false);W=w;H=h;cam.aspect=w/h;cam.updateProjectionMatrix();Object.values(mats).forEach(m=>m.uniforms.px.value=h*1.75);sm=1;
  return{canvas:R.domElement,frame:t=>{time=t;filming=true;draw(0);},end:()=>{sm=keep.sm;time=keep.time;filming=false;R.setPixelRatio(Math.min(devicePixelRatio||1,2));JSON.parse(keep.lev).forEach((x,i)=>{lev[VIS[i]].r=x[0];lev[VIS[i]].g=x[1];});layout();}};};
}
try{boot3d();}catch(e){console.warn("3D",e);draw=()=>{};}

/* ── arken: samma funktioner, färre saker framme ── */
(()=>{
  const hide=x=>{if(x)x.classList.add("v2hide");};
  const more=(t,...n)=>{const d=document.createElement("details");d.className="more";const s=document.createElement("summary");s.textContent=t;d.append(s,...n);return d;};
  const blk=id=>$(id).closest(".blk"),txt=$("sh-text"),head=txt.querySelector(".shHead");
  /* Text */
  const p=document.createElement("div");p.className="blk";p.innerHTML='<div class="bh">Klistra in låtens text</div><div class="note" style="margin:0 0 10px">Ta med rubriker som [Verse] och [Chorus] från Suno. Då vet appen vad som är refräng.</div>';
  head.after(p);const ta=$("taLyr");ta.placeholder="[Verse 1]\nFörsta raden …";p.append(ta,$("bUseLyr"));$("bUseLyr").classList.remove("sec");$("bUseLyr").textContent="Lägg texten i takt";
  hide(document.querySelector(".manTx"));$("lyrSt").style.marginTop="10px";p.append($("lyrSt"));
  const gem=document.querySelector(".gemBlk");hide(gem.querySelector(".bh"));
  const lang=blk("langChips");hide(lang.querySelector(".bh"));
  const fin=blk("offV");hide(fin.querySelector(".bh"));
  const get=document.querySelector(".getTx");hide(get.querySelector(".bh"));
  p.after(more("Flytta eller rätta texten",fin),more("Gemini, bättre gehör och fri tolkning",gem),more("Hämta texten från nätet",get),more("Språk och instrumental",lang),more("Låt telefonen gissa orden",document.querySelector(".aiGuess")));
  hide(document.querySelector(".aiGuess .bh"));
  /* Utseende */
  const look_=document.createElement("div");look_.className="sheet";look_.id="sh-look";
  look_.innerHTML='<div class="shHandle"></div><div class="shHead"><h3>Utseende</h3><button class="iconBtn" title="Stäng"><svg class="ic"><use href="#icX"/></svg></button></div><div class="looks">'+LOOK.map(([c,n])=>`<button type="button" data-c="${c}"><img src="looks/${c}.webp" alt="" loading="lazy"><span>${n}</span></button>`).join("")+"</div>";
  look_.querySelector(".iconBtn").onclick=closeSheet;look_.querySelector(".looks").onclick=e=>{const b=e.target.closest("button");if(b){look(b.dataset.c);setTimeout(closeSheet,220);}};
  $("sheetWrap").append(look_);
  /* Mer */
  const m=$("sh-more"),mh=m.querySelector(".shHead"),q=document.createElement("div");q.className="blk";
  q.innerHTML='<button class="btn" id="mSing">Mikrofon, sångcoach och inspelning</button><button class="btn sec" id="mMix" style="margin-top:10px">Sångborttagning och ljudfiler</button><button class="btn sec" id="mLoop" style="margin-top:10px">Loopa ett parti</button>';
  mh.after(q);$("mSing").onclick=()=>openSheet("sh-sing");$("mMix").onclick=()=>openSheet("sh-mix");$("mLoop").onclick=()=>{closeSheet();$("bLoop").click();};
  blk("themeGrid").classList.add("v2hide");blk("bStage2").classList.add("v2inst");$("bStage2").classList.add("v2hide");$("swFx").closest(".tgl").classList.add("v2hide");
  const old=document.createElement("button");old.className="btn sec";old.style.marginTop="10px";old.textContent="Gå till det gamla gränssnittet";old.onclick=()=>{LS.set("ks_v2",false);location.reload();};q.append(old);
  /* Mixer */
  $("sh-mix").querySelector("h3").textContent="Ljud";document.querySelector(".faders").closest(".blk").classList.add("v2hide");
  const redo=document.createElement("button");redo.className="btn sec";redo.style.marginTop="12px";redo.textContent="Ta bort sången igen med nyaste modellen";
  redo.onclick=()=>{if(!cur||cur.instr)return;if(fgBusy()){toast("Vänta tills det som pågår är klart","e");return;}closeSheet();redoSong();};$("bAiRun").after(redo);
})();

/* ── karaokevideo: ljudet med din mix, texten i takt och scenen, som mp4 ── */
const film={on:false,stop:false,url:"",blob:null,name:""};
const addJs=u=>new Promise((ok,no)=>{const x=document.createElement("script");x.src=u;x.onload=ok;x.onerror=()=>no(new Error("Kunde inte ladda videodelen"));document.head.append(x);});
async function bunny(){if(!window.Mediabunny)await addJs("video/mediabunny.js");const M=window.Mediabunny;
  if(!(await M.canEncodeAudio("aac",{numberOfChannels:2,sampleRate:buf.sampleRate,bitrate:192000}).catch(()=>false))&&!bunny.aac){await addJs("video/aac.js");MediabunnyAacEncoder.registerAacEncoder();bunny.aac=true;}return M;}
/* ljudstyrkan per bildruta, så att scenen rör sig till musiken */
function meters(v,fps,N){
  const out={},sr=buf.sampleRate,hop=sr/fps,ch=b=>b?[b.getChannelData(0),b.getChannelData(1%b.numberOfChannels)]:null;
  const run=(b,mode)=>{const o=new Float32Array(N);if(!b)return o;const[x,y]=ch(b),k=1-Math.exp(-2*Math.PI*(mode===1?140:mode===2?5000:1600)/sr),k2=1-Math.exp(-2*Math.PI*400/sr);let lp=0,l2=0;
    for(let f=0;f<N;f++){let e=0,c=0;const a=Math.floor(f*hop),z=Math.min(x.length,Math.floor((f+1)*hop));for(let i=a;i<z;i+=2){const s=(x[i]+y[i])*.5;lp+=(s-lp)*k*2;l2+=(s-l2)*k2*2;const w=mode===1?lp:mode===2?s-lp:mode===3?lp-l2:s;e+=w*w;c++;}o[f]=c?Math.sqrt(e/c):0;}
    let pk=.01;const q=[...o].filter((_,i)=>i%7===0).sort((a,b)=>a-b);pk=Math.max(pk,q[Math.floor(q.length*.97)]||0);let r=0;for(let f=0;f<N;f++){const t=cl(o[f]/pk);r+=(t-r)*(t>r?.55:.18);o[f]=r;}return o;};
  const B=v.bufs;out.lead=run(B.voc,0);out.kor=B.kor?run(B.kor,0):out.lead;out.bas=run(B.inst,1);out.trum=run(B.inst,2);out.instr=run(B.inst,3);return out;
}
/* textmålaren */
function painter(c,w,h){
  const x=c.getContext("2d",{alpha:false}),tall=h>w,m=w*(tall?.07:.09),C={rost:["#120a10","#fff6ef","#ffb38a"],ark:["#d8412a","#fff8ee","#fff8ee"],band:["#062a2e","#f6fbf6","#ffc9ae"]}[con];
  const F=(sz,wt=700,fam='Familjen')=>`${wt} ${sz}px ${fam}, system-ui, sans-serif`,memo={};
  const wrap=(ws,font,max)=>{x.font=font;const sp=x.measureText(" ").width,L=[[]];let W=0;ws.forEach((t,j)=>{const q=x.measureText(t).width;if(W&&W+sp+q>max){L.push([]);W=0;}L[L.length-1].push({t,j,w:q,x:W?W+sp:0});W+=(W?sp:0)+q;});return L.map(r=>({r,w:r[r.length-1].x+r[r.length-1].w}));};
  const fitL=(ws,sz,wt,fam,max,rows,key)=>{const k=key+sz;if(memo[k])return memo[k];let s=sz,L;for(;;){L=wrap(ws,F(s,wt,fam),max);if((L.length<=rows&&L.every(l=>l.w<=max))||s<sz*.4)break;s*=.94;}return memo[k]={s,L};};
  const words=(l,q,cx,y,lh,hot,cold,tt,wt,fam,left)=>{x.font=F(q.s,wt,fam);x.textAlign="left";x.textBaseline="alphabetic";const n=l.ws.length;q.L.forEach((row,ri)=>{const x0=left?cx:cx-row.w/2,yy=y+ri*q.s*lh;row.r.forEach(o=>{const a=l.st[o.j],b=o.j+1<n?l.st[o.j+1]:l.end,p=tt==null?0:cl((tt-l.s-a)/Math.max(.1,(b-a)*.9));
    x.fillStyle=cold;if(p<1)x.fillText(o.t,x0+o.x,yy);if(p>0){x.save();x.beginPath();x.rect(x0+o.x-q.s*.05,yy-q.s*1.1,(o.w+q.s*.1)*p,q.s*1.5);x.clip();x.fillStyle=hot;x.fillText(o.t,x0+o.x,yy);x.restore();}});});return q.L.length*q.s*lh;};
  const mid=(t,y,font,col)=>{x.font=font;x.textAlign="center";x.fillStyle=col;x.fillText(t,w/2,y);};
  const label=i=>{const k=who(i),d=duet();return k==="orig"?(d&&GN[SEX[i]]||"Originalet")+(SEX[i]==="b"&&d?" sjunger ihop":" sjunger"):d&&SEX[i]&&SEX[i]!=="b"?"Din rad, "+(SEX[i]==="m"?"mannens":"kvinnans"):k==="kor"?"Du och kören":"Din rad";};
  const mixed=LN.length&&LN.some((_,i)=>who(i)==="orig")&&LN.some((_,i)=>who(i)!=="orig");
  const title=(a,big)=>{x.globalAlpha=a;const q=fitL(cur.title.split(/\s+/),big,700,'Familjen',w-2*m,3,"t");x.font=F(q.s);x.textAlign="center";x.fillStyle=C[1];const y0=h*(tall?.24:.27);q.L.forEach((row,ri)=>x.fillText(row.r.map(o=>o.t).join(" "),w/2,y0+ri*q.s*1.08));x.globalAlpha=1;};
  /* vilken rad gäller, och är det paus? */
  const at=t=>{const tt=t-lyrOffset,L=LN;let a=-1;for(let lo=0,hi=L.length-1;lo<=hi;){const q=(lo+hi)>>1;if(L[q].s<=tt){a=q;lo=q+1;}else hi=q-1;}const nx=L[a+1],gone=a<0||(tt-L[a].s>L[a].end+1.2&&(!nx||nx.s-tt>.4));return{tt,a,nx,gone,i:gone&&nx?a+1:Math.max(0,a),end:gone&&!nx,wait:gone&&nx?nx.s-tt:0};};
  const dots=(wait,y,col)=>{if(!(wait>0&&wait<=3.2))return;const r=h*(tall?.007:.012);for(let j=0;j<3;j++){x.globalAlpha=wait<=3-j?1:.25;x.fillStyle=col;x.beginPath();x.arc(w/2+(j-1)*r*4.2,y,r,0,7);x.fill();}x.globalAlpha=1;};
  const bar=p=>{x.fillStyle=C[1];x.globalAlpha=.2;x.fillRect(0,h-h*.006,w,h*.006);x.globalAlpha=1;x.fillStyle=C[2];x.fillRect(0,h-h*.006,w*p,h*.006);};
  let ys=null,scr=null;
  const arkY=()=>{const sz=tall?w*.135:h*.135;let y=0;return LN.map((l,i)=>{const q=fitL(l.ws,sz,800,'BarlowC',w-2*m,4,"a"+i),hh=q.L.length*q.s*.98+(mixed?h*(tall?.05:.072):h*.028);const o={q,y,hh};y+=hh;return o;});};
  return(t,p,gl)=>{
    x.globalAlpha=1;x.fillStyle=C[0];x.fillRect(0,0,w,h);if(gl)x.drawImage(gl,0,0,w,h);
    const A=LN.length&&cur.lyrState==="synced"?at(t):null;
    if(!A){title(1,tall?w*.12:h*.13);bar(p);return;}
    const early=A.a<0&&A.wait>4.5;
    if(con==="ark"){
      if(early){title(cl(A.wait-4.5),tall?w*.13:h*.15);bar(p);return;}
      ys=ys||arkY();const o=ys[A.i],goal=o.y+o.hh/2;scr=scr==null?goal:scr+(goal-scr)*.12;
      ys.forEach((o,i)=>{const y=h*.46+o.y-scr;if(y>h||y+o.hh<0)return;const k=who(i),now=i===A.i&&!A.end,cs=k==="orig"?["#d8412a","#2a0602","#651407"]:k==="kor"?["#7d1a0b","#ffffff","#f3b89f"]:["#fff8ee","#d8412a","#3a0d06"];
        x.globalAlpha=now?1:.38;x.fillStyle=cs[0];x.fillRect(0,y,w,o.hh+1);const base=y+o.q.s*.86+(o.hh-o.q.L.length*o.q.s*.98-(mixed?h*(tall?.034:.052):0))/2;
        const u=words(LN[i],o.q,m,base,.98,cs[1],cs[2],now&&!A.wait?A.tt:i<A.i?1e9:null,800,'BarlowC',true);
        if(mixed){x.font=F(h*(tall?.017:.032),600);x.textAlign="left";x.fillStyle=cs[2];x.fillText(label(i),m,base+u-o.q.s*.98+o.q.s*.2+h*(tall?.017:.032));}});
      x.globalAlpha=1;dots(A.wait,h*.92,C[1]);bar(p);return;
    }
    if(early)title(cl(A.wait-4.5),tall?w*.12:h*.14);
    else if(!A.end){
      const l=LN[A.i],mine=who(A.i)!=="orig",sz=tall?w*.125:h*.135,q=fitL(l.ws,sz,700,'Familjen',w-2*m,tall?4:2,"l"+A.i);let y=con==="band"?h*(tall?.32:.36):h*(tall?.15:.2);
      x.shadowColor=C[0];x.shadowBlur=h*.02;
      if(mixed)mid(label(A.i),y-q.s*1.06,F(h*(tall?.02:.038),600),"rgba(255,246,239,.8)");
      y+=words(l,q,w/2,y,1.08,mine?C[2]:"#ffffff",mine?"rgba(255,246,239,.72)":"rgba(255,246,239,.5)",A.wait?null:A.tt,700,'Familjen');
      const n=LN[A.i+1];if(n){const q2=fitL(n.ws,sz*(tall?.5:.42),600,'Familjen',w-2*m,2,"n"+(A.i+1));words(n,q2,w/2,y+sz*.02,1.2,C[1],"rgba(255,246,239,.62)",null,600,'Familjen');y+=q2.L.length*q2.s*1.2;}
      x.shadowBlur=0;dots(A.wait,y+h*.02,C[2]);
    }
    bar(p);
  };
}
async function makeFilm(tall,onP){
  const rec=cur,id=songId;if(playing)pause();
  while(ver&&ver.live||renderBusy||ver.key!==paramsKey()&&analyzed){if(film.stop)throw{stop:1};if(!renderBusy)applyVersion();onP(0,"Gör klart ljudet");await sleep(300);}
  const M=await bunny();await Promise.all(["700 40px Familjen","600 40px Familjen","800 40px BarlowC"].map(f=>document.fonts.load(f,"åäö")));
  let[w,h]=tall?[1080,1920]:[1920,1080];const sec=ver.bufs.inst.length/buf.sampleRate,room=165e6*8/sec-2e5,cand=[[w,h,Math.min(4e6,room)],[w*2/3,h*2/3,Math.min(2.5e6,room)]];let pick=null;
  for(const c of["avc","hevc","vp9","av1"]){for(const[a,b,br]of cand)if(await M.canEncodeVideo(c,{width:a,height:b,bitrate:br}).catch(()=>false)){pick={c,a,b,br};break;}if(pick)break;}
  if(!pick)throw new Error("Den här webbläsaren kan inte göra video. Prova Chrome.");w=pick.a;h=pick.b;
  const v=ver,n=v.bufs.inst.length,sr=buf.sampleRate,dur=n/sr,fps=30,N=Math.ceil(dur*fps);
  const[L,Rr]=mixDown([v.bufs.inst,v.bufs.voc,v.bufs.kor],["inst","voc","kor"].map(c=>t=>V2.gain(c,t)));let pk=0;for(let i=0;i<n;i+=3)pk=Math.max(pk,Math.abs(L[i]),Math.abs(Rr[i]));const k=pk>.98?.98/pk:1;if(k<1)for(let i=0;i<n;i++){L[i]*=k;Rr[i]*=k;}
  const mt=meters(v,fps,N),c=document.createElement("canvas");c.width=w;c.height=h;const pt=painter(c,w,h),out=new M.Output({format:new M.Mp4OutputFormat({fastStart:"in-memory"}),target:new M.BufferTarget()});
  const vs=new M.CanvasSource(c,{codec:pick.c,bitrate:pick.br,keyFrameInterval:2}),as=new M.AudioBufferSource({codec:"aac",bitrate:192000});
  out.addVideoTrack(vs,{frameRate:fps});out.addAudioTrack(as);out.setMetadataTags&&out.setMetadataTags({title:rec.title+" (karaoke)"});await out.start();
  let gl=con!=="ark"&&filmGL?filmGL(w,h):null,lock=null;try{lock=await navigator.wakeLock.request("screen");}catch(e){}
  const t0=performance.now();let au=0,y0=t0;VIS.forEach(s=>lev[s].g=see(s==="lead"||s==="kor"?s:"inst",0));
  try{
    for(let f=0;f<N;f++){
      if(film.stop||id!==songId){await out.cancel();throw{stop:1};}
      const t=f/fps*v.T;
      if(gl){VIS.forEach(s=>{const o=lev[s];o.r=mt[s][f];o.g+=(see(s==="lead"||s==="kor"?s:"inst",t)-o.g)*.12;});gl.frame(f/fps);}
      pt(t,f/N,gl&&gl.canvas);
      while(au<n&&au/sr<f/fps+1){const q=Math.min(n-au,sr),ab=new AudioBuffer({length:q,numberOfChannels:2,sampleRate:sr});ab.copyToChannel(L.subarray(au,au+q),0);ab.copyToChannel(Rr.subarray(au,au+q),1);await as.add(ab);au+=q;}
      await vs.add(f/fps,1/fps);
      if(performance.now()-y0>40){y0=performance.now();const el_=(y0-t0)/1000;onP((f+1)/N*100,f>60?"Ca "+fmtDur(Math.max(1,Math.round(el_/(f+1)*(N-f))))+" kvar":"");await sleep(0);}
    }
    vs.close();as.close();await out.finalize();
  }finally{if(gl)gl.end();try{lock&&lock.release();}catch(e){}}
  return{blob:new Blob([out.target.buffer],{type:"video/mp4"}),codec:pick.c,w,h};
}
(()=>{
  const d=document.createElement("div");d.className="sheet";d.id="sh-save";let tall=LS.get("ks_film_tall",false);
  d.innerHTML='<div class="shHandle"></div><div class="shHead"><h3>Spara</h3><button class="iconBtn" title="Stäng"><svg class="ic"><use href="#icX"/></svg></button></div><div class="blk"><div class="bh">Karaokevideo</div><p class="note" id="fNote"></p><div class="fShape"><button type="button" data-t="0"><i></i>Liggande, för tv och dator</button><button type="button" data-t="1"><i class="t"></i>Stående, för mobilen</button></div><button class="btn" id="fGo">Skapa video</button><div id="fBusy" hidden><div class="note" id="fTx" aria-live="polite"></div><div class="fBar"><i></i></div><button class="btn sec" id="fStop">Avbryt</button></div><div id="fDone" hidden><video id="fVid" controls playsinline></video><button class="btn" id="fSave">Spara mp4-filen</button><button class="btn sec" id="fAgain">Skapa en ny</button></div></div><div class="blk"><div class="bh">Bara ljudet</div><button class="btn sec" id="fWav">Spara ljudet som m4a</button></div>';
  $("sheetWrap").append(d);const Q=i=>d.querySelector("#"+i),show=k=>{Q("fGo").hidden=k!=="go";d.querySelector(".fShape").hidden=k!=="go";Q("fNote").hidden=k!=="go";Q("fBusy").hidden=k!=="busy";Q("fDone").hidden=k!=="done";};
  const shape=()=>d.querySelectorAll(".fShape button").forEach(b=>b.setAttribute("aria-pressed",(b.dataset.t==="1")===tall));
  film.sheet=()=>{if(film.on)return;const ok=cur&&analyzed&&ai.state==="done";Q("fGo").disabled=!ok;shape();
    Q("fNote").textContent=!cur?"Välj en låt först.":!ok?"Vänta tills sången är borta.":(!LN.length||cur.lyrState!=="synced"?"Texten ligger inte i takt än, så videon får bara låtens namn. ":"")+"Filen innehåller din mix, din tonart, ditt tempo och utseendet "+LOOK.find(l=>l[0]===con)[1]+". Den går att spela var som helst.";
    if(film.blob&&film.id!==songId){URL.revokeObjectURL(film.url);film.blob=null;}show(film.blob?"done":"go");};
  d.querySelector(".fShape").onclick=e=>{const b=e.target.closest("button");if(b){tall=b.dataset.t==="1";LS.set("ks_film_tall",tall);shape();}};
  d.querySelector(".iconBtn").onclick=closeSheet;
  Q("fGo").onclick=async()=>{
    if(film.on||!cur)return;if(fgBusy()){toast("Vänta tills det som pågår är klart","e");return;}
    const nm=cur.title.replace(/[\\/:*?"<>|]+/g," ").trim()||"karaoke",id=songId;film.on=true;film.stop=false;show("busy");
    const p=(x,s)=>{Q("fTx").textContent=(x?"Skapar videon "+Math.round(x)+" %. ":"")+(s||"");d.querySelector(".fBar i").style.width=x+"%";V2.job({p:x,label:"Skapar videon",sub:s||"",x:false});};p(0,"Förbereder");
    try{const o=await makeFilm(tall,p);if(film.url)URL.revokeObjectURL(film.url);Object.assign(film,{blob:o.blob,url:URL.createObjectURL(o.blob),name:nm+" (karaoke).mp4",id,codec:o.codec});Q("fVid").src=film.url;Q("fSave").textContent="Spara mp4-filen, "+Math.max(1,Math.round(o.blob.size/1e6))+" MB";show("done");say("Videon är klar.","Tryck på Spara för att lägga den i telefonen.");if(o.codec!=="avc")toast("Videon använder ett format som vissa tv-apparater inte spelar");}
    catch(e){show("go");if(!e.stop){console.error(e);toast("Videon kunde inte skapas: "+(e.message||e),"e");}}
    finally{film.on=false;V2.job(null);}
  };
  Q("fStop").onclick=()=>{film.stop=true;};Q("fSave").onclick=()=>film.blob&&dl(film.blob,film.name);Q("fAgain").onclick=()=>{Q("fVid").pause();film.blob=null;film.sheet();};
  Q("fWav").onclick=async()=>{
    if(film.on||!cur||!analyzed)return;if(needHQ())return;film.on=true;const b=Q("fWav"),nm=(cur.title.replace(/[\\/:*?"<>|]+/g," ").trim()||"karaoke")+" (karaoke"+suffix()+").m4a";b.disabled=true;b.textContent="Gör klart ljudet";
    try{const M=await bunny(),v=ver,n=v.bufs.inst.length,sr=buf.sampleRate,[L,R]=mixDown([v.bufs.inst,v.bufs.voc,v.bufs.kor],["inst","voc","kor"].map(c=>t=>V2.gain(c,t)));
      const out=new M.Output({format:new M.Mp4OutputFormat({fastStart:"in-memory"}),target:new M.BufferTarget()}),as=new M.AudioBufferSource({codec:"aac",bitrate:256000});out.addAudioTrack(as);await out.start();
      for(let i=0;i<n;i+=sr){const q=Math.min(n-i,sr),ab=new AudioBuffer({length:q,numberOfChannels:2,sampleRate:sr});ab.copyToChannel(L.subarray(i,i+q),0);ab.copyToChannel(R.subarray(i,i+q),1);await as.add(ab);}
      as.close();await out.finalize();dl(new Blob([out.target.buffer],{type:"audio/mp4"}),nm);}
    catch(e){console.error(e);toast("Ljudet kunde inte sparas: "+(e.message||e),"e");}
    finally{film.on=false;b.disabled=false;b.textContent="Spara ljudet som m4a";}};
})();

/* ── igång ── */
look(con);chips();V2.changed();
let lt=0;const fr=n=>{requestAnimationFrame(fr);const d=n-lt;if(document.hidden||d<11||!$("syn").hidden)return;lt=n;
  const t=buf?curT():0;if(!film.on)levels(t);if(!tapMode)words(t);labels();
  if(buf&&!drag){const p=t/buf.duration;G("vSeek").value=p*1000;G("vSeek").style.setProperty("--p",p*100+"%");const s=fmt(t);if(s!==fr.s){fr.s=s;G("vT").textContent=s;}}
  if(fr.p!==playing){fr.p=playing;G("vPlay").innerHTML=playing?IS:IP;G("vPlay").setAttribute("aria-label",playing?"Pausa":"Spela");}
  if(!film.on&&(!$("sheetWrap").classList.contains("on")||con!=="ark"))draw(Math.min(.05,d/1000));};
requestAnimationFrame(fr);
V2.test={film,wish,local,plan,look,sing,lev,apply};
}else{
  const b=document.createElement("button");b.className="btn";b.textContent="Prova det nya gränssnittet";b.onclick=()=>{LS.set("ks_v2",true);location.reload();};
  const w=document.createElement("div");w.className="blk";w.append(b);document.querySelector("#sh-more .shHead").after(w);
}
