"use strict";
window.runGameTests=async function(){
 if(busy)throw new Error("Wait for the current attempt to finish before testing.");
 const saved={state:state?JSON.stringify(state):null,clock:{...clock},screen,connection:{...connection},bridgeStatus,fetch:window.fetch,confirm:window.confirm,galleryTeam,galleryRound,archives:localStorage.getItem(ARCHIVE_KEY),game:localStorage.getItem(KEY),config:localStorage.getItem(CONFIG_KEY),legacyConfig:localStorage.getItem(LEGACY_CONFIG_KEY),notice:$("notice").textContent,noticeHidden:$("notice").classList.contains("hidden"),error:$("error").textContent,errorHidden:$("error").classList.contains("hidden")};
 const results=[],requests=[];
 let sixTeams;
 const check=(name,ok)=>{if(!ok)throw new Error("FAIL: "+name);results.push(name)};
 const reject=(name,fn)=>{let failed=false;try{fn()}catch{failed=true}check(name,failed)};
 const reply=content=>new Response(JSON.stringify({choices:[{message:{content:JSON.stringify(content)}}]}),{status:200,headers:{"Content-Type":"application/json"}});
 const circleSvg=color=>`<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 640 400"><rect width="640" height="400" fill="white"/><circle cx="320" cy="200" r="80" fill="${color}"/></svg>`;
 function mock(handler){window.fetch=async(url,options)=>{const body=JSON.parse(options.body);requests.push({url,body,headers:options.headers});return handler(body)}}
 function start(mode="ai"){state=fresh("Regression team",["A","B","C","D"],mode);clock={remaining:60,deadline:null};screen="game";connection={drawModel:"drawing-test",judgeModel:"vision-test"};busy=false;clearError();hideNotice();render()}
 function noRubric(){return cards.every(c=>!Object.hasOwn(c,"checks"))&&!document.querySelector("[data-check]")}
 async function targetVisible(){await document.querySelector("#target-picture img").decode();const deadline=performance.now()+1000;do{await new Promise(resolve=>requestAnimationFrame(resolve))}while(!clock.started&&performance.now()<deadline)}
 try{
  window.confirm=()=>{throw new Error("Use in-page confirmation, not native dialogs.")};
  localStorage.removeItem(ARCHIVE_KEY);
  check("word counting and whitespace",wordCount(" one\n two ")===2&&wordCount("")===0&&wordCount(Array(61).fill("a").join(" "))===61);
  for(let i=0;i<6;i++)check("reference SVG "+i,sanitizeSvg(art(i)).includes("<svg"));
  for(let i=0;i<6;i++)check("scripted demo SVG "+i,sanitizeSvg(art(i,true)).includes("<svg"));
  const legacyHashes=["65986bf6b732720ddf79457d0700379db780c92188fd03d5890746751ca78ec5","9a31e3ba74023af73370a6706161e928a7bcd658f2ede6f8879f6bc7623cf1e9","bbeea584a6dd3e10e034b6dc2b890d70821629fd84c42168e3d8acb8a76434ee","991157181b7f4af171500b30285caccaefae71cab0517d838bd11d568cdb061f","91e9ea93e39d9f999184c2010dd9917177512a160188120a4d6c892ec75072e4","d2beb1838b7705d0440adaf1e73fc2268abf0b5f968eb149660fef2a8f9152a3"];
  const pack2Hashes=["29d7f2e665e46fd0c7a70f8593b9b87d1d2d4c01bbfecda08caec563d17d0422","f14431c6de5388fc04965f0e6dcc9e59d40e6a13777cf2a7b691aeb81e47488b","d93cc46b201a4b69f3da29889081fcbc40032be6ead4bce7b737c011d6c27bac","c5f752d8a7783f54f6369735fd8d446d8d7925276ba51759ef276e4f612e84f5","0cc602831dcd9567adcbd050fe0c2b6f5f70a281e41a62d1a7c6231cc0b11857","05df3f1cb8230f355039031b12941fd5c87f36e73b6748dd3b057793acd420d5"];
  for(let i=0;i<6;i++){
   const legacy=art(i,false,1),hash=Array.from(new Uint8Array(await crypto.subtle.digest("SHA-256",new TextEncoder().encode(legacy)))).map(v=>v.toString(16).padStart(2,"0")).join("");
   check("legacy reference stays byte-identical "+i,hash===legacyHashes[i]);
   const pack2Hash=Array.from(new Uint8Array(await crypto.subtle.digest("SHA-256",new TextEncoder().encode(art(i,false,2))))).map(v=>v.toString(16).padStart(2,"0")).join("");
   check("pack 2 reference stays byte-identical "+i,pack2Hash===pack2Hashes[i]);
   const parse=svg=>new DOMParser().parseFromString(svg,"image/svg+xml");
   check("richer scene adds at least four distinct object groups "+i,parse(art(i)).querySelectorAll("svg > g").length>=parse(legacy).querySelectorAll("svg > g").length+4);
  }
  const drawingShapes=svg=>Array.from(new DOMParser().parseFromString(svg,"image/svg+xml").querySelectorAll("path,rect,circle,ellipse,line,polyline,polygon,text")).map(node=>node.outerHTML).join("");
  for(const i of [1,2]){
   check("spatial demo preserves ordinary object shapes "+i,drawingShapes(art(i,true))===drawingShapes(art(i)));
   check("spatial demo visibly differs from its reference "+i,await rasterize(art(i,true))!==await rasterize(art(i)));
  }
  for(let i=0;i<6;i++)check("coherent scene demo changes relationships without replacing objects "+i,drawingShapes(art(i,true))===drawingShapes(art(i))&&await rasterize(art(i,true))!==await rasterize(art(i)));
  const setupPreview=document.createElement("div");setupPreview.innerHTML=setup();const demo=setupPreview.querySelector("video");
  check("start page has a local, opt-in demo and transcript",demo.controls&&demo.playsInline&&!demo.autoplay&&demo.preload==="none"&&demo.querySelector("source").getAttribute("src")==="demo.mp4"&&setupPreview.querySelector("details").textContent.includes("Nobody assigned the hat a wearer"));
  for(const [name,svg] of [["script",'<svg xmlns="http://www.w3.org/2000/svg"><script/></svg>'],["event",'<svg xmlns="http://www.w3.org/2000/svg" onload="alert(1)"/>'],["external resource",'<svg xmlns="http://www.w3.org/2000/svg"><rect fill="url(https://example.com)"/></svg>']])reject("reject "+name,()=>sanitizeSvg(svg));
  for(const similarity of [-1,101,70.5,"70",true,null])reject("reject invalid percentage "+similarity,()=>parseJudgment(JSON.stringify({similarity,compliant:true,violations:[]}),"Draw a circle."));
  for(const similarity of [0,37,100])check("accept percentage "+similarity,parseJudgment(JSON.stringify({similarity,compliant:true,violations:[]}),"Draw a circle.").similarity===similarity);
  reject("reject old checklist score shape",()=>parseJudgment('{"checks":[true,true,true,true,true],"compliant":true,"violations":[]}',"Draw a circle."));
  check("percentage needs no compliance fields",parseJudgment('{"similarity":67}').similarity===67);
  reject("reject empty model name",()=>validateConnection({drawModel:"",judgeModel:"b"}));
  reject("reject invalid model name",()=>validateConnection({drawModel:"a b",judgeModel:"b"}));
  check("model settings exclude credentials and endpoints",Object.keys(validateConnection({drawModel:"a",judgeModel:"b",key:"never-save",base:"https://example.invalid"})).join(",")==="drawModel,judgeModel");
  localStorage.removeItem(CONFIG_KEY);localStorage.removeItem(LEGACY_CONFIG_KEY);
  check("new installs use separate fast vision judge",loadConnection().drawModel==="gpt-6.1-sol"&&loadConnection().judgeModel==="claude-haiku-5.5");
  localStorage.setItem(LEGACY_CONFIG_KEY,JSON.stringify({drawModel:"gpt-6.1-sol",judgeModel:"gpt-6.1-sol"}));
  check("old default judge migrates without changing drawing model",JSON.stringify(loadConnection())===JSON.stringify(DEFAULT_MODELS));
  localStorage.setItem(CONFIG_KEY,JSON.stringify({drawModel:"gpt-6.1-sol",judgeModel:"gpt-6.1-sol"}));
  check("explicit model choices after migration are preserved",loadConnection().judgeModel==="gpt-6.1-sol");
  localStorage.removeItem(CONFIG_KEY);localStorage.setItem(LEGACY_CONFIG_KEY,JSON.stringify({drawModel:"custom-draw",judgeModel:"custom-judge"}));
  check("legacy custom models are preserved",loadConnection().drawModel==="custom-draw"&&loadConnection().judgeModel==="custom-judge");
  const png=await rasterize(circleSvg("red"));
  const promptPreview=document.createElement("div"),literalPrompt='<img src="invalid" onerror="alert(1)">';
  promptPreview.innerHTML=submittedPrompt(literalPrompt);
  check("visible prompt remains inert text",!promptPreview.querySelector("img")&&promptPreview.querySelector("pre").textContent===literalPrompt);
  check("real PNG rasterization",png.startsWith("data:image/png;base64,")&&png.length>1000);
  const pair=new Image();pair.src=await rasterizePair(circleSvg("red"),circleSvg("blue"));await pair.decode();
  const canvas=document.createElement("canvas");canvas.width=1280;canvas.height=440;const context=canvas.getContext("2d");context.drawImage(pair,0,0);
  check("single composite respects one-image model limit",pair.naturalWidth===1280&&pair.naturalHeight===440);
  const left=context.getImageData(320,240,1,1).data,right=context.getImageData(960,240,1,1).data;
  check("reference left, candidate right",left[0]===255&&left[1]===0&&left[2]===0&&right[0]===0&&right[1]===0&&right[2]===255);
  const beforeTarget=Date.now();start();await targetVisible();
  check("unstarted averages are both zero",total()===0&&total(state,true)===0&&$("tried-average").textContent==="0%"&&$("all-average").textContent==="0%");
  check("timer automatically starts with displayed target",clock.started&&clock.deadline>=beforeTarget+59000&&clock.deadline<=Date.now()+60000&&$("toggle-timer").textContent==="Pause timer");
  const firstDeadline=clock.deadline;render();await targetVisible();
  check("rendering same picture does not restart timer",clock.deadline===firstDeadline);
  $("toggle-timer").click();render();await targetVisible();
  check("paused countdown remains paused on render",clock.started&&clock.deadline===null);
  $("toggle-timer").click();const resumedDeadline=clock.deadline;persist();state=null;restore();render();await targetVisible();
  check("reload preserves running deadline",clock.deadline===resumedDeadline);
  state.rounds[1].attempts=[{submission:"Zero still counts as tried.",svg:circleSvg("red"),trick:"No match.",similarity:0,source:"ai"}];
  state.rounds[4].attempts=[{submission:"A strong match.",svg:circleSvg("blue"),trick:"Close.",similarity:80,source:"ai"}];render();
  check("zero scores count in tried average and unstarted remain zero",total()===40&&total(state,true)===13.3&&$("tried-average").textContent==="40%"&&$("all-average").textContent==="13.3%"&&document.querySelector(".sidebar").textContent.includes("2/6 tried"));
  persist();state=null;restore();render();check("both live averages survive reload",total()===40&&total(state,true)===13.3);
  start();
  let releaseJudge,judgeStarted;
  const judging=new Promise(resolve=>judgeStarted=resolve);
  mock(body=>body.messages[0].content===DRAW_RULES?reply({svg:circleSvg("red"),trick:"The loophole department is on lunch."}):new Promise(resolve=>{releaseJudge=()=>resolve(reply({similarity:71,compliant:true,violations:[]}));judgeStarted()}));
  current().submission="Draw one red circle.";
  const pendingWork=submitAttempt();await judging;
  check("drawing displayed before judge responds",state.phase==="processing"&&!!document.querySelector("#pending-drawing img")&&current().attempts.length===0);
  check("exact prompt visible during judging",document.querySelector(".submitted-prompt")?.textContent==="Draw one red circle.");
  check("judging does not run writing countdown",clock.deadline===null&&!$("clock"));
  check("judging view hides rubric",noRubric());
  chooseRound(4);check("scenario navigation is locked during generation and judging",state.round===0&&[...document.querySelectorAll("[data-scenario]")].every(button=>button.disabled));
  releaseJudge();await pendingWork;
  check("exact prompt remains visible with scored picture",document.querySelector(".submitted-prompt")?.textContent==="Draw one red circle."&&!document.querySelector(".submitted-prompt").closest("details"));
  check("real scores retain their judge calibration version",current().attempts[0].judgeVersion===JUDGE_VERSION&&resultsReport().rounds[0].attempts[0].judgeVersion===JUDGE_VERSION);
  start();
  mock(body=>body.messages[0].content===DRAW_RULES?reply({svg:circleSvg("red"),trick:"Clear instructions honored."}):reply({similarity:current().attempts.length===2?41+state.round:[93,78][current().attempts.length],compliant:true,violations:[]}));
  for(let round=0;round<6;round++){
   for(let attempt=0;attempt<3;attempt++){
    check("criteria hidden while writing "+round+"."+attempt,noRubric());
    current().submission="Draw one red circle.";
    const requestCount=requests.length;
    const work=submitAttempt();const duplicate=submitAttempt();await Promise.all([work,duplicate]);
    check("automatic generation + judging "+round+"."+attempt,requests.length===requestCount+2&&state.phase==="feedback");
    check("one attempt despite double submit "+round+"."+attempt,current().attempts.length===attempt+1);
    check("criteria hidden in feedback "+round+"."+attempt,noRubric());
    check("all tried latest attempts contribute to live average "+round+"."+attempt,total()===Math.round((round*(81+round)/2+[93,78,41+round][attempt])/(round+1)*10)/10);
    check("percentage displayed without checklist units "+round+"."+attempt,document.querySelector(".receipt strong").textContent===points(current().attempts.at(-1))+"%"&&!$("main").textContent.includes("/ 5"));
    check("no manual scoring or host steps "+round+"."+attempt,!$("host-score")&&!$("copy-prompt")&&!$("import-svg"));
    if(attempt<2)$("next-try").click();
   }
   check("last score not best score "+round,finalScore(current())===41+round&&points(current().attempts[0])===93);
   $("next-round").click();
  }
  check("all 18 attempts complete",state.phase==="results"&&state.rounds.every(r=>r.attempts.length===3));
  check("stage percentage averages only six final scores",total()===43.5&&document.querySelector(".big-score").textContent==="43.5%");
  check("results hide rubric",noRubric());
  const ids=[...document.querySelectorAll("[id]")].map(node=>node.id);
  check("results and sidebar actions have unique IDs",new Set(ids).size===ids.length&&!!$("export-results")&&!!$("new-team-results"));
  $("export-results").click();check("right-hand results export opens the JSON view",screen==="export"&&JSON.parse($("export-json").value).total===43.5);$("back-game").click();
  $("new-team-results").click();check("right-hand next-game button opens confirmation",screen==="confirm-new"&&!!$("confirm-team-action"));$("cancel-team-action").click();
  for(const request of requests){
   const drawing=request.body.messages[0].content===DRAW_RULES;
   if(drawing)check("drawing request sees only current prompt",request.body.messages.length===2&&request.body.messages[1].role==="user"&&Object.keys(JSON.parse(request.body.messages[1].content)).join(",")==="drawing_instructions"&&!JSON.stringify(request.body).includes("private_checks")&&!request.body.messages.some(m=>Array.isArray(m.content)));
   else{
    check("judge receives one combined rasterized image",request.body.messages[1].content.filter(c=>c.type==="image_url"&&c.image_url.url.startsWith("data:image/png;base64,")).length===1);
    check("judge sees no prompt, checklist or target description",request.body.messages[1].content[0].text==="Compare reference LEFT with candidate RIGHT.");
   }
   check("transport uses local bridge without provider credentials",request.url==="/api/chat"&&!request.headers.Authorization&&request.headers["X-Game-Token"]===bridgeToken()&&!Object.hasOwn(request.body,"temperature")&&!Object.hasOwn(request.body,"max_tokens"));
  }
  persist();const expected=JSON.stringify(state);state=null;restore();
  check("completed game restores",state.phase==="results"&&total()===43.5&&JSON.stringify(state)===expected);
  start();
  mock(body=>body.messages[0].content===DRAW_RULES?reply({svg:circleSvg("red"),trick:"No loophole."}):reply({similarity:current().attempts.length?31:85,compliant:true,violations:[]}));
  current().submission="Draw one red circle.";await submitAttempt();
  check("unfinished latest score contributes immediately",total()===85&&total(state,true)===14.2&&$("tried-average").textContent==="85%"&&$("all-average").textContent==="14.2%"&&!!$("next-scenario")&&document.querySelector('[data-scenario="0"] .level-score').textContent==="85%"&&document.querySelector('[data-scenario="1"] .level-score').textContent==="--"&&!resultsReport().rounds[0].attempts[0].counts);
  $("next-try").click();await targetVisible();
  check("next try starts a fresh automatic minute",clock.started&&clock.deadline>Date.now()+59000);
  current().submission="Draw one red circle.";await submitAttempt();
  check("level percentage updates downward, never keeps the best",document.querySelector('[data-scenario="0"] .level-score').textContent==="31%");
  $("next-scenario").click();
  check("Next keeps remaining tries and latest score without locking",state.round===1&&state.rounds[0].attempts.length===2&&!finished(state.rounds[0])&&finalScore(state.rounds[0])===null&&total()===31&&total(state,true)===5.2&&validState(state));
  const liveReport=resultsReport();check("partial export includes both averages and live contributions",liveReport.total===31&&liveReport.allPicturesAverage===5.2&&liveReport.triedPictures===1&&liveReport.completedPictures===0&&liveReport.rounds[0].attempts[1].countsTowardCurrentAverage&&!liveReport.rounds[0].attempts[0].countsTowardCurrentAverage);
  await targetVisible();check("next picture starts its countdown automatically",clock.started&&clock.deadline>Date.now()+59000);
  for(let i=1;i<6;i++){current().submission="Draw one red circle.";await submitAttempt();$("next-scenario").click()}
  check("Next wraps back to an unfinished picture with tries available",state.round===0&&state.phase==="feedback"&&!!$("next-try")&&current().attempts.length===2);
  check("averages merge as soon as every image is tried, before finishing",!$("all-average")&&document.querySelectorAll(".sidebar .score").length===1&&$("tried-average").textContent==="76%"&&state.rounds.some(r=>!finished(r)));
  $("finish-team").click();check("finish has visible in-page confirmation",screen==="confirm-finish"&&!!$("confirm-team-action")&&state.phase!=="results");
  $("confirm-team-action").click();
  check("can finish all pictures after one or two tries",state.phase==="results"&&total()===76&&state.rounds.reduce((n,r)=>n+r.attempts.length,0)===7&&validState(state));
  const report=resultsReport();
  check("export preserves visual percentages and mean",report.total===76&&report.maximum===100&&report.completedPictures===6&&report.rounds[0].attempts[1].similarity===31);
  check("export marks only latest actual attempts counted",report.rounds[0].skipped===1&&report.rounds[0].attempts.length===2&&!report.rounds[0].attempts[0].counts&&report.rounds[0].attempts[1].counts&&report.rounds.slice(1).every(r=>r.skipped===2&&r.attempts.length===1&&r.attempts[0].counts));
  check("unsubmitted attempts cannot be skipped for points",!finished({attempts:[],finished:true})&&!validState({...state,rounds:state.rounds.map((r,i)=>i===0?{...r,attempts:[]}:r)}));
  persist();state=null;restore();check("early finishes survive restore",state.phase==="results"&&total()===76&&validState(state));
  start();
  let judgeCalls=0,drawCalls=0;
  mock(body=>{if(body.messages[0].content===DRAW_RULES){drawCalls++;return reply({svg:circleSvg("red"),trick:"Clear instructions honored."})}if(++judgeCalls===1)return new Response('{"error":{"message":"temporary failure"}}',{status:503});return reply({similarity:42,compliant:true,violations:[]})});
  current().submission="Draw one red circle.";await submitAttempt();
  check("evaluation error does not consume attempt",state.phase==="write"&&current().attempts.length===0&&current().pending!==null&&!$("error").classList.contains("hidden"));
  const pendingBeforeNavigation=current().pending.svg;chooseRound(4);chooseRound(0);
  check("pending drawing survives leaving and returning",current().pending.svg===pendingBeforeNavigation);
  await submitAttempt();
  check("retry reuses drawing",drawCalls===1&&judgeCalls===2&&current().attempts.length===1);
  start();const trustedRequests=[];
  mock(body=>{trustedRequests.push(body);return body.messages[0].content===DRAW_RULES?reply({svg:circleSvg("blue"),trick:"A creative interpretation."}):reply({similarity:45,compliant:false,violations:[{quote:"red circle",problem:"The circle is blue."}]})});
  current().submission="Draw one red circle.";await submitAttempt();
  check("first drawing is kept without a compliance rejection or redraw",trustedRequests.length===2&&state.phase==="feedback"&&current().attempts.length===1&&current().attempts[0].svg.includes('fill="blue"')&&points(current().attempts[0])===45);
  start();let savedDrawingCalls=0;
  current().submission="Draw one red circle.";current().pending={submission:current().submission,svg:circleSvg("blue"),trick:"Saved by the previous version.",repairs:2};persist();state=null;restore();render();
  mock(body=>{savedDrawingCalls++;check("old blocked drawing only needs evaluation",body.messages[0].content===JUDGE_RULES);return reply({similarity:0})});
  await submitAttempt();
  check("previously blocked pending drawing scores normally, even zero",savedDrawingCalls===1&&state.phase==="feedback"&&points(current().attempts[0])===0);
  start();mock(()=>new Response('{"error":{"message":"rejected"}}',{status:401}));
  current().submission="Draw one red circle.";await submitAttempt();
  check("generation error does not consume attempt",state.phase==="write"&&current().attempts.length===0&&current().pending===null);
  start();mock(body=>body.messages[0].content===DRAW_RULES?reply({svg:circleSvg("red"),trick:"No trick."}):reply({similarity:101,compliant:true,violations:[]}));
  current().submission="Draw one red circle.";await submitAttempt();
  check("malformed judgment cannot become a score",state.phase==="write"&&current().attempts.length===0&&current().pending!==null);
  const drawingBefore=current().pending.svg;state.phase="processing";persist();state=null;restore();
  check("interrupted judging restores pending drawing without consuming attempt",state.phase==="write"&&current().attempts.length===0&&current().pending.svg===drawingBefore);
  render();$("submission").value="Draw one blue circle.";$("submission").dispatchEvent(new Event("input"));
  check("editing invalidates pending drawing",current().pending===null);
  screen="connection";render();saveConnectionForm();
  check("no API key or endpoint controls",!$("api-key")&&!$("api-base"));
  check("only model choices are persisted",Object.keys(JSON.parse(localStorage.getItem(CONFIG_KEY))).sort().join(",")==="drawModel,judgeModel");
  start();await targetVisible();current().submission="Draft kept.";clock.deadline=Date.now()+20000;$("new-game").click();
  check("save confirmation pauses timer before any reset",screen==="confirm-new"&&clock.deadline===null&&clock.remaining<=20&&clock.remaining>=19&&current().submission==="Draft kept.");
  $("cancel-team-action").click();check("cancel retains draft and leaves timer paused",state.phase==="write"&&current().submission==="Draft kept."&&clock.started&&clock.deadline===null);
  for(const count of [61,1000]){
   start();mock(body=>body.messages[0].content===DRAW_RULES?reply({svg:circleSvg("red"),trick:"Size and placement only."}):reply({similarity:42}));
   const prompt=Array.from({length:count},(_,i)=>"detail"+i).join(" ");
   $("submission").value=prompt;$("submission").dispatchEvent(new Event("input"));
   check("long prompt stays enabled with an uncapped counter "+count,!$("submit").disabled&&$("word-count").textContent.startsWith(count+" words")&&!$("word-count").textContent.includes("/ 60"));
   await submitAttempt();
   check("manual generation receives the whole long prompt "+count,current().attempts[0].submission===prompt&&JSON.parse(requests.at(-2).body.messages[1].content).drawing_instructions===prompt);
   persist();state=null;restore();check("long prompt survives save and restore "+count,current().attempts[0].submission===prompt);
  }
  start();mock(body=>body.messages[0].content===DRAW_RULES?reply({svg:circleSvg("red"),trick:"No trick."}):reply({similarity:42,compliant:true,violations:[]}));
  const timedPrompt=Array(1000).fill("detail").join(" ");current().submission=timedPrompt;clock={remaining:1,deadline:Date.now()-1};tick();
  check("timer submits automatically without a host",busy&&state.phase==="processing");
  while(busy)await new Promise(resolve=>setTimeout(resolve,10));
  check("timer submission accepts all words without truncation",state.phase==="feedback"&&current().attempts.length===1&&current().attempts[0].submission===timedPrompt);
  start();clock={remaining:1,deadline:Date.now()-1};tick();
  check("empty timed prompt stays editable without spending a try",state.phase==="write"&&!busy&&current().attempts.length===0&&!$("submission").disabled);
  start("demo");window.fetch=()=>{throw new Error("Demo must never access the network.")};
  for(let i=0;i<3;i++){current().submission="Anything.";await submitAttempt();if(i<2)$("next-try").click()}
  check("offline demo automatic three-attempt flow",current().attempts.map(points).join(",")==="72,100,72"&&finalScore(current())===72);
  check("three-attempt cap",current().attempts.length===3);await submitAttempt();check("fourth attempt refused",current().attempts.length===3);
  start("demo");chooseRound(5);
  for(let i=0;i<3;i++){current().submission="Start with the sixth picture.";await submitAttempt();if(i<2)$("next-try").click()}
  check("finishing scenario six first does not prematurely finish team",$("next-round").textContent.includes("Next unfinished picture")&&$("finish-team").disabled);
  $("next-round").click();check("next unfinished scenario wraps to the start",state.round===0&&state.phase==="write"&&state.rounds[5].attempts.length===3);
  start("demo");await targetVisible();
  clock.deadline=Date.now()+37000;current().submission="Unsubmitted draft.";persist();
  document.querySelector('[data-scenario="5"]').click();await targetVisible();
  check("any scenario can be chosen first",state.round===5&&state.phase==="write"&&current().attempts.length===0&&validState(state));
  chooseRound(0);await targetVisible();
  check("navigation preserves draft and remaining countdown",current().submission==="Unsubmitted draft."&&clock.remaining<=37&&clock.remaining>=36&&clock.deadline<=Date.now()+37000);
  $("toggle-timer").click();chooseRound(4);chooseRound(0);await targetVisible();
  check("manual pause survives leaving and returning",clock.started&&clock.deadline===null);
  current().submission="First drawing.";await submitAttempt();
  chooseRound(5);current().submission="Sixth picture first try.";await submitAttempt();
  chooseRound(0);
  check("leaving a picture does not forfeit remaining tries",state.phase==="feedback"&&current().attempts.length===1&&!finished(current())&&!!$("next-try"));
  $("next-try").click();current().submission="Second prompt draft.";await targetVisible();clock.deadline=Date.now()+21000;persist();
  chooseRound(5);chooseRound(0);await targetVisible();
  check("unfinished next try resumes without granting a fresh minute",state.phase==="write"&&current().submission==="Second prompt draft."&&clock.remaining<=21&&clock.deadline<=Date.now()+21000);
  persist();state=null;restore();render();await targetVisible();
  check("returning draft and its countdown survive reload",current().submission==="Second prompt draft."&&clock.remaining<=21&&clock.deadline<=Date.now()+21000);
  await submitAttempt();chooseRound(5);chooseRound(0);$("next-try").click();await submitAttempt();
  check("returning can worsen score and still counts last",current().attempts.length===3&&finalScore(current())===72&&current().attempts[1].similarity===100);
  await submitAttempt();check("navigation cannot bypass three-try limit",current().attempts.length===3);
  persist();state=null;restore();render();
  check("out-of-order rounds restore without losing attempts",validState(state)&&state.rounds[0].attempts.length===3&&state.rounds[5].attempts.length===1);
  for(const index of [3,1,4,2]){chooseRound(index);current().submission="Scenario "+index;await submitAttempt()}
  check("team can finish after one try in every scenario",!$("finish-team").disabled&&state.round===2);
  $("finish-team").click();$("confirm-team-action").click();
  check("out-of-order completion uses each last result and both averages agree",state.phase==="results"&&validState(state)&&state.round===2&&total()===72&&total(state,true)===72&&state.rounds.every(finished));
  document.querySelector('[data-review="0"]').click();
  check("current-team gallery shows every drawing and exact prompt",screen==="gallery"&&document.querySelectorAll(".gallery-attempt").length===3&&document.querySelectorAll(".submitted-prompt")[0].textContent==="First drawing."&&document.querySelectorAll(".submitted-prompt")[1].textContent==="Second prompt draft.");
  check("gallery also merges averages once every picture has been tried",$("main").textContent.includes("Average over all 6 tried pictures: 72%.")&&!$("main").textContent.includes("All-picture average:"));
  check("gallery contains no scoring checklist",noRubric());
  $("back-game").click();
  const beforeExport=JSON.stringify(state);$("export").click();
  check("export visibly opens complete selectable JSON",screen==="export"&&$("export-json").readOnly&&JSON.parse($("export-json").value).team===state.team&&JSON.parse($("export-json").value).rounds.every((r,i)=>r.referenceSvg===referenceArt(i)));
  const anchorClick=HTMLAnchorElement.prototype.click,createObjectURL=URL.createObjectURL;let download,downloadBlob;
  try{
   URL.createObjectURL=function(blob){downloadBlob=blob;return createObjectURL.call(URL,blob)};
   HTMLAnchorElement.prototype.click=function(){download={href:this.href,name:this.download}};
   $("download-results").click();
   const exported=JSON.parse(await downloadBlob.text());
   check("download contains actual images, prompts and latest results",download.name.endsWith(".json")&&exported.rounds[0].attempts.length===3&&exported.rounds[0].attempts[0].submission==="First drawing."&&exported.rounds[0].attempts[2].similarity===72&&$("export-status").textContent.includes("Download requested"));
  }finally{HTMLAnchorElement.prototype.click=anchorClick;URL.createObjectURL=createObjectURL}
  const clipboardDescriptor=Object.getOwnPropertyDescriptor(navigator,"clipboard");let copied;
  try{
   Object.defineProperty(navigator,"clipboard",{configurable:true,value:{writeText:async text=>{copied=text}}});
   $("copy-results").click();await Promise.resolve();
   check("copy export contains the same complete JSON",copied===$("export-json").value&&$("export-status").textContent.includes("copied"));
   navigator.clipboard.writeText=async()=>{throw new Error("Test clipboard denied")};
   $("copy-results").click();await Promise.resolve();
   check("clipboard denial leaves selectable JSON and a visible fallback",!$("error").classList.contains("hidden")&&$("export-json").value===copied&&$("error").textContent.includes("copy it manually"));
  }finally{if(clipboardDescriptor)Object.defineProperty(navigator,"clipboard",clipboardDescriptor);else delete navigator.clipboard;clearError()}
  $("back-game").click();check("export never clears or changes the team",JSON.stringify(state)===beforeExport);
  const firstTeamId=state.id,firstGame=JSON.stringify(sanitizeGame(JSON.parse(JSON.stringify(state))));
  $("new-game").click();
  check("save action displays confirmation without clearing the team",screen==="confirm-new"&&state.id===firstTeamId&&!!$("confirm-team-action"));
  $("cancel-team-action").click();check("cancelling save keeps team and results",state.id===firstTeamId&&state.phase==="results"&&readArchives().length===0);
  $("new-team-results").click();$("confirm-team-action").click();
  check("next team archives before clearing current game",state===null&&localStorage.getItem(KEY)===null&&readArchives().length===1&&JSON.stringify(readArchives()[0].game)===firstGame);
  check("saving with the right-hand action returns to start-page video",!!$("intro-demo")&&!!$("setup-form"));
  $("gallery-button").click();
  check("archived team remains browsable between games",screen==="gallery"&&$("gallery-team").options.length===1&&document.querySelectorAll(".gallery-attempt").length===3);
  document.querySelector('[data-gallery-scenario="5"]').click();
  check("gallery can browse every scenario and prompt",galleryRound===5&&document.querySelector(".submitted-prompt").textContent==="Sixth picture first try.");
  start("demo");state.team='<img src=x onerror="alert(1)">';chooseRound(4);current().submission='<script>not executable</script>';await submitAttempt();
  check("partial games can be archived",archiveCurrent()&&readArchives().length===2);
  const partialId=state.id;current().attempts[0].similarity=13;archiveCurrent();
  check("archiving same game updates rather than duplicates",readArchives().length===2&&readArchives().find(entry=>entry.id===partialId).game.rounds[4].attempts[0].similarity===13);
  state=null;screen="gallery";galleryTeam=firstTeamId;render();const galleryBefore=localStorage.getItem(ARCHIVE_KEY);
  $("gallery-team").value=partialId;$("gallery-team").dispatchEvent(new Event("change"));document.querySelector('[data-gallery-scenario="4"]').click();
  check("team selection loads that team's images and literal prompt",document.querySelectorAll(".gallery-attempt").length===1&&document.querySelector(".submitted-prompt").textContent==='<script>not executable</script>'&&!document.querySelector("script:not([src])"));
  check("read-only browsing leaves stored scores unchanged",localStorage.getItem(ARCHIVE_KEY)===galleryBefore&&document.querySelector(".pill").textContent.includes("13%")&&document.querySelector('[data-gallery-scenario="4"]').textContent.includes("13%"));
  start("demo");persist();const activeBefore=localStorage.getItem(KEY),setItem=Storage.prototype.setItem;
  try{
   Storage.prototype.setItem=function(key,value){if(key===ARCHIVE_KEY)throw new DOMException("Test quota","QuotaExceededError");return setItem.call(this,key,value)};
   check("storage failure never discards current or archived teams",!archiveCurrent()&&!!state&&localStorage.getItem(KEY)===activeBefore&&localStorage.getItem(ARCHIVE_KEY)===galleryBefore&&!$("error").classList.contains("hidden"));
  }finally{Storage.prototype.setItem=setItem}
  localStorage.removeItem(ARCHIVE_KEY);start();delete state.pictureVersion;
  state.rounds[1].attempts=[{submission:"Previously closed early.",svg:circleSvg("red"),trick:"Legacy game.",similarity:12,source:"ai"}];state.rounds[1].finished=true;persist();state=null;restore();render();
  check("older active games reopen unused tries and retain old target",!finished(state.rounds[1])&&decodeURIComponent(document.querySelector("#target-picture img").src.split(",")[1])===art(0,false,1)&&validState(state));
  let legacyComparison;
  mock(body=>{if(body.messages[0].content===DRAW_RULES)return reply({svg:circleSvg("red"),trick:"Same saved target."});legacyComparison=body.messages[1].content[1].image_url.url;return reply({similarity:33})});
  current().submission="Draw one red circle.";await submitAttempt();
  const legacyPair=new Image();legacyPair.src=legacyComparison;await legacyPair.decode();context.drawImage(legacyPair,0,0);
  check("legacy judge compares original scene, not richer replacement",Array.from(context.getImageData(65,105,1,1).data).slice(0,3).join(",")==="244,241,231");
  check("legacy export includes its original reference",resultsReport().pictureVersion===1&&resultsReport().rounds[0].referenceSvg===art(0,false,1));
  const legacyId=state.id;archiveCurrent();state=null;screen="gallery";galleryTeam=legacyId;galleryRound=0;render();
  check("legacy gallery keeps original target beside saved drawing",decodeURIComponent(document.querySelector(".picture img").src.split(",")[1])===art(0,false,1));
  start("demo");state.pictureVersion=2;persist();state=null;restore();render();
  check("pack 2 saves retain their targets after coherent redesign",validState(state)&&referenceArt(0)===art(0,false,2));
  start("demo");check("new game selects coherent reference",referenceArt(0)===art(0,false,3)&&referenceArt(0)!==art(0,false,2));
  $("sample").click();check("demo wording matches new comic scene",current().submission===coherentCards[0].loose);
  current().submission="New pack.";await submitAttempt();const richerId=state.id;archiveCurrent();state=null;screen="gallery";galleryTeam=richerId;galleryRound=0;render();
  check("new gallery selects coherent target even beside older teams",readArchives().length===2&&decodeURIComponent(document.querySelector(".picture img").src.split(",")[1])===art(0,false,3));
  localStorage.removeItem(ARCHIVE_KEY);localStorage.removeItem(KEY);state=null;screen="game";clock={remaining:60,deadline:null};render();
  const teams=[],expectedAttempts=new Map(),latestScores=new Map();
  const orders=[[0,1,2,3,4,5],[5,4,3,2,1,0],[2,0,4,1,5,3],[1,3,5,0,2,4],[4,2,0,5,3,1],[3,0,5,2,4,1]];
  const scoreFor=(t,scene,attempt)=>attempt===0?55+t*4+scene*2:attempt===1?95-scene:t===0&&scene===0?0:t===5&&scene===5?100:30+t*7+scene*3;
  const mean=values=>Math.round(values.reduce((sum,n)=>sum+n,0)/values.length*10)/10;
  const settle=async()=>{const deadline=performance.now()+15000;while(busy&&performance.now()<deadline)await new Promise(resolve=>setTimeout(resolve,10));if(busy)throw new Error("Six-team attempt did not settle.")};
  let teamIndex=0,drawRequests=0,judgeRequests=0,generationFailure=false,evaluationFailure=false;
  connection={drawModel:"drawing-test",judgeModel:"vision-test"};
  mock(body=>{
   const scene=state.round,attempt=current().attempts.length,key=`team-${teamIndex}-scene-${scene}-try-${attempt}`;
   if(body.messages[0].content===DRAW_RULES){
    drawRequests++;
    check("six-team drawing request stays blind "+key,body.messages.length===2&&Object.keys(JSON.parse(body.messages[1].content)).join(",")==="drawing_instructions");
    if(teamIndex===4&&scene===3&&attempt===0&&!generationFailure){generationFailure=true;return reply({svg:'<svg xmlns="http://www.w3.org/2000/svg"><script/></svg>',trick:"Invalid simulated response."})}
    const svg=sanitizeSvg(art(scene,attempt!==1).replace("</svg>",`<text x="12" y="390" font-size="10">${key}</text></svg>`));
    expectedAttempts.set(key,{svg,submission:current().submission,similarity:scoreFor(teamIndex,scene,attempt)});
    return reply({svg,trick:"Simulated result "+key});
   }
   judgeRequests++;
   check("six-team judge sees only the image pair "+key,body.messages[0].content===JUDGE_RULES&&body.messages[1].content[0].text==="Compare reference LEFT with candidate RIGHT."&&body.messages[1].content.length===2);
   if(teamIndex===5&&scene===4&&attempt===1&&!evaluationFailure){evaluationFailure=true;return new Response('{"error":{"message":"Simulated temporary judge failure"}}',{status:503})}
   return reply({similarity:scoreFor(teamIndex,scene,attempt)});
  });
  for(teamIndex=0;teamIndex<6;teamIndex++){
   const name=teamIndex>=4?"Six-team same name":"Six-team "+(teamIndex+1),players=roles.map((_,i)=>`Team ${teamIndex+1} player ${i+1}`);
   const archiveBefore=localStorage.getItem(ARCHIVE_KEY);
   $("team").value=name;players.forEach((p,i)=>$("player-"+(i+1)).value=p);$("mode").value="ai";$("setup-form").requestSubmit();await targetVisible();
   const id=state.id;teams.push({id,name,players});
   check("six-team setup is fresh "+teamIndex,state.team===name&&JSON.stringify(state.players)===JSON.stringify(players)&&state.rounds.every(r=>!r.submission&&!r.attempts.length&&!r.pending)&&!teams.slice(0,-1).some(t=>t.id===id)&&total()===0&&total(state,true)===0);
   check("six-team timer starts for next team "+teamIndex,clock.started&&clock.deadline>Date.now()+59000&&$("finish-team").disabled);
   latestScores.clear();
   for(let attempt=0;attempt<3;attempt++){
    const order=attempt===1?[...orders[teamIndex]].reverse():orders[teamIndex];
    for(const scene of order){
     document.querySelector(`[data-scenario="${scene}"]`).click();
     if(state.phase==="feedback")$("next-try").click();
     await targetVisible();
     const key=`team-${teamIndex}-scene-${scene}-try-${attempt}`,prompt=`${name}; ${key}. Draw the full scene.`;
     check("six-team scenario and roles "+key,state.round===scene&&current().attempts.length===attempt&&[...document.querySelectorAll(".role strong")].every((el,i)=>el.textContent===players[(i+scene)%4]));
     $("submission").value=prompt;$("submission").dispatchEvent(new Event("input"));
     if(attempt===0&&scene===order[0]){
      clock.remaining=37;clock.deadline=Date.now()+37000;persist();
      document.querySelector(`[data-scenario="${(scene+1)%6}"]`).click();await targetVisible();
      document.querySelector(`[data-scenario="${scene}"]`).click();await targetVisible();
      check("six-team draft/countdown survives detour "+teamIndex,current().submission===prompt&&clock.remaining<=37&&clock.remaining>=36&&clock.deadline<=Date.now()+37000);
     }
     if(teamIndex===1&&scene===order[0]&&attempt===0){clock.remaining=1;clock.deadline=Date.now()-1;tick()}
     else{$("submit").click();if(attempt===0)$("submit")?.click()}
     await settle();
     if(state.phase==="write"){
      const hadPending=!!current().pending,drawsBeforeRetry=drawRequests;
      check("six-team failed response uses no try "+key,current().attempts.length===attempt&&!$("error").classList.contains("hidden"));
      $("submit").click();await settle();
      check("six-team retry reuses pending drawing when available "+key,drawRequests===drawsBeforeRetry+(hadPending?0:1));
     }
     const expectedAttempt=expectedAttempts.get(key),actual=current().attempts.at(-1);
     check("six-team attempt belongs to this team and scene "+key,state.phase==="feedback"&&current().attempts.length===attempt+1&&actual.submission===prompt&&actual.svg===expectedAttempt.svg&&actual.similarity===expectedAttempt.similarity);
     latestScores.set(scene,expectedAttempt.similarity);
     const live=[...latestScores.values()],expectedMean=mean(live),expectedAll=Math.round(live.reduce((sum,n)=>sum+n,0)/6*10)/10;
     check("six-team latest scores and both averages "+key,total()===expectedMean&&total(state,true)===expectedAll&&document.querySelector(`[data-scenario="${scene}"] .level-score`).textContent===actual.similarity+"%");
     check("six-team averages merge at six tried, not before "+key,latestScores.size===6?!$("all-average"):$("all-average")?.textContent===expectedAll+"%");
     check("six-team previous archives stay untouched "+key,localStorage.getItem(ARCHIVE_KEY)===archiveBefore);
     if(attempt<2){
      $("next-scenario").click();document.querySelector(`[data-scenario="${scene}"]`).click();
      check("six-team Next preserves remaining tries "+key,!finished(current())&&current().attempts.length===attempt+1&&!!$("next-try"));
     }else{
      const callsBefore=drawRequests+judgeRequests;await submitAttempt();
      check("six-team fourth attempt is unavailable "+key,finished(current())&&!$("next-try")&&!$("submit")&&drawRequests+judgeRequests===callsBefore);
      $("next-round").click();
     }
    }
    if(attempt===0){
     const beforeReload=JSON.stringify(state);persist();state=null;restore();render();
     check("six-team reload keeps UUID, prompts and latest results "+teamIndex,state.id===id&&JSON.stringify(state)===beforeReload&&state.rounds.every(r=>r.attempts.length===1));
     connection={drawModel:"drawing-test",judgeModel:"vision-test"};
    }
   }
   const expectedMean=mean(Array.from({length:6},(_,scene)=>scoreFor(teamIndex,scene,2)));
   check("six-team completes all eighteen attempts "+teamIndex,state.phase==="results"&&state.rounds.every(r=>r.attempts.length===3&&finished(r))&&total()===expectedMean&&!$("all-average"));
   $(teamIndex%2?"export":"export-results").click();const exported=JSON.parse($("export-json").value);
   check("six-team export has this team's complete final results "+teamIndex,exported.team===name&&JSON.stringify(exported.players)===JSON.stringify(players)&&exported.total===expectedMean&&exported.allPicturesAverage===expectedMean&&exported.triedPictures===6&&exported.completedPictures===6&&exported.rounds.every((r,scene)=>r.referenceSvg===art(scene)&&r.finalScore===scoreFor(teamIndex,scene,2)&&r.attempts.every((a,n)=>a.submission===expectedAttempts.get(`team-${teamIndex}-scene-${scene}-try-${n}`).submission&&a.svg===expectedAttempts.get(`team-${teamIndex}-scene-${scene}-try-${n}`).svg&&a.counts===(n===2))));
   $("back-game").click();$(teamIndex%2?"new-game":"new-team-results").click();
   if(teamIndex===5){
    const setItem=Storage.prototype.setItem;
    try{
     Storage.prototype.setItem=function(key,value){if(key===ARCHIVE_KEY)throw new DOMException("Six-team quota simulation","QuotaExceededError");return setItem.call(this,key,value)};
     $("confirm-team-action").click();
     check("six-team save failure protects five archives and current team",state?.id===id&&readArchives().length===5&&localStorage.getItem(ARCHIVE_KEY)===archiveBefore&&JSON.parse(localStorage.getItem(KEY)).id===id&&!$("error").classList.contains("hidden"));
    }finally{Storage.prototype.setItem=setItem}
   }
   $("confirm-team-action").click();
   check("six-team save appends exactly one team "+teamIndex,state===null&&localStorage.getItem(KEY)===null&&readArchives().length===teamIndex+1&&!!$("setup-form")&&!!$("intro-demo"));
  }
  check("six-team retries only add the two expected requests",drawRequests===109&&judgeRequests===109&&generationFailure&&evaluationFailure);
  screen="game";state=null;restore();render();$("gallery-button").click();
  const archivesBeforeBrowsing=localStorage.getItem(ARCHIVE_KEY),callsBeforeBrowsing=drawRequests+judgeRequests;
  check("six-team gallery survives reload and keeps duplicate names separate",$("gallery-team").options.length===6&&new Set([...$("gallery-team").options].map(option=>option.value)).size===6);
  for(const [t,team] of teams.entries()){
   $("gallery-team").value=team.id;$("gallery-team").dispatchEvent(new Event("change"));
   for(let scene=0;scene<6;scene++){
    document.querySelector(`[data-gallery-scenario="${scene}"]`).click();
    const attempts=[...document.querySelectorAll(".gallery-attempt")];
    check("six-team gallery returns every original picture and prompt "+t+"."+scene,attempts.length===3&&attempts.every((el,n)=>{const expected=expectedAttempts.get(`team-${t}-scene-${scene}-try-${n}`);return el.querySelector(".submitted-prompt").textContent===expected.submission&&decodeURIComponent(el.querySelector("img").src.split(",")[1])===expected.svg&&el.querySelector(".pill").textContent.includes(expected.similarity+"%")})&&decodeURIComponent(document.querySelector(".columns > section .picture img").src.split(",")[1])===art(scene));
   }
  }
  check("six-team browsing is read-only and makes no AI calls",localStorage.getItem(ARCHIVE_KEY)===archivesBeforeBrowsing&&drawRequests+judgeRequests===callsBeforeBrowsing);
  sixTeams={teams:6,pictures:36,successfulAttempts:108,drawRequests,judgeRequests,archivedAttempts:readArchives().reduce((sum,entry)=>sum+entry.game.rounds.reduce((n,r)=>n+r.attempts.length,0),0),archiveBytes:new Blob([archivesBeforeBrowsing]).size};
  const galleryBeforeCorruption=localStorage.getItem(ARCHIVE_KEY);
  localStorage.setItem(ARCHIVE_KEY,'{"broken":true}');reject("reject corrupt archive",readArchives);
  const badArchive=JSON.parse(galleryBeforeCorruption);badArchive[0].game.rounds[0].attempts[0].svg='<svg xmlns="http://www.w3.org/2000/svg"><script/></svg>';localStorage.setItem(ARCHIVE_KEY,JSON.stringify(badArchive));
  reject("archived SVGs are safety-validated before display",readArchives);
  return {passed:results.length,checks:results,sixTeams};
 }finally{
  window.fetch=saved.fetch;window.confirm=saved.confirm;galleryTeam=saved.galleryTeam;galleryRound=saved.galleryRound;busy=false;state=saved.state?JSON.parse(saved.state):null;clock=saved.clock;screen=saved.screen;connection=saved.connection;bridgeStatus=saved.bridgeStatus;
  if(saved.archives===null)localStorage.removeItem(ARCHIVE_KEY);else localStorage.setItem(ARCHIVE_KEY,saved.archives);
  if(saved.game===null)localStorage.removeItem(KEY);else localStorage.setItem(KEY,saved.game);
  if(saved.config===null)localStorage.removeItem(CONFIG_KEY);else localStorage.setItem(CONFIG_KEY,saved.config);
  if(saved.legacyConfig===null)localStorage.removeItem(LEGACY_CONFIG_KEY);else localStorage.setItem(LEGACY_CONFIG_KEY,saved.legacyConfig);
  $("notice").textContent=saved.notice;$("notice").classList.toggle("hidden",saved.noticeHidden);$("error").textContent=saved.error;$("error").classList.toggle("hidden",saved.errorHidden);render();
 }
};
