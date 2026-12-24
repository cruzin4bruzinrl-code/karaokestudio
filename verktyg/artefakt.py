import re,os,shutil,sys
K='/home/claude/ks/';O='/home/claude/work/art/';M='/home/claude/work/m/'
def sub(f,rs):
    s=open(K+f).read()
    for a,b in rs:
        if b in s: continue
        assert s.count(a)==1,(s.count(a),a[:80]);s=s.replace(a,b)
    open(K+f,'w').write(s)
# --- gemensam kod: hjärnan kan vara Claude, och kan mer än förut
sub('immersiv.js',[
('Går önskan inte att göra med dessa spår: förklara kort i svar och lämna andringar tom.\nSvara ENBART med JSON: {"svar":"en kort mening på svenska, du-tilltal, om vad som nu gäller","andringar":[{"spar":"lead","rader":[0,1],"niva":0}],"ton":null,"tempo":null}\n',
 '''Går önskan inte att göra med dessa spår: förklara kort i svar och lämna andringar tom. Är önskan verkligen oklar: ställ en kort fråga i svar och ändra inget. Rättar användaren dig, utgå från samtalet hittills och gör om det som blev fel.
Rättar användaren vem som sjunger en rad, fyll i sangare (m=man, k=kvinna, b=båda). Vill användaren höra ett ställe eller börja sjunga därifrån, sätt spela till radnumret.
Samtalet hittills: ${JSON.stringify(talk.id===cur.id?talk.t:[])}
Svara ENBART med JSON: {"svar":"en kort mening på svenska, du-tilltal, om vad som nu gäller","andringar":[{"spar":"lead","rader":[0,1],"niva":0}],"sangare":[{"rader":[2],"vem":"k"}],"ton":null,"tempo":null,"spela":null}
'''),
('const ask=t=>`Du är','let talk={id:0,t:[]};\nconst ask=t=>`Du är'),
('  if(!n)hist.pop();did();return n;','''  if(!n)hist.pop();
  const f=cur.voxFix&&cur.voxFix.length===LN.length?cur.voxFix:Array(LN.length).fill("");let sx=0;
  for(const a of Array.isArray(p.sangare)?p.sangare:[])if("mkb".includes(a.vem)&&a.vem&&Array.isArray(a.rader))a.rader.forEach(i=>{if(i>=0&&i<f.length){f[i]=a.vem;sx=1;}});
  if(sx){cur.voxFix=f;sexes();}
  did();
  if(typeof p.spela==="number"&&LN[p.spela]&&cur.lyrState==="synced"){seek(Math.max(0,LN[p.spela].s+lyrOffset-1.5));follow=true;if(!playing)togglePlay();}
  return n;'''),
('  let p=null,src="";\n  if(gemKey){','''  let p=null,src="";
  const claude_=V2.claude&&await Promise.race([V2.claude,sleep(10000)]);
  if(claude_){
    const c=new AbortController(),k=setTimeout(()=>c.abort(),60000);
    try{p=await claude_.json(ask(t),{signal:c.signal,cache:false});src="Tolkat av Claude";}
    catch(e){console.warn("Claude",e);p=null;src=e&&e.code==="not_granted"?"Du har inte tillåtit Claude här, enkel tolkning användes":e&&e.code==="rate_limited"?"Din Claude-gräns är nådd just nu, enkel tolkning användes":"Claude svarade inte, enkel tolkning användes";}
    clearTimeout(k);
  }else if(V2.claude)src="Claude är inte ansluten här, enkel tolkning användes";
  else if(gemKey){'''),
('say(typeof p.svar==="string"?p.svar:"Klart.",src);apply(p);','if(talk.id!==cur.id)talk={id:cur.id,t:[]};talk.t.push({anvandaren:t,du:String(p.svar||"")});talk.t=talk.t.slice(-6);say(typeof p.svar==="string"?p.svar:"Klart.",src);apply(p);'),
('const SR=window.SpeechRecognition||','const SR=!V2.claude&&(window.SpeechRecognition||'.replace('(window','window') if 0 else 'const SR=V2.claude?null:window.SpeechRecognition||'),
('/* ── knappar ── */\n','''if(V2.claude&&window.claude&&claude.use)claude.use("dictation").then(d=>{if(!d)return;const m=G("vMic");m.hidden=false;let on=false,base="";
  d.onPartial(e=>{G("vQ").value=base+e.text;});d.onFinal(e=>{base+=e.text+" ";G("vQ").value=base;});
  d.onState(e=>{on=e.state==="listening";m.classList.toggle("on",on);if(on&&playing)pause();});
  m.onclick=()=>{if(on)d.stop().then(()=>wish(G("vQ").value)).catch(()=>{});else{base="";d.start().catch(e=>{if(e&&e.code==="not_granted")m.hidden=true;});}};}).catch(()=>{});

/* ── knappar ── */
'''),
])
sub('index.html',[
('  if(window.KS_PARTS)a=Object.assign({},a,{urls:[KS_PARTS[a.file]||[]]});','  if(window.KS_PARTS)a=Object.assign({},a,{urls:[KS_PARTS[a.file].u],size:KS_PARTS[a.file].size,min:KS_PARTS[a.file].size});'),
('''      const r=await fetch(u);if(!r.ok)throw new Error("HTTP "+r.status);
      const total=Math.max(+r.headers.get("content-length")||0,a.size),rd=r.body.getReader(),parts=[];let got=0;
      for(;;){const{done,value}=await rd.read();if(done)break;parts.push(value);got+=value.length;if(onP)onP(Math.min(1,got/total),got);}
''','''      const parts=[];let got=0;
      for(const x of [].concat(u)){
        const r=await fetch(x);if(!r.ok)throw new Error("HTTP "+r.status);
        const total=Array.isArray(u)?a.size:Math.max(+r.headers.get("content-length")||0,a.size),rd=r.body.getReader();
        for(;;){const{done,value}=await rd.read();if(done)break;parts.push(value);got+=value.length;if(onP)onP(Math.min(1,got/total),got);}
      }
'''),
('function dl(blob,name){','function dl(blob,name){if(window.KS_SAVE)return KS_SAVE(blob,name);'),
('const V2={on:LS.get("ks_v2",true),','const V2={claude:window.KS_CLAUDE||null,on:!!window.KS_CLAUDE||LS.get("ks_v2",true),'),
])
# --- bygg versionen inne i Claude
shutil.rmtree(O,ignore_errors=True);os.makedirs(O+'m');os.makedirs(O+'ort')
for d in('fonts','looks','lex','video'):shutil.copytree(K+d,O+d)
for f in('immersiv.js','immersiv.css','three.min.js','icon-192.png'):shutil.copy(K+f,O+f)
for f in('ort.webgpu.min.js','ort-wasm-simd-threaded.jsep.mjs','ort-wasm-simd-threaded.jsep.wasm'):shutil.copy('/home/claude/work/ort/package/dist/'+f,O+'ort/'+f)
C=28_000_000;parts={}
for f in('Kim_Vocal_2.onnx','UVR_MDXNET_1_9703.onnx','UVR_MDXNET_KARA_2.onnx','voice-gender-q8.onnx','base-encoder.int8.onnx','base-decoder.int8.onnx','base-tokens.txt'):
    b=open(M+('small/' if os.path.exists(M+'small/'+f) else '')+f,'rb').read();parts[f]=[]
    for i in range(0,len(b),C):
        n=f"m/{f.split('.')[0].lower().replace('_','-')}-{i//C}"+('.txt' if f.endswith('txt') else '.bin');open(O+n,'wb').write(b[i:i+C]);parts[f].append(n)
    parts[f]={'u':parts[f],'size':len(b)}
import json
s=open(K+'index.html').read()
s=re.sub(r'<link rel="manifest"[^>]*>\n|<link rel="apple-touch-icon"[^>]*>\n','',s)
s=re.sub(r'<title>.*?</title>','<title>KaraokeStudio med Claude</title>\n<meta name="claude:search" content="Karaokeapp på svenska. Man väljer en låt från telefonen, appen tar bort sången, lägger texten i takt och Claude förstår önskemål som att ta bort mannens röst eller behålla kören. Tre utseenden: glödande gestalter, stort textark och tygband.">',s,count=1)
boot='''<script>
/* versionen inne i Claude: Claude tolkar önskemålen, modellerna ligger bredvid sidan */
window.KS_PARTS=%s;
window.KS_ORT_BASE=new URL("ort/",document.baseURI).href;
window.KS_CLAUDE=window.claude&&claude.use?claude.use("sample").catch(()=>null):Promise.resolve(null);
window.KS_SAVE=async(blob,name)=>{const m={too_large:"Filen är för stor för Claude-appen. Öppna appen på claude.ai i webbläsaren och spara där.",host_unavailable:"Claude-appen kan inte spara filer här. Öppna appen på claude.ai i webbläsaren.",rejected_extension:"Det filformatet går inte att spara inne i Claude. Spara videon i stället."};try{const d=await claude.use("downloads");if(!d)throw{code:"host_unavailable"};await d.save({filename:name,data:blob});if(window.toast)toast("Sparad","s");}catch(e){if(e&&e.code==="declined")return;if(window.toast)toast(m[e&&e.code]||"Filen sparades inte. Prova igen.","e");}};
{let m0="",t0=0;window.confirm=m=>{if(m===m0&&Date.now()-t0<6000){m0="";return true;}m0=m;t0=Date.now();if(window.toast)toast("Tryck en gång till för att bekräfta.");return false;};}
</script>
'''%json.dumps(parts)
s=s.replace('<head>','<head>\n'+boot,1)
# nätvägar som inte finns i Claude
s=s.replace('</head>\n<body>','</head>\n<body>',1)
open(O+'index.html','w').write(s)
c=open(O+'immersiv.css').read()+'\n.gemBlk,details.more:has(>.gemBlk),details.more:has(>.getTx),#bInstall{display:none!important}\n'
open(O+'immersiv.css','w').write(c)
