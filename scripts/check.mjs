#!/usr/bin/env node
// node check.mjs <notes.html> <folder for pictures> [--open] [--light] [--only p2] [--wide 1280] [--tall 1400]
// Opens the finished page in a hidden Chrome or Edge, tries every page at computer and phone size,
// reports anything broken, and saves pictures so you can look at what you made.
// --open also opens every answer and photographs the whole page instead of just the top.
import { spawn } from 'node:child_process';
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import { pathToFileURL } from 'node:url';

const args = process.argv.slice(2), flag = n => args.includes(n), val = (n, d) => args.includes(n) ? args[args.indexOf(n) + 1] : d;
const [html, out] = args;
if (!html || !out) { console.log('Use: node check.mjs <notes.html> <folder for pictures> [--open] [--light] [--only p2]'); process.exit(1); }
if (typeof WebSocket === 'undefined') { console.log('This check needs Node 22 or newer.'); process.exit(1); }
const pf = [process.env.PROGRAMFILES, process.env['PROGRAMFILES(X86)'], process.env.LOCALAPPDATA].filter(Boolean);
const browser = [...pf.flatMap(p => [p + '/Google/Chrome/Application/chrome.exe', p + '/Microsoft/Edge/Application/msedge.exe']),
  '/Applications/Google Chrome.app/Contents/MacOS/Google Chrome', '/Applications/Microsoft Edge.app/Contents/MacOS/Microsoft Edge', '/Applications/Chromium.app/Contents/MacOS/Chromium',
  '/usr/bin/google-chrome', '/usr/bin/chromium', '/usr/bin/chromium-browser', '/usr/bin/microsoft-edge', '/snap/bin/chromium'].find(p => fs.existsSync(p));
if (!browser) { console.log('No Chrome, Edge or Chromium found, so this can\'t be checked here.'); process.exit(1); }
fs.mkdirSync(out, { recursive: true });

