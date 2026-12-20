// 첫 화면 핵심 스타일 수집기: 운영(또는 데모) 홈에 소스 static/style.css 를 끼워 넣고,
// 브라우저가 알려 주는 '쓰인 규칙'의 글자 위치를 모아 JSON 으로 저장합니다. 사용: PAGE=finder node critical_collect.mjs <out.json> <source style.css> (PAGE 를 비우면 홈). 저장된 기록이 있는 모습은 STATE_FILE=<키→값 JSON> 와 SEG=<MY 구역: favs|visit|more> 로 흉내 냄
import fs from 'fs';
const out=process.argv[2], srcPath=process.argv[3];
const { chromium } = await import(process.env.PLAYWRIGHT_PATH || 'playwright');
const src=fs.readFileSync(srcPath,'utf8');
const SITE=process.env.SITE||'https://www.jipgam.kr';
const STATE=process.env.STATE_FILE?JSON.parse(fs.readFileSync(process.env.STATE_FILE,'utf8')):null;
const sv={budget:5,py:[],gus:[],works:[],two:false,commute:'any',age:'',stn:0,sch:0,must:[],step:0};
const configs=[]; 
for (const w of [320,360,390,430,600,768,820,1024,1280,1440,1920]) for (const dark of [0,1]) for (const seed of [0,1]) configs.push({region:'daejeon',w,dark,seed,reduce:0});
configs.push({region:'daejeon',w:390,dark:0,seed:0,reduce:1},{region:'daejeon',w:1440,dark:1,seed:1,reduce:1});
for (const r of ['sejong','cheongju','seoul']) configs.push({region:r,w:390,dark:0,seed:0,reduce:0},{region:r,w:1440,dark:1,seed:1,reduce:0});
// PAGE_LIST=["daejeon/apt/30170-86", ...] 처럼 주소를 여러 개 주면(단지 상세처럼 같은 모양의 문서가 많은 화면) 주소마다 폭 390·820·1440 × 밝기 2가지로 모음
const LIST=process.env.PAGE_LIST?JSON.parse(process.env.PAGE_LIST):null;
if (LIST){ configs.length=0; for (const path of LIST) for (const w of [390,820,1440]) for (const dark of [0,1]) configs.push({path,region:'',w,dark,seed:0,reduce:0}); configs.push({path:LIST[0],region:'',w:390,dark:0,seed:0,reduce:1}); }
const b=await chromium.launch(); const used=new Set(); const log=[];
for (const c of configs){
  const ctx=await b.newContext({viewport:{width:c.w,height:c.w<700?844:900},colorScheme:c.dark?'dark':'light',reducedMotion:c.reduce?'reduce':'no-preference',serviceWorkers:'block',hasTouch:c.w<700,isMobile:c.w<700});
  await ctx.addInitScript(([seed,sv,st,seg])=>{try{sessionStorage.setItem('dj-intro','1');if(seg)sessionStorage.setItem('my-seg',seg);if(seed){localStorage.setItem('djdex:survey',JSON.stringify(sv))}
    if(st){for(const [k,v] of Object.entries(st)) localStorage.setItem('djdex:'+k,JSON.stringify(v))}}catch(e){}},[c.seed,sv,STATE,process.env.SEG||'']);
  const p=await ctx.newPage();
  await p.route(/static\/style\.css/,async route=>route.fulfill({status:200,contentType:'text/css; charset=utf-8',body:src}));
  const cdp=await ctx.newCDPSession(p); await cdp.send('DOM.enable'); await cdp.send('CSS.enable');
  const heads=[]; cdp.on('CSS.styleSheetAdded',e=>heads.push(e.header)); await cdp.send('CSS.startRuleUsageTracking');
  await p.goto(c.path?`${SITE}/${c.path}`:`${SITE}/${c.region}/${process.env.PAGE||''}`,{waitUntil:'networkidle'}).catch(()=>{}); await p.waitForTimeout(3500);
  const r=(await cdp.send('CSS.stopRuleUsageTracking')).ruleUsage; const h=heads.find(x=>/static\/style\.css/.test(x.sourceURL));
  let n=0; if(h) for (const x of r) if(x.styleSheetId===h.styleSheetId&&x.used){used.add(x.startOffset+':'+x.endOffset); n++;}
  log.push(`${c.path||c.region} ${c.w}px ${c.dark?'dark':'light'} seed${c.seed} reduce${c.reduce}: 쓰인 규칙 ${n}`);
  await ctx.close(); }
await b.close();
fs.writeFileSync(out,JSON.stringify({srcLen:src.length,ranges:[...used].map(s=>s.split(':').map(Number)),log}));
console.log(log.join('\n')); console.log('합친 범위',used.size);
