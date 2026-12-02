'use strict';
const http = require('node:http');
const crypto = require('node:crypto');
const port = Number(process.env.PORT || 10000);
const user = process.env.CRISIS_USER || 'melissa';
const password = process.env.CRISIS_PASSWORD || '';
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
function matches(value, expected) {
  const a=crypto.createHash('sha256').update(value).digest();
  const b=crypto.createHash('sha256').update(expected).digest();
  return crypto.timingSafeEqual(a,b);
}
http.createServer((req,res) => {
  res.setHeader('Cache-Control','no-store, no-cache, must-revalidate');
  res.setHeader('Pragma','no-cache');
  res.setHeader('X-Content-Type-Options','nosniff');
  res.setHeader('X-Frame-Options','DENY');
  res.setHeader('Referrer-Policy','no-referrer');
  res.setHeader('Content-Security-Policy',"default-src 'self' data: blob:; script-src 'self' 'unsafe-inline'; style-src 'self' 'unsafe-inline'; img-src 'self' data: blob:; connect-src 'self'; object-src 'none'; base-uri 'none'; frame-ancestors 'none'");
  let ok = false;
  try {
    const header = req.headers.authorization || '';
    if (header.startsWith('Basic ')) {
      const raw = Buffer.from(header.slice(6),'base64').toString('utf8');
      const cut = raw.indexOf(':');
      ok = cut>=0 && matches(raw.slice(0,cut),user) && matches(raw.slice(cut+1),password);
    }
  } catch (_) {}
  if (!ok) {
    res.writeHead(401,{'WWW-Authenticate':'Basic realm="Melissa Crisis Room", charset="UTF-8"','Content-Type':'text/plain; charset=utf-8'});
    return res.end('Acceso exclusivo para la docente.');
  }
  if (req.method !== 'GET' && req.method !== 'HEAD') {
    res.writeHead(405); return res.end();
  }
  res.writeHead(200,{'Content-Type':'text/html; charset=utf-8'});
  res.end(req.method === 'HEAD' ? undefined : page);
}).listen(port,'0.0.0.0',() => console.log('Private Crisis Room ready on port '+port));