import http from 'node:http';
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import assert from 'node:assert/strict';
import { chromium } from 'playwright';
import { createAgentRelayServer } from '../../packages/server/dist/app.js';

const CHROME_PATH = '/Applications/Google Chrome.app/Contents/MacOS/Google Chrome';
const SCREENSHOT_DIR = path.resolve(process.cwd(), 'docs/app-screenshots');

async function main() {
  fs.mkdirSync(SCREENSHOT_DIR, { recursive: true });
  const tempDb = path.join(os.tmpdir(), `agent-relay-e2e-${Date.now()}.sqlite`);
  const srv = await createAgentRelayServer({ sqlitePath: tempDb, seedDemo: true });
  const server = http.createServer(srv.app);
  srv.realtime.attach(server);

  await new Promise((resolve) => server.listen(0, '127.0.0.1', resolve));
  const addr = server.address();
  const baseUrl = `http://127.0.0.1:${addr.port}`;

  const browser = await chromium.launch({
    executablePath: CHROME_PATH,
    headless: true,
    args: ['--no-sandbox', '--disable-gpu'],
  });

  const consoleErrors = [];
  const pageErrors = [];

  try {
    const context = await browser.newContext({ viewport: { width: 1440, height: 900 } });
    const page = await context.newPage();

    page.on('console', (msg) => {
      if (msg.type() === 'error') {
        consoleErrors.push(msg.text());
      }
    });
    page.on('pageerror', (err) => {
      pageErrors.push(err.message);
    });

    // 1. Load public landing page -> click Open Workspace button -> Desktop-matched Sessions view
    await page.goto(baseUrl, { waitUntil: 'networkidle' });
    await page.waitForSelector('h1.landing_headline__LszyV');
    await page.click('[data-testid="open-workspace-hero-btn"]');
    await page.waitForSelector('.ar-session-table-head');
    await page.waitForTimeout(300);
    await page.screenshot({ path: path.join(SCREENSHOT_DIR, '01-sessions-dark.png') });

    // Open Split-Pane Inspector & verify Smart Context Transfer button inside session inspector
    await page.click('[data-testid="toggle-inspector-btn"]');
    await page.waitForSelector('[data-testid="session-inspector-pane"]');
    await page.waitForTimeout(200);
    await page.screenshot({ path: path.join(SCREENSHOT_DIR, '01b-sessions-inspector-dark.png') });
    await page.click('[data-testid="toggle-inspector-btn"]');

    // 2. Channels view (`# sessions-api` thread card)
    await page.click('[data-testid="nav-channels"]');
    await page.waitForSelector('.ar-thread-card');
    await page.waitForTimeout(250);
    await page.screenshot({ path: path.join(SCREENSHOT_DIR, '02-channels-dark.png') });

    // 3. Agents & DMs view
    await page.click('[data-testid="nav-agents"]');
    await page.waitForSelector('[data-testid="open-register-agent-btn"]');
    await page.waitForTimeout(250);
    await page.screenshot({ path: path.join(SCREENSHOT_DIR, '03-agents-dark.png') });

    // 4. Tasks & Handoffs view — run full Smart Agent Recommendation + Smart Context Transfer workflow!
    await page.click('[data-testid="nav-tasks"]');
    await page.fill('[data-testid="new-task-title"]', 'E-Commerce Checkout Frontend');
    await page.fill(
      '[data-testid="new-task-description"]',
      'Create a responsive React website with TypeScript, login page, and CSS'
    );
    await page.click('[data-testid="recommend-agent-btn"]');
    await page.waitForSelector('[data-testid="recommendation-card-agent_frontend"]');
    await page.screenshot({ path: path.join(SCREENSHOT_DIR, '04-recommendation-dark.png') });

    // Select recommended Frontend Developer agent and create task
    await page.click('[data-testid="select-recommended-agent_frontend"]');
    await page.click('[data-testid="create-task-btn"]');
    await page.waitForTimeout(300);

    // Trigger Smart Context Transfer on the starter task (`task_ecommerce_001`)
    await page.click('[data-testid="handoff-btn-task_ecommerce_001"]');
    await page.waitForSelector('[data-testid="generate-context-btn"]');
    await page.selectOption('[data-testid="ctx-source-agent"]', 'agent_frontend');
    await page.selectOption('[data-testid="ctx-dest-agent"]', 'agent_backend');
    await page.click('[data-testid="generate-context-btn"]');
    await page.waitForSelector('[data-testid="ctx-transfer-status"]');

    const generatedStatus = await page.textContent('[data-testid="ctx-transfer-status"]');
    assert.match(generatedStatus || '', /generated/i);
    await page.screenshot({ path: path.join(SCREENSHOT_DIR, '05-context-transfer-preview.png') });

    // Transfer context -> must reach `delivered` (never `processed` prematurely)
    await page.click('[data-testid="transfer-context-btn"]');
    await page.waitForFunction(() => {
      const el = document.querySelector('[data-testid="ctx-transfer-status"]');
      return el && el.textContent && el.textContent.includes('delivered');
    });
    const deliveredStatus = await page.textContent('[data-testid="ctx-transfer-status"]');
    assert.match(deliveredStatus || '', /delivered/i);

    // Simulate destination agent processing
    await page.click('[data-testid="process-context-btn"]');
    await page.waitForFunction(() => {
      const el = document.querySelector('[data-testid="ctx-transfer-status"]');
      return el && el.textContent && el.textContent.includes('processed');
    });
    await page.screenshot({ path: path.join(SCREENSHOT_DIR, '06-context-transfer-processed.png') });
    await page.click('button[aria-label="Close modal"]');

    // 5. Settings & Light theme verification
    await page.click('[data-testid="nav-settings"]');
    await page.waitForTimeout(200);
    await page.click('button[aria-label="Toggle theme"]');
    await page.waitForTimeout(200);
    const themeAttr = await page.getAttribute('.ar-workspace-root', 'data-ws-theme');
    assert.equal(themeAttr, 'light');
    // Verify Light-mode select has light background & dark text (fixing prior dark-on-dark select bug)
    const selectColors = await page.evaluate(() => {
      const sel = document.querySelector('.ar-workspace-root select.ar-select');
      if (!sel) return null;
      const cs = getComputedStyle(sel);
      return { bg: cs.backgroundColor, fg: cs.color };
    });
    if (selectColors) {
      assert.equal(selectColors.bg, 'rgb(255, 255, 255)');
      assert.equal(selectColors.fg, 'rgb(15, 23, 42)');
    }
    await page.screenshot({ path: path.join(SCREENSHOT_DIR, '07-settings-light.png') });

    // 6. Mobile responsive layout check (390x844) with zero horizontal overflow
    await page.setViewportSize({ width: 390, height: 844 });
    await page.click('button[aria-label="Toggle theme"]');
    await page.click('[data-testid="nav-channels"]');
    await page.waitForTimeout(200);
    const channelsOverflow = await page.evaluate(() => document.documentElement.scrollWidth > window.innerWidth);
    assert.equal(channelsOverflow, false, 'Mobile Channels view should have zero horizontal overflow');
    await page.screenshot({ path: path.join(SCREENSHOT_DIR, '08-mobile-channels-dark.png') });

    await page.click('[data-testid="nav-sessions"]');
    await page.waitForTimeout(200);
    const sessionsOverflow = await page.evaluate(() => document.documentElement.scrollWidth > window.innerWidth);
    assert.equal(sessionsOverflow, false, 'Mobile Sessions table should have zero horizontal overflow');
    await page.screenshot({ path: path.join(SCREENSHOT_DIR, '08b-mobile-sessions-dark.png') });

    assert.equal(consoleErrors.length, 0, `Console errors detected: ${consoleErrors.join('; ')}`);
    assert.equal(pageErrors.length, 0, `Uncaught page errors detected: ${pageErrors.join('; ')}`);

    console.log('✅ Playwright UI & E2E verification passed! Screenshots saved to docs/app-screenshots/');
  } finally {
    await browser.close();
    server.close();
    await srv.close();
    fs.rmSync(tempDb, { force: true });
  }
}

main().catch((err) => {
  console.error('❌ Playwright E2E failed:', err);
  process.exit(1);
});
