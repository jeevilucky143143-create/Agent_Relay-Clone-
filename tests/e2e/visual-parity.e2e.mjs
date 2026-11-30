import http from 'node:http';
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import assert from 'node:assert/strict';
import { chromium } from 'playwright';
import { createAgentRelayServer } from '../../packages/server/dist/app.js';

const CHROME_PATH = '/Applications/Google Chrome.app/Contents/MacOS/Google Chrome';
const OUT_DIR = path.resolve(process.cwd(), 'docs/visual-parity');

const PAGES = [
  { name: 'home', route: '/' },
  { name: 'docs', route: '/docs/getting-started' },
  { name: 'download', route: '/download' },
  { name: 'brand', route: '/brand' },
  { name: 'login', route: '/login' },
];

const VIEWPORTS = [
  { name: 'desktop', width: 1440, height: 900 },
  { name: 'tablet', width: 768, height: 1024 },
  { name: 'mobile', width: 390, height: 844 },
];

async function compareImagesInBrowser(diffPage, officialBuf, localBuf, diffOutPath) {
  const offB64 = 'data:image/png;base64,' + officialBuf.toString('base64');
  const locB64 = 'data:image/png;base64,' + localBuf.toString('base64');

  const result = await diffPage.evaluate(async ({ offB64, locB64 }) => {
    const loadImg = (src) =>
      new Promise((resolve, reject) => {
        const img = new Image();
        img.onload = () => resolve(img);
        img.onerror = reject;
        img.src = src;
      });
    const [imgA, imgB] = await Promise.all([loadImg(offB64), loadImg(locB64)]);
    const w = Math.min(imgA.width, imgB.width);
    const h = Math.min(imgA.height, imgB.height);
    const cA = document.createElement('canvas');
    const cB = document.createElement('canvas');
    const cDiff = document.createElement('canvas');
    cA.width = cB.width = cDiff.width = w;
    cA.height = cB.height = cDiff.height = h;
    const ctxA = cA.getContext('2d');
    const ctxB = cB.getContext('2d');
    const ctxD = cDiff.getContext('2d');
    ctxA.drawImage(imgA, 0, 0);
    ctxB.drawImage(imgB, 0, 0);
    const dA = ctxA.getImageData(0, 0, w, h).data;
    const dB = ctxB.getImageData(0, 0, w, h).data;
    const out = ctxD.createImageData(w, h);
    let totalDiff = 0;
    let mismatchPixels = 0;
    const pxCount = w * h;
    for (let i = 0; i < dA.length; i += 4) {
      const dr = Math.abs(dA[i] - dB[i]);
      const dg = Math.abs(dA[i + 1] - dB[i + 1]);
      const db = Math.abs(dA[i + 2] - dB[i + 2]);
      const maxD = Math.max(dr, dg, db);
      totalDiff += (dr + dg + db) / 3;
      if (maxD > 28) {
        mismatchPixels++;
        out.data[i] = 255;
        out.data[i + 1] = 60;
        out.data[i + 2] = 60;
        out.data[i + 3] = 255;
      } else {
        out.data[i] = Math.round(dB[i] * 0.35);
        out.data[i + 1] = Math.round(dB[i + 1] * 0.35);
        out.data[i + 2] = Math.round(dB[i + 2] * 0.35);
        out.data[i + 3] = 255;
      }
    }
    ctxD.putImageData(out, 0, 0);
    return {
      widthA: imgA.width,
      heightA: imgA.height,
      widthB: imgB.width,
      heightB: imgB.height,
      meanChannelDiff: Number((totalDiff / pxCount).toFixed(2)),
      mismatchPercent: Number(((mismatchPixels / pxCount) * 100).toFixed(2)),
      diffDataUrl: cDiff.toDataURL('image/png'),
    };
  }, { offB64, locB64 });

  const b64 = result.diffDataUrl.replace(/^data:image\/png;base64,/, '');
  fs.writeFileSync(diffOutPath, Buffer.from(b64, 'base64'));
  return {
    widthA: result.widthA,
    heightA: result.heightA,
    widthB: result.widthB,
    heightB: result.heightB,
    meanChannelDiff: result.meanChannelDiff,
    mismatchPercent: result.mismatchPercent,
  };
}

async function collectTelemetry(page) {
  return page.evaluate(() => {
    const cs = getComputedStyle(document.body);
    const h1 = document.querySelector('h1');
    const h1Cs = h1 ? getComputedStyle(h1) : null;
    const header = document.querySelector('header');
    const footer = document.querySelector('footer');
    const imgs = [...document.querySelectorAll('img')];
    const brokenImgs = imgs.filter((im) => im.complete && im.naturalWidth === 0).map((im) => im.src);
    return {
      bodyBg: cs.backgroundColor,
      bodyColor: cs.color,
      bodyFont: cs.fontFamily,
      scrollWidth: document.documentElement.scrollWidth,
      innerWidth: window.innerWidth,
      scrollHeight: document.body.scrollHeight,
      headerHeight: header ? Math.round(header.getBoundingClientRect().height) : 0,
      footerHeight: footer ? Math.round(footer.getBoundingClientRect().height) : 0,
      h1Text: h1 ? h1.textContent.trim().replace(/\s+/g, ' ').slice(0, 60) : null,
      h1Font: h1Cs ? h1Cs.fontFamily : null,
      h1Size: h1Cs ? h1Cs.fontSize : null,
      brokenImgCount: brokenImgs.length,
      brokenImgs,
    };
  });
}

async function main() {
  fs.mkdirSync(OUT_DIR, { recursive: true });
  const tempDb = path.join(os.tmpdir(), `agent-relay-visual-${Date.now()}.sqlite`);
  const srv = await createAgentRelayServer({ sqlitePath: tempDb, seedDemo: true });
  const server = http.createServer(srv.app);
  srv.realtime.attach(server);
  await new Promise((resolve) => server.listen(0, '127.0.0.1', resolve));
  const localBase = `http://127.0.0.1:${server.address().port}`;

  const browser = await chromium.launch({
    executablePath: CHROME_PATH,
    headless: true,
    args: ['--no-sandbox', '--disable-gpu'],
  });

  const report = [];
  const localFailedAssets = [];

  try {
    const offCtx = await browser.newContext({ viewport: { width: 1440, height: 900 } });
    const locCtx = await browser.newContext({ viewport: { width: 1440, height: 900 } });
    const diffCtx = await browser.newContext({ viewport: { width: 1440, height: 900 } });
    const diffPage = await diffCtx.newPage();

    const locPage = await locCtx.newPage();
    locPage.on('response', (res) => {
      if (res.status() >= 400 && res.url().startsWith(localBase)) {
        localFailedAssets.push(`${res.status()} ${res.url()}`);
      }
    });

    const offPage = await offCtx.newPage();

    for (const vp of VIEWPORTS) {
      await locPage.setViewportSize({ width: vp.width, height: vp.height });
      await offPage.setViewportSize({ width: vp.width, height: vp.height });

      const targetPages = vp.name === 'desktop' ? PAGES : [PAGES[0], PAGES[1]];

      for (const p of targetPages) {
        await offPage.goto(`https://agentrelay.com${p.route}`, { waitUntil: 'networkidle', timeout: 30000 });
        await offPage.waitForTimeout(700);
        const offBuf = await offPage.screenshot({
          path: path.join(OUT_DIR, `${p.name}-${vp.name}-official.png`),
        });
        const offTel = await collectTelemetry(offPage);

        await locPage.goto(`${localBase}${p.route}`, { waitUntil: 'networkidle', timeout: 30000 });
        await locPage.waitForTimeout(700);
        const locBuf = await locPage.screenshot({
          path: path.join(OUT_DIR, `${p.name}-${vp.name}-local.png`),
        });
        const locTel = await collectTelemetry(locPage);

        const diff = await compareImagesInBrowser(
          diffPage,
          offBuf,
          locBuf,
          path.join(OUT_DIR, `${p.name}-${vp.name}-diff.png`)
        );

        // Also capture fullPage on desktop for manual inspection
        if (vp.name === 'desktop' && p.name === 'home') {
          await locPage.screenshot({ path: path.join(OUT_DIR, 'home-desktop-local-full.png'), fullPage: true });
          await offPage.screenshot({ path: path.join(OUT_DIR, 'home-desktop-official-full.png'), fullPage: true });
        }

        report.push({
          page: p.name,
          viewport: vp.name,
          offTel,
          locTel,
          diff,
        });

        console.log(
          `[${p.name} @ ${vp.name}] bg match=${offTel.bodyBg === locTel.bodyBg}, header=${offTel.headerHeight} vs ${locTel.headerHeight}, footer=${offTel.footerHeight} vs ${locTel.footerHeight}, scrollH=${offTel.scrollHeight} vs ${locTel.scrollHeight}, brokenImgs=${locTel.brokenImgCount}, overflow=${locTel.scrollWidth > locTel.innerWidth}, meanDiff=${diff.meanChannelDiff}, mismatch=${diff.mismatchPercent}%`
        );
      }
    }

    fs.writeFileSync(path.join(OUT_DIR, 'report.json'), JSON.stringify({ report, localFailedAssets }, null, 2));

    // Assert critical parity invariants
    assert.equal(localFailedAssets.length, 0, `404/failed local assets: ${localFailedAssets.join('; ')}`);
    for (const row of report) {
      assert.equal(row.locTel.brokenImgCount, 0, `Broken images on ${row.page}@${row.viewport}: ${row.locTel.brokenImgs.join(', ')}`);
      assert.equal(row.locTel.scrollWidth <= row.locTel.innerWidth, true, `Horizontal overflow on ${row.page}@${row.viewport}: ${row.locTel.scrollWidth} > ${row.locTel.innerWidth}`);
      assert.equal(row.locTel.bodyBg, row.offTel.bodyBg, `Background mismatch on ${row.page}@${row.viewport}`);
    }
    console.log('✅ Visual parity suite completed. Artifacts written to docs/visual-parity/');
  } finally {
    await browser.close();
    server.close();
    await srv.close();
    fs.rmSync(tempDb, { force: true });
  }
}

main().catch((err) => {
  console.error('❌ Visual parity comparison failed:', err);
  process.exit(1);
});
