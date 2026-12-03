'use strict';
const http = require('node:http');
const crypto = require('node:crypto');
const user = process.env.CRISIS_USER || 'melissa';
const password = process.env.CRISIS_PASSWORD || '';
const port = Number(process.env.PORT || 10000);
const count = Number(process.env.CRISIS_PARTS || 0);
let page = Array.from({length:count}, (_,i) => process.env['CRISIS_HTML_'+i] || '').join('');
if (!password || count<1 || page.length<10000) {
  console.error('Missing private application configuration');
  process.exit(1);
}
if (process.env.CRISIS_FINAL_MISSION) {
  const mission = JSON.parse(process.env.CRISIS_FINAL_MISSION);
  const title = 'MISIÓN 06 · DEFEND YOUR INVESTMENT';
  const body = mission[1].replace(/^DEFEND YOUR INVESTMENT\n\n/, '');
  const encode = x => JSON.stringify(x).replace(/</g, '\\u003c');
  page = page.replace(/state\.scene===21\b/g, 'state.scene===22');
  page = page.replace('const orgs=', () => 'scenes.splice(scenes.length-1,0,' + encode([title,body,180]) + ');const orgs=');
  page = page.replace('function page(){', () => 'missionPages[21]=' + encode([['COMUNICADO DE ALTA DIRECCIÓN',body,[],180]]) + ';function page(){');
  console.log('Business value mission inserted:', page.includes(title), page.includes('missionPages[21]='));
}
page=page.replace(/<\/body>/i,()=>"<script>\n(()=>{let rev=-1,busy=false,queue=Promise.resolve();const native=BroadcastChannel.prototype.postMessage;\nBroadcastChannel.prototype.postMessage=function(data){native.call(this,data);if(!isPublic&&data&&typeof data==='object'){const body=JSON.stringify(data);queue=queue.catch(()=>{}).then(()=>fetch('/crisis-sync',{method:'POST',headers:{'Content-Type':'application/json'},body,cache:'no-store'})).catch(()=>{});}};\nasync function poll(){if(!isPublic||busy)return;busy=true;try{const r=await fetch('/crisis-sync?since='+rev,{cache:'no-store'});if(r.ok){const d=await r.json();for(const e of d.events){rev=e.rev;channel.dispatchEvent(new MessageEvent('message',{data:e.data}));}if(d.rev>rev)rev=d.rev;}}catch(e){}finally{busy=false;}}\nif(isPublic){poll();setInterval(poll,450);}else{send();}\n})();\n</script>"+'</body>');
let revision=0, events=[], latestState=null;
http.createServer((req,res) => {
  res.setHeader('Cache-Control','no-store, no-cache, must-revalidate');
  res.setHeader('Pragma','no-cache');
  res.setHeader('X-Content-Type-Options','nosniff');
  res.setHeader('X-Frame-Options','DENY');
  res.setHeader('Referrer-Policy','no-referrer');
  res.setHeader('Content-Security-Policy',"default-src 'self' data: blob:; script-src 'self' 'unsafe-inline'; style-src 'self' 'unsafe-inline'; img-src 'self' data: blob:; connect-src 'self'; object-src 'none'; base-uri 'none'; frame-ancestors 'none'");
  const expected = Buffer.from(user + ':' + password);
  let ok = false;
  try {
    const header = req.headers.authorization || '';
    if (header.startsWith('Basic ')) {
      const actual = Buffer.from(header.slice(6), 'base64');
      ok = actual.length === expected.length && crypto.timingSafeEqual(actual, expected);
    }
  } catch (_) {}
  if (!ok) {
    res.writeHead(401, {'WWW-Authenticate':'Basic realm="Crisis Room", charset="UTF-8"', 'Content-Type':'text/plain; charset=utf-8'});
    return res.end('Acceso restringido.');
  }
  if(req.url.split('?')[0]==='/crisis-sync'){
    res.setHeader('Content-Type','application/json');
    if(req.method==='POST'){
      let body='';req.on('data',c=>{body+=c;if(body.length>65536)req.destroy();});
      req.on('end',()=>{try{const data=JSON.parse(body);if(!data||typeof data!=='object')throw Error();const event={rev:++revision,data};events.push(event);if(Number.isInteger(data.scene))latestState=event;if(events.length>100)events.shift();res.end(JSON.stringify({ok:true}));}catch{res.writeHead(400);res.end('{}');}});return;
    }
    if(req.method==='GET'){const since=Number(new URL(req.url,'http://localhost').searchParams.get('since'));const list=since<0?(latestState?[latestState]:[]):events.filter(e=>e.rev>since);return res.end(JSON.stringify({rev:revision,events:list}));}
    res.writeHead(405);return res.end('{}');
  }
  if (req.method !== 'GET' && req.method !== 'HEAD') {
    res.writeHead(405); return res.end();
  }
  res.writeHead(200,{'Content-Type':'text/html; charset=utf-8'});
  res.end(req.method === 'HEAD' ? undefined : page);
}).listen(port,'0.0.0.0',() => console.log('Crisis Room ready on port '+port));