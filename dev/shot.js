const { spawn } = require("child_process");
const fs = require("fs"), path = require("path");
const root = path.resolve(__dirname, "..");
const standalone = path.join(__dirname, "_shot.html");
fs.writeFileSync(standalone, "<!doctype html><html><head><meta charset='utf-8'></head><body>"+fs.readFileSync(path.join(root,"index.html"),"utf8")+"</body></html>");
const url = "file:///"+standalone.replace(/\\/g,"/");
const outPng = path.join(__dirname, "shot.png");
const proc = spawn("C:\\Program Files\\Google\\Chrome\\Application\\chrome.exe",
  ["--headless=new","--disable-gpu","--window-size=1400,860","--remote-debugging-port=9226","--no-first-run",url], {stdio:"ignore"});
(async()=>{
  let t=null; for(let i=0;i<60;i++){ try{ const r=await fetch("http://127.0.0.1:9226/json"); const l=await r.json();
    t=l.find(x=>x.type==="page"&&x.webSocketDebuggerUrl); if(t)break;}catch(e){} await new Promise(r=>setTimeout(r,200)); }
  const ws=new WebSocket(t.webSocketDebuggerUrl); let id=0; const pend={}; const errs=[];
  const send=(m,p)=>new Promise(res=>{const i=++id;pend[i]=res;ws.send(JSON.stringify({id:i,method:m,params:p||{}}));});
  await new Promise(r=>ws.addEventListener("open",r));
  ws.addEventListener("message",ev=>{const m=JSON.parse(ev.data);
    if(m.method==="Runtime.exceptionThrown")errs.push(m.params.exceptionDetails.exception&&m.params.exceptionDetails.exception.description||m.params.exceptionDetails.text);
    if(m.id&&pend[m.id]){pend[m.id](m.result);delete pend[m.id];}});
  await send("Page.enable"); await send("Runtime.enable");
  await new Promise(r=>setTimeout(r,900));
  const probe=await send("Runtime.evaluate",{expression:`(function(){try{
    var objs=document.querySelectorAll('.obj[data-panel]'); objs[0].click(); var opened=document.getElementById('panel').classList.contains('show');
    document.querySelector('#panel .x').click();
    document.getElementById('cat').click();
    return JSON.stringify({title:document.title,clickable:objs.length,panelOpens:opened,catToast:document.querySelectorAll('.toast').length});
  }catch(e){return 'ERR:'+e.message;}})()`,returnByValue:true});
  console.log("PROBE:",probe.result.value);
  console.log("EXCEPTIONS:",errs.length?errs:"none");
  const shot=await send("Page.captureScreenshot",{format:"png"});
  fs.writeFileSync(outPng, Buffer.from(shot.data,"base64"));
  console.log("saved DAY",fs.statSync(outPng).size,"bytes");
  await send("Runtime.evaluate",{expression:`document.getElementById('lswitch').click();`});
  await new Promise(r=>setTimeout(r,700));
  const night=await send("Page.captureScreenshot",{format:"png"});
  fs.writeFileSync(path.join(__dirname,"shot_night.png"), Buffer.from(night.data,"base64"));
  console.log("saved NIGHT");
  ws.close(); proc.kill();
})();
