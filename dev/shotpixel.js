const { spawn } = require("child_process");
const fs = require("fs"), path = require("path");
const root = path.resolve(__dirname, "..");
const standalone = path.join(__dirname, "_px.html");
fs.writeFileSync(standalone, "<!doctype html><html><head><meta charset='utf-8'></head><body>"+fs.readFileSync(path.join(root,"index.html"),"utf8")+"</body></html>");
const url = "file:///"+standalone.replace(/\\/g,"/");
const proc = spawn("C:\\Program Files\\Google\\Chrome\\Application\\chrome.exe",
  ["--headless=new","--disable-gpu","--window-size=1400,800","--remote-debugging-port=9227","--no-first-run",url], {stdio:"ignore"});
(async()=>{
  let t=null; for(let i=0;i<60;i++){ try{ const r=await fetch("http://127.0.0.1:9227/json"); const l=await r.json();
    t=l.find(x=>x.type==="page"&&x.webSocketDebuggerUrl); if(t)break;}catch(e){} await new Promise(r=>setTimeout(r,200)); }
  const ws=new WebSocket(t.webSocketDebuggerUrl); let id=0; const pend={}; const errs=[];
  const send=(m,p)=>new Promise(res=>{const i=++id;pend[i]=res;ws.send(JSON.stringify({id:i,method:m,params:p||{}}));});
  await new Promise(r=>ws.addEventListener("open",r));
  ws.addEventListener("message",ev=>{const m=JSON.parse(ev.data);
    if(m.method==="Runtime.exceptionThrown")errs.push(m.params.exceptionDetails.exception&&m.params.exceptionDetails.exception.description||m.params.exceptionDetails.text);
    if(m.id&&pend[m.id]){pend[m.id](m.result);delete pend[m.id];}});
  await send("Page.enable");await send("Runtime.enable");await new Promise(r=>setTimeout(r,800));
  var probe=await send("Runtime.evaluate",{expression:`(function(){try{
    var s=document.getElementById('scene'), b=s.getBoundingClientRect();
    function ev(el,t,lx,ly){ el.dispatchEvent(new MouseEvent(t,{clientX:b.left+lx/240*b.width,clientY:b.top+ly/135*b.height,bubbles:true})); }
    ev(s,'click',35,20); var opened=document.getElementById('panel').classList.contains('show'); document.querySelector('#panel .x').click();
    return JSON.stringify({t:document.title,panelOpens:opened,editBtnGone:!document.getElementById('editBtn'),paletteGone:!document.getElementById('palettes')});
  }catch(e){return 'ERR:'+e.message;}})()`,returnByValue:true});
  console.log("PROBE:",probe.result.value); console.log("EXCEPTIONS:",errs.length?errs:"none");
  var s=await send("Page.captureScreenshot",{format:"png"}); fs.writeFileSync(path.join(__dirname,"pixel_day.png"),Buffer.from(s.data,"base64"));
  await send("Runtime.evaluate",{expression:`document.getElementById('lswitch').click();`}); await new Promise(r=>setTimeout(r,400));
  var n=await send("Page.captureScreenshot",{format:"png"}); fs.writeFileSync(path.join(__dirname,"pixel_night.png"),Buffer.from(n.data,"base64"));
  await send("Runtime.evaluate",{expression:`document.querySelector('#palettes button[data-pal="mintblush"]').click();`}); await new Promise(r=>setTimeout(r,400));
  var pv=await send("Page.captureScreenshot",{format:"png"}); fs.writeFileSync(path.join(__dirname,"pixel_mintblush_day.png"),Buffer.from(pv.data,"base64"));
  await send("Runtime.evaluate",{expression:`document.getElementById('lswitch').click();`}); await new Promise(r=>setTimeout(r,400));
  var pv2=await send("Page.captureScreenshot",{format:"png"}); fs.writeFileSync(path.join(__dirname,"pixel_mintblush_night.png"),Buffer.from(pv2.data,"base64"));
  async function clickAndShot(lx,ly,name){
    await send("Runtime.evaluate",{expression:`(function(){ var s=document.getElementById('scene'), b=s.getBoundingClientRect();
      var xb=document.querySelector('#panel .x'); if(document.getElementById('panel').classList.contains('show')&&xb) xb.click();
      s.dispatchEvent(new MouseEvent('click',{clientX:b.left+${lx}/240*b.width,clientY:b.top+${ly}/135*b.height,bubbles:true}));
      var im=document.querySelectorAll('#panel img'); return im.length+' imgs'; })()`,returnByValue:true}).then(r=>console.log(name+":",r.result.value));
    await new Promise(r=>setTimeout(r,500));
    var sh=await send("Page.captureScreenshot",{format:"png"}); fs.writeFileSync(path.join(__dirname,name+".png"),Buffer.from(sh.data,"base64"));
  }
  await clickAndShot(25,20,"pixel_about");           // pinboard -> about (didn't move)
  await send("Runtime.evaluate",{expression:`var xb=document.querySelector('#panel .x'); if(xb&&document.getElementById('panel').classList.contains('show'))xb.click(); document.getElementById('helpBtn').click();`});
  await new Promise(r=>setTimeout(r,300));
  var gd=await send("Page.captureScreenshot",{format:"png"}); fs.writeFileSync(path.join(__dirname,"pixel_guide.png"),Buffer.from(gd.data,"base64"));
  // close panel + wait for the "say hi" pointer (fires ~4.2s after load)
  await send("Runtime.evaluate",{expression:`var xb=document.querySelector('#panel .x'); if(xb&&document.getElementById('panel').classList.contains('show'))xb.click();`});
  await new Promise(r=>setTimeout(r,4600));
  await send("Runtime.evaluate",{expression:`document.getElementById('sayhi').classList.contains('on')`,returnByValue:true}).then(r=>console.log("SAYHI on:",r.result.value));
  var sh=await send("Page.captureScreenshot",{format:"png"}); fs.writeFileSync(path.join(__dirname,"pixel_sayhi.png"),Buffer.from(sh.data,"base64"));
  console.log("saved panels"); ws.close(); proc.kill();
})();
