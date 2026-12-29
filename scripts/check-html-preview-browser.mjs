/* global window, document, location, MessageEvent */
import process from 'node:process';
import assert from 'node:assert/strict';
import { createRequire } from 'node:module';
import { URL } from 'node:url';
import { chromium, webkit } from 'playwright';
import solid from 'vite-plugin-solid';

const requireCore = createRequire(new URL('../packages/core/package.json', import.meta.url));
const { createServer } = await import(requireCore.resolve('vite'));
const { default: tailwind } = await import(requireCore.resolve('@tailwindcss/vite'));
const html = `<h1>Daily brief</h1><a href="#economy">Economy</a>
<a href="https://example.com/news">News source</a><a href="./details.html">Related file</a>
<a href="javascript:alert(1)">Unsupported link</a><a href="#missing">Missing section</a>
<a href="./slow.html">Slow file</a>
<input aria-label="Note" value="Original"><button onclick="this.textContent='Changed'">Change</button>
<form action="/forbidden"><button>Submit</button></form><img src="/forbidden"><script src="/forbidden"></script>
<section id="economy" tabindex="-1" style="margin-top:1200px">Economy section</section>
<canvas width="1" height="1"></canvas><script>
// (module (func (export "value") (result i32) i32.const 42))
const bytes=Uint8Array.of(0,97,115,109,1,0,0,0,1,5,1,96,0,1,127,3,2,1,0,7,9,1,5,118,97,108,117,101,0,0,10,6,1,4,0,65,42,11);
WebAssembly.instantiate(bytes).then(({instance})=>{
  const context=document.querySelector('canvas').getContext('2d');
  context.fillStyle='rgb('+instance.exports.value()+',0,0)'; context.fillRect(0,0,1,1);
  document.body.dataset.wasm='painted';
});
try{new Function('return 1')()}catch{document.body.dataset.evalBlocked='true'}
const token=document.scripts[0].textContent.match(/token:"([^"]+)"/)[1];
const fake=new MessageChannel();
parent.postMessage({type:'floe-html-ready',token},'*',[fake.port2]);
fake.port1.postMessage({type:'open-link',href:'https://forged.invalid'});
parent.postMessage({type:'open-link',href:'https://forged.invalid'},'*');
setTimeout(()=>{document.querySelector('a[href="https://example.com/news"]').click();document.body.dataset.synthetic='done'},0);
fetch('/forbidden').catch(()=>{});
try{parent.previewEscape=true}catch{document.body.dataset.parentBlocked='true'}
try{localStorage.setItem('escape','true')}catch{document.body.dataset.storageBlocked='true'}
const fakeTarget=document.createElement('a');fakeTarget.href='https://forged.invalid';
Object.defineProperty(Event.prototype,'target',{get:()=>fakeTarget});
</script>`;
const fixture = `import { createSignal } from 'solid-js';
import { render } from 'solid-js/web';
import { MarkdownMedia } from '/packages/core/src/components/chat/blocks/MarkdownMedia';
import '/packages/core/src/styles/globals.css';
const labels={image:'Image',video:'Video',audio:'Audio',html:'Interactive preview',loading:'Loading',unavailable:'Unavailable',retry:'Retry',expand:'Expand preview',collapse:'Collapse preview',open:'Open source',close:'Close preview',previewHTMLWindow:'Open preview window',anchorUnavailable:'Section unavailable'};
const [source,setSource]=createSignal({kind:'html',html:${JSON.stringify(html)},title:'Daily brief'});
const opened=[];
const dispose=render(()=><main style="max-width:680px;margin:auto"><MarkdownMedia source={source()} labels={labels} onOpenLink={async (_source,href,signal)=>{opened.push(href);if(href==='./slow.html'){window.htmlTest.pending=signal;await new Promise(resolve=>signal.addEventListener('abort',resolve));throw new Error('Obsolete failure')}if(href.startsWith('javascript:'))throw new Error('Unsupported link protocol.')}}/></main>,document.getElementById('root'));
import { SandboxedHtmlFrame } from '/packages/core/src/html-preview';
window.observePreview=()=>{
  const changes=[];
  const [content,replace]=createSignal('<button onclick="fetch(&quot;/forbidden&quot;).catch(()=>{});Promise.reject(123);throw Error(123)">Run</button><script>window.addEventListener("unhandledrejection",event=>{if(event.isTrusted)document.body.dataset.rejected="true"});window.dispatchEvent(new Event("error"));parent.postMessage({type:"issue",issue:"script"},"*")</script>');
  const dispose=render(()=><main style="max-width:640px;margin:auto">
    <button id="above">Above</button><div style="height:280px"><SandboxedHtmlFrame html={content()} title="Example"
      labels={{...labels,linkUnavailable:'Unavailable',htmlPolicyBlocked:'Die Vorschau hat einen Vorgang blockiert.'}}
      onIssuesChange={issues=>changes.push(issues)} /></div><button id="below">Below</button>
    </main>,document.getElementById('root'));
  window.observation={changes,dispose,replace:()=>replace('<h1>Healthy</h1>')};
};
window.htmlTest={opened,replace:()=>setSource({kind:'html',html:'<h1>Replacement</h1>',title:'Replacement'}),dispose};`;
let forbiddenRequests = 0;
const server = await createServer({
  configFile: false, optimizeDeps: { noDiscovery: true },
  resolve: { alias: [
    { find: /^solid-js$/, replacement: requireCore.resolve('solid-js/dist/solid.js') },
    { find: 'solid-js/web', replacement: requireCore.resolve('solid-js/web/dist/web.js') },
    { find: 'solid-js/store', replacement: requireCore.resolve('solid-js/store/dist/store.js') },
    { find: 'solid-js/html', replacement: requireCore.resolve('solid-js/html/dist/html.js') },
    { find: 'solid-js/h', replacement: requireCore.resolve('solid-js/h/dist/h.js') },
  ] },
  plugins: [solid({ hot: false }), tailwind(), {
    name: 'html-preview-regression',
    resolveId: id => id === '/html-fixture.tsx' ? id : undefined,
    load: id => id === '/html-fixture.tsx' ? fixture : undefined,
    configureServer(instance) {
      instance.middlewares.use((request, response, next) => {
        if (request.url === '/') {
          response.setHeader('Content-Type', 'text/html');
          response.end('<!doctype html><html><body><div id="root"></div><script type="module" src="/html-fixture.tsx"></script></body></html>');
        } else if (request.url === '/forbidden') { forbiddenRequests++; response.end('forbidden'); }
        else next();
      });
    },
  }], server: { host: '127.0.0.1', port: 0, hmr: false },
});