const prof = fs.mkdtempSync(path.join(os.tmpdir(), 'notes-check-')), port = 9300 + Math.floor(Math.random() * 600);
const p = spawn(browser, ['--headless=new', '--no-first-run', '--disable-gpu', '--hide-scrollbars', `--remote-debugging-port=${port}`, `--user-data-dir=${prof}`, 'about:blank'], { stdio: 'ignore' });
const sleep = ms => new Promise(r => setTimeout(r, ms));
let ws, id = 0; const wait = new Map(), errs = [], bad = [];
try {
  for (let i = 0; i < 60 && !ws; i++) { try { const t = (await (await fetch(`http://127.0.0.1:${port}/json`)).json()).find(x => x.type === 'page'); if (t) ws = new WebSocket(t.webSocketDebuggerUrl); } catch (e) {} if (!ws) await sleep(250); }
  if (!ws) throw new Error('the browser did not start');
  await new Promise(r => { ws.onopen = r; });
  ws.onmessage = e => { const m = JSON.parse(e.data); if (m.id) { wait.get(m.id)?.(m); wait.delete(m.id); } else if (m.method === 'Runtime.exceptionThrown') errs.push(m.params.exceptionDetails.exception?.description?.split('\n')[0] || m.params.exceptionDetails.text); };
  const cmd = (method, params = {}) => new Promise(r => { const k = ++id, t = setTimeout(() => { wait.delete(k); r({}); }, 40000); wait.set(k, m => { clearTimeout(t); r(m.result || {}); }); ws.send(JSON.stringify({ id: k, method, params })); });
  const ev = async x => (await cmd('Runtime.evaluate', { expression: x, awaitPromise: true, returnByValue: true })).result?.value;
  await cmd('Page.enable'); await cmd('Runtime.enable');
  const size = (w, h) => cmd('Emulation.setDeviceMetricsOverride', { width: w, height: h, deviceScaleFactor: 1, mobile: w < 700 });
  const snap = async f => { const r = await cmd('Page.captureScreenshot', { format: 'jpeg', quality: 82 }); if (r.data) fs.writeFileSync(path.join(out, f), Buffer.from(r.data, 'base64')); else bad.push('no picture for ' + f); };
  const tall = +val('--tall', 1400), W = +val('--wide', 1280);
  await size(W, tall); await cmd('Page.navigate', { url: pathToFileURL(path.resolve(html)).href }); await sleep(1800);
  if (flag('--light')) await ev("document.documentElement.dataset.theme='light'");
  let ids = JSON.parse(await ev("JSON.stringify([...document.querySelectorAll('.page')].map(p=>p.id))") || '[]');
  if (!ids.length) throw new Error('that page does not look like finished notes');
  if (args.includes('--only')) ids = ids.filter(x => x === val('--only'));
  for (const w of [W, 390]) {
    for (const pg of ids) {
      await size(w, tall); await ev(`location.hash='#${pg}'`); await sleep(350);
      if (flag('--open')) await ev("document.querySelectorAll('.page:not([hidden]) details').forEach(d=>{d.open=true})");
      await ev('scrollTo(0,0)'); await sleep(450);
      const wide = await ev("(()=>{const w=document.documentElement.scrollWidth-innerWidth;if(w<2)return '';const e=[...document.querySelectorAll('.page:not([hidden]) *')].find(x=>x.getBoundingClientRect().right>innerWidth+2&&!x.closest('.tw,pre,svg,.M,.katex'));return w+'px too wide'+(e?': '+e.tagName+' '+e.className+' '+e.textContent.slice(0,40):'')})()");
      if (wide) bad.push(`${pg} at ${w}px: ${wide}`);
      const nan = await ev("[...document.querySelectorAll('.page:not([hidden]) .widget')].filter(x=>/NaN|undefined|Infinity/.test(x.innerText)).map(x=>x.dataset.w).join(', ')");
      if (nan) bad.push(`${pg}: widget shows nonsense: ${nan}`);
      const H = flag('--open') ? Math.min(60000, await ev('document.documentElement.scrollHeight')) : 1, tag = w < 700 ? 'phone' : 'wide';
      if (flag('--open') && w < 700) { await snap(`${pg}-phone.jpg`); continue; }
      for (let y = 0, n = 0; y < H; y += tall - 70, n++) { await ev(`scrollTo(0,${y})`); await sleep(260); await snap(flag('--open') ? `${pg}-${String(n).padStart(2, '0')}.jpg` : `${pg}-${tag}.jpg`); }
    }
  }
  await size(W, 900); await ev("location.hash='#home'"); await sleep(300);
  const tried = JSON.parse(await ev(`(async()=>{const S=ms=>new Promise(r=>setTimeout(r,ms)),o={};
    const chips=[...document.querySelectorAll('a.fx')];let ok=0;for(const c of chips.slice(0,80)){c.click();await S(15);const d=document.querySelector('#fpop');if(d.open){ok++;d.close()}}o.popups=ok+' of '+Math.min(80,chips.length);
    document.querySelector('[data-find]').click();await S(150);o.finder=document.querySelector('#finder').open&&document.querySelectorAll('#flist a').length>0;document.querySelector('#finder').close();
    const t=document.querySelector('.tick input');if(t){t.click();o.ticks=t.checked;t.click()}
    const a=document.documentElement.dataset.theme;document.querySelector('#theme').click();o.theme=a!==document.documentElement.dataset.theme;
    return JSON.stringify(o)})()`) || '{}');
  if (tried.popups && tried.popups.split(' of ')[0] !== tried.popups.split(' of ')[1]) bad.push('some pop-ups did not open: ' + tried.popups);
  for (const k of ['finder', 'ticks', 'theme']) if (tried[k] === false) bad.push(k + ' did not work');
  console.log(`Opened ${ids.length} pages at ${W}px and 390px. Pop-ups opened: ${tried.popups}. Pictures are in ${path.resolve(out)}`);
  [...new Set(errs)].forEach(e => bad.push('script error: ' + e));
  console.log(bad.length ? 'PROBLEMS\n- ' + bad.join('\n- ') : 'No problems found. Now look at the pictures yourself.');
  process.exitCode = bad.length ? 2 : 0;
  await cmd('Browser.close');
} catch (e) { console.log('Check failed: ' + e.message); process.exitCode = 1; }
try { ws?.close(); } catch (e) {}
await sleep(500); p.kill(); await sleep(400);
try { fs.rmSync(prof, { recursive: true, force: true, maxRetries: 3 }); } catch (e) {}
process.exit();
