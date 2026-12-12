// Rebuild the transparent loading image from the actual WebGL model (no external renders).
const fs = require('fs'),
  path = require('path'),
  ts = require('typescript');
const launch = require('../tests/browser.cjs');
(async () => {
  const b = await launch();
  try {
    const page = await b.newPage({ viewport: { width: 1440, height: 864 } });
    page.on('console', (m) => {
      if (m.type() === 'error') console.error(m.text());
    });
    page.on('pageerror', (m) => console.error(m));
    await page.route('http://model/**', async (r) => {
      const p = new URL(r.request().url()).pathname.slice(1);
      if (!p)
        return r.fulfill({
          contentType: 'text/html',
          body: `<style>body{margin:0;background:#03060d url(/orbit.jpg) no-repeat center/100% 100%;}img{position:absolute;width:10.45%;top:22%;left:9.4%;}canvas{position:absolute;width:100%;}</style><script type="importmap">{"imports":{"three":"/three.module.min.js"}}</script><img src="/moon.png"><script type="module">
   import * as THREE from 'three';import {Hangar} from '/three/hangar';import {initialProfile} from '/game/wire';
   const game={profile:initialProfile(),prefs:{motion:false},markers:[],resetId:0};
   const h=new Hangar(game);h.update(.1,1440,864);
   const gl=new THREE.WebGLRenderer({alpha:true,antialias:true,preserveDrawingBuffer:true});gl.setSize(2400,1440,false);document.body.appendChild(gl.domElement);
   gl.render(h.scene,h.camera);window.done=1;window.render=(a,b)=>{h.rotate(a,b);h.update(.1,1440,864);gl.render(h.scene,h.camera)};</script>`,
        });
      if (/\.js$/.test(p))
        return r.fulfill({ contentType: 'text/javascript', path: 'node_modules/three/build/' + p });
      if (/\.(png|jpg)$/.test(p)) return r.fulfill({ path: 'public/space/' + p });
      const f = fs.readFileSync(path.join('src', p + '.ts'), 'utf8');
      return r.fulfill({
        contentType: 'text/javascript',
        body: ts.transpile(f, { target: ts.ScriptTarget.ES2022, module: ts.ModuleKind.ESNext }),
      });
    });
    await page.goto('http://model/');
    await page.waitForFunction(() => window.done, {}, { timeout: 12000 });
    fs.mkdirSync('checks', { recursive: true });
    await page.screenshot({ path: 'checks/model.jpg', quality: 96 });
    const bytes = await page.evaluate(() => document.querySelector('canvas').toDataURL('image/webp', 0.98));
    fs.writeFileSync('public/space/pioneer.webp', Buffer.from(bytes.split(',')[1], 'base64'));
  } finally {
    await b.close();
  }
})().catch((e) => {
  console.error(e);
  process.exitCode = 1;
});