try {
  await server.listen();
  for (const [name, engine] of [['chromium', chromium], ['webkit', webkit]]) {
    const browser = await engine.launch({ headless: true });
    try {
      const page = await browser.newPage({ viewport: { width: 1100, height: 850 } });
      page.setDefaultTimeout(5000);
      await page.goto(server.resolvedUrls.local[0]);
      const frame = page.frameLocator('#root iframe.chat-media-html');
      await frame.getByRole('heading', { name: 'Daily brief' }).waitFor();
      await frame.locator('body[data-synthetic="done"][data-parent-blocked="true"][data-storage-blocked="true"][data-eval-blocked="true"]').waitFor();
      const verifyCanvas = async preview => {
        await preview.locator('body[data-wasm="painted"]').waitFor();
        assert.equal(await preview.locator('canvas').evaluate(c => c.getContext('2d').getImageData(0,0,1,1).data[0]), 42);
      };
      await verifyCanvas(frame);
      const token = await frame.locator('script').first().evaluate(element => element.textContent.match(/token:"([^"]+)"/)[1]);
      await page.evaluate(async token => {
        window.dispatchEvent(new MessageEvent('message', { source: document.querySelector('iframe').contentWindow, data: { type: 'floe-html-ready', token } }));
        const sibling = document.createElement('iframe');
        sibling.hidden = true;
        sibling.sandbox = 'allow-scripts';
        sibling.srcdoc = `<script>const c=new MessageChannel();parent.postMessage({type:'floe-html-ready',token:${JSON.stringify(token)}},'*',[c.port2]);c.port1.postMessage({type:'open-link',href:'https://other-frame.invalid'});</script>`;
        await new Promise(resolve => { sibling.onload = resolve; document.body.append(sibling); });
        sibling.remove();
      }, token);
      assert.deepEqual(await page.evaluate(() => window.htmlTest.opened), [], 'Page scripts cannot forge link activation');
      await frame.getByRole('link', { name: 'Economy', exact: true }).click();
      await frame.locator('#economy').waitFor({ state: 'visible' });
      assert.ok(await frame.locator('html').evaluate(() => window.scrollY) > 1000);
      assert.equal(await frame.locator('html').evaluate(() => location.href), 'about:srcdoc');
      assert.equal(await page.evaluate(() => window.previewEscape), undefined);
      assert.equal(forbiddenRequests, 0);
      await frame.getByRole('button', { name: 'Submit', exact: true }).click();
      assert.equal(await frame.locator('html').evaluate(() => location.href), 'about:srcdoc');
      await frame.getByRole('link', { name: 'News source' }).focus();
      await page.keyboard.press('Enter');
      await page.waitForFunction(() => window.htmlTest.opened.length === 1);
      await frame.getByRole('link', { name: 'Related file' }).click();
      await page.waitForFunction(() => window.htmlTest.opened.length === 2);
      assert.deepEqual(await page.evaluate(() => window.htmlTest.opened), ['https://example.com/news', './details.html']);
      await frame.getByRole('link', { name: 'Unsupported link' }).click();
      await page.getByRole('alert').filter({ hasText: 'Unsupported link protocol.' }).waitFor();
      assert.equal(await frame.locator('html').evaluate(() => location.href), 'about:srcdoc');
      await frame.getByRole('link', { name: 'Missing section' }).click();
      await page.getByRole('alert').filter({ hasText: 'Section unavailable' }).waitFor();
      await frame.getByRole('link', { name: 'Economy', exact: true }).click();
      await page.getByRole('alert').waitFor({ state: 'detached' });
      await frame.getByRole('textbox', { name: 'Note' }).fill('Keep inline state');
      await frame.getByRole('button', { name: 'Change', exact: true }).click();
      const inline = await page.locator('iframe').elementHandle();
      const scroll = await page.evaluate(() => window.scrollY);
      const previewButton = page.getByRole('button', { name: 'Open preview window', exact: true });
      await previewButton.focus();
      await page.keyboard.press('Enter');
      const floating = page.locator('.chat-media-preview-window');
      await floating.waitFor();
      const copy = floating.frameLocator('iframe');
      await verifyCanvas(copy);
      assert.equal(await copy.getByRole('textbox', { name: 'Note' }).inputValue(), 'Original');
      assert.equal(await inline.evaluate(element => element === document.querySelector('iframe.chat-media-html')), true);
      assert.equal(await frame.getByRole('textbox', { name: 'Note' }).inputValue(), 'Keep inline state');
      await frame.getByRole('button', { name: 'Changed', exact: true }).waitFor();
      assert.equal(await page.evaluate(() => window.scrollY), scroll);
      await copy.getByRole('link', { name: 'News source' }).click();
      await page.waitForFunction(() => window.htmlTest.opened.length === 4);
      await page.getByRole('button', { name: 'Close preview', exact: true }).click();
      await floating.waitFor({ state: 'detached' });
      assert.equal(await previewButton.evaluate(element => element === document.activeElement), true);
      await page.setViewportSize({ width: 360, height: 740 });
      await page.getByRole('button', { name: 'More actions' }).click();
      await page.getByRole('menuitem', { name: 'Open preview window' }).click();
      await floating.waitFor();
      await page.waitForFunction(() => document.querySelector('.chat-media-preview-window')?.getAttribute('data-floating-presence') === 'open');
      await floating.evaluate(element => Promise.all(element.getAnimations().map(animation => animation.finished)));
      const bounds = await floating.boundingBox();
      assert.ok(bounds.width <= 360 && bounds.height <= 740, `${name} narrow window: ${JSON.stringify(bounds)}`);
      assert.equal(await page.evaluate(() => document.documentElement.scrollWidth <= window.innerWidth), true);
      await copy.getByRole('link', { name: 'Slow file' }).click();
      await page.waitForFunction(() => window.htmlTest.pending);
      await page.evaluate(() => window.htmlTest.replace());
      await floating.waitFor({ state: 'detached' });
      await page.frameLocator('iframe').getByRole('heading', { name: 'Replacement' }).waitFor();
      assert.equal(await page.evaluate(() => window.htmlTest.pending.aborted), true);
      assert.equal(await page.getByRole('alert').count(), 0, 'Disposed requests cannot publish errors into the replacement');
      assert.equal(await page.locator('iframe').count(), 1);
      await page.evaluate(() => window.htmlTest.dispose());
      assert.equal(await page.locator('iframe').count(), 0);
      for (const width of [360, 1100]) {
        await page.setViewportSize({ width, height: 740 });
        await page.evaluate(() => window.observePreview());
        const ready = page.locator('[data-floe-html-state="ready"]');
        const status = ready.getByRole('status');
        const controls = () => Promise.all(['#above', '#below'].map(selector => page.locator(selector).boundingBox()));
        const capture = async state => {
          if (process.env.FLOEGENCE_TEST_REPORTS) await page.locator('main').screenshot({ path:
            process.env.FLOEGENCE_TEST_REPORTS + '/' + [name, width, state].join('-') + '.png' });
        };
        await ready.waitFor();
        const before = await controls();
        await capture('initial');
        assert.deepEqual(await page.evaluate(() => window.observation.changes), [[]]);
        const run = page.frameLocator('iframe').getByRole('button', { name: 'Run' });
        await run.click();
        // Some WebKit versions suppress rejection events for opaque documents.
        await page.waitForFunction(() => window.observation.changes.at(-1).includes('policy'));
        if (name === 'chromium') await page.waitForFunction(() => window.observation.changes.at(-1).includes('rejection'));
        await run.click();
        await capture('issues');
        const changes = await page.evaluate(() => window.observation.changes);
        const rejected = await page.frameLocator('iframe').locator('body').getAttribute('data-rejected');
        assert.deepEqual(changes.map(batch => batch.length), rejected ? [0, 1, 2, 3] : [0, 1, 2]);
        assert.deepEqual(changes.at(-1).sort(), rejected ? ['policy', 'rejection', 'script'] : ['policy', 'script']);
        assert.match(await status.innerText(), /Die Vorschau/);
        assert.doesNotMatch(await status.innerText(), /123|forbidden/);
        assert.deepEqual(await controls(), before);
        const box = await page.locator('iframe').boundingBox();
        assert.ok(box.y + box.height <= (await status.boundingBox()).y + 0.5);
        assert.ok(await status.evaluate(el => el.scrollWidth <= el.clientWidth));
        await page.evaluate(() => window.observation.replace());
        await page.frameLocator('iframe').getByRole('heading', { name: 'Healthy' }).waitFor();
        await ready.waitFor();
        await capture('healthy');
        assert.equal(await status.count(), 0);
        assert.deepEqual(await page.evaluate(() => window.observation.changes.at(-1)), []);
        await page.evaluate(() => window.observation.dispose());
        assert.equal(await page.locator('iframe').count(), 0);
      }
      console.log(`PASS ${name}: local anchors, private link intents, isolated floating copies, errors, focus, narrow layout and disposal`);
    } finally { await browser.close(); }
  }
} finally { await server.close(); }
