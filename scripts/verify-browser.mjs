import { verifyManagerWorkspace } from './verify-manager-workspace.mjs';
import { createServer } from 'node:net';
import { verifyPortfolioPages } from './verify-portfolio-pages.mjs';
import fs from "node:fs";

import path from "node:path";

import { spawn } from "node:child_process";



const BASE_URL = process.env.VERIFY_BASE_URL || "http://localhost:5173";

let CDP_PORT = Number(process.env.VERIFY_CDP_PORT || 0);

const WORKSPACE_DIR = process.cwd();

const PROFILE_DIR = path.join(WORKSPACE_DIR, ".wrangler", `chrome-cdp-verify-home-${process.pid}-${Date.now()}`);



const CHROME_CANDIDATES = [

  process.env.CHROME_PATH,

  "C:\\Program Files\\Google\\Chrome\\Application\\chrome.exe",

  "C:\\Program Files (x86)\\Google\\Chrome\\Application\\chrome.exe",

  "/Applications/Google Chrome.app/Contents/MacOS/Google Chrome",

  "/usr/bin/google-chrome",

  "/usr/bin/chromium",

].filter(Boolean);



function findChromeBinary() {

  for (const candidate of CHROME_CANDIDATES) {

    if (fs.existsSync(candidate)) {

      return candidate;

    }

  }

  throw new Error(

    "Could not find Chrome binary. Set CHROME_PATH environment variable and retry."

  );

}



function loadLocalEnv() {

  for (const filename of [".dev.vars", ".env"]) {

    const filePath = path.join(WORKSPACE_DIR, filename);

    if (!fs.existsSync(filePath)) continue;

    const content = fs.readFileSync(filePath, "utf8");

    for (const rawLine of content.split(/\r?\n/)) {

      const line = rawLine.trim();

      if (!line || line.startsWith("#")) continue;

      const idx = line.indexOf("=");

      if (idx <= 0) continue;

      const key = line.slice(0, idx).trim();

      let value = line.slice(idx + 1).trim();

      if (

        (value.startsWith('"') && value.endsWith('"')) ||

        (value.startsWith("'") && value.endsWith("'"))

      ) {

        value = value.slice(1, -1);

      }

      if (!(key in process.env)) {

        process.env[key] = value;

      }

    }

  }

}



function assert(condition, message) {

  if (!condition) {

    throw new Error(`Assertion failed: ${message}`);

  }

}



function sleep(ms) {

  return new Promise((resolve) => setTimeout(resolve, ms));

}



async function waitForCdpTarget() {

  for (let i = 0; i < 40; i++) {

    try {

      const res = await fetch(`http://127.0.0.1:${CDP_PORT}/json/list`, { signal: AbortSignal.timeout(1000) });

      if (res.ok) {

        const targets = await res.json();

        const page = targets.find((t) => t.type === "page");

        if (page) return page;

      }

    } catch {

      // Retry until CDP port is listening.

    }

    await sleep(250);

  }

  throw new Error("Timed out waiting for Chrome CDP endpoint");

}



class CdpClient {

  constructor(wsUrl) {

    this.ws = new WebSocket(wsUrl);

    this.id = 0;

    this.pending = new Map();

    this.eventHandlers = new Map();

    this.ready = new Promise((resolve, reject) => {

      const timeout = setTimeout(() => reject(new Error('Chrome debug connection timed out')), 10000);

      this.ws.addEventListener('open', () => clearTimeout(timeout), { once: true });

      this.ws.addEventListener("open", resolve, { once: true });

      this.ws.addEventListener("error", reject, { once: true });

    });

    this.ws.addEventListener("message", (event) => {

      const msg = JSON.parse(event.data);

      if (msg.id && this.pending.has(msg.id)) {

        const { resolve, reject, timeout } = this.pending.get(msg.id);

        clearTimeout(timeout);

        this.pending.delete(msg.id);

        if (msg.error) reject(new Error(msg.error.message));

        else resolve(msg.result);

        return;

      }

      if (msg.method && this.eventHandlers.has(msg.method)) {

        for (const handler of this.eventHandlers.get(msg.method)) {

          handler(msg.params);

        }

      }

    });

  }



  on(method, handler) {

    if (!this.eventHandlers.has(method)) {

      this.eventHandlers.set(method, []);

    }

    this.eventHandlers.get(method).push(handler);
    return () => { const handlers=this.eventHandlers.get(method)||[]; this.eventHandlers.set(method,handlers.filter(item=>item!==handler)); };

  }



  async send(method, params = {}) {

    await this.ready;

    const id = ++this.id;

    this.ws.send(JSON.stringify({ id, method, params }));

    return new Promise((resolve, reject) => {

      const timeout = setTimeout(() => { this.pending.delete(id); reject(new Error(`Chrome command timed out: ${method}`)); }, 15000);

      this.pending.set(id, { resolve, reject, timeout });

    });

  }



  async eval(expression) {

    const res = await this.send("Runtime.evaluate", {

      expression,

      awaitPromise: true,

      returnByValue: true,

    });

    if (res.exceptionDetails) {

      throw new Error(`JS error: ${JSON.stringify(res.exceptionDetails)}`);

    }

    return res.result?.value;

  }



  async navigate(url) {

    await this.send("Page.navigate", { url });

    await this.waitForBody();

  }



  async waitForBody() {

    for (let i = 0; i < 80; i++) {

      const ready = await this.eval(

        `document.readyState === "complete" && document.body && document.body.innerText.trim().length > 0`

      );

      if (ready) return;

      await sleep(150);

    }

  }



  async waitForPathname(expectedPath) {

    for (let i = 0; i < 80; i++) {

      const pathname = await this.eval("window.location.pathname");

      if (pathname === expectedPath) return;

      await sleep(150);

    }

    const actual = await this.eval("window.location.pathname");

    console.log('Route diagnostic:',JSON.stringify(await this.eval(`(async()=>({pathname:location.pathname,hasLogin:!!document.querySelector('#login-email'),hasHome:!!document.querySelector('[data-testid=secretary-home]'),body:document.body.innerText.slice(0,500),overlay:document.querySelector('vite-error-overlay')?.shadowRoot?.querySelector('.message')?.textContent,apiStatus:await fetch('/api/me').then(r=>r.status)}))()`)));
    throw new Error(`Expected pathname ${expectedPath}, got ${actual}`);

  }



  close() {

    this.ws.close();

  }

}



async function waitForCondition(cdp, expression, label) {

  for (let i = 0; i < 80; i++) {

    if (await cdp.eval(expression)) return;

    await sleep(150);

  }

  throw new Error(`Timed out waiting for ${label}`);

}



async function saveScreenshot(cdp, filename, onlyIfMissing = false) {

  const destination = path.join(WORKSPACE_DIR, 'docs', 'screenshots', filename);

  if (onlyIfMissing && fs.existsSync(destination)) return;

  fs.mkdirSync(path.dirname(destination), { recursive: true });

  const fullPage = filename.includes('-full');

  const layout = fullPage ? await cdp.send('Page.getLayoutMetrics') : null;

  const measured = layout?.cssContentSize || layout?.contentSize;

  const size = measured ? { ...measured, width: await cdp.eval('window.innerWidth') } : null;

  const result = await cdp.send('Page.captureScreenshot', { format: 'png', captureBeyondViewport: fullPage, ...(size ? { clip: { x: 0, y: 0, width: size.width, height: Math.min(size.height, 5000), scale: 1 } } : {}) });

  fs.writeFileSync(destination, Buffer.from(result.data, 'base64'));

}



async function verifyPanelBackNavigation(cdp, viewport) {
  const openCorridors = () => cdp.eval(`(() => { const button=document.querySelector('button[aria-label="Open category National Corridors"]'); button.focus(); const scroll=window.scrollY; button.click(); return scroll; })()`);
  const pageScroll = await openCorridors();
  await waitForCondition(cdp, `document.querySelector('[data-panel-view]:not([hidden]) h3')?.textContent==='National Corridors'`, 'National Corridors selection');
  assert(await cdp.eval(`Boolean(document.querySelector('button[aria-label="Back to Country at a Glance"]'))`), 'Root selection has Back to Country at a Glance');
  await cdp.eval(`(() => { const view=document.querySelector('[data-panel-view]:not([hidden])'); const button=Array.from(view.querySelectorAll('button')).filter(b=>b.textContent.includes('Open decision brief')).at(-1); button.focus({preventScroll:true}); button.scrollIntoView({block:'nearest'}); })()`);
  await cdp.eval(`new Promise(resolve=>requestAnimationFrame(()=>requestAnimationFrame(resolve)))`);
  const previous = await cdp.eval(`(() => { const view=document.querySelector('[data-panel-view]:not([hidden])'); return {key:view.dataset.panelView,scroll:view.scrollTop,name:document.activeElement.querySelector('strong').textContent}; })()`);
  assert(previous.scroll > 0, 'Corridor project list is scrolled before opening a project');
  await cdp.eval(`document.activeElement.click()`);
  await waitForCondition(cdp, `document.querySelector('[data-panel-view]:not([hidden])')?.textContent.includes('Why this health status?')`, 'Project selected from National Corridors');
  assert(await cdp.eval(`Boolean(document.querySelector('button[aria-label="Back to National Corridors"]'))`), 'Project has Back to National Corridors');
  assert(await cdp.eval(`document.querySelector('[data-panel-view]:not([hidden])').textContent.includes(${JSON.stringify(previous.name)})`), 'Selected project is shown');
  await saveScreenshot(cdp, `panel-back-${viewport}.png`);
  await cdp.eval(`document.querySelector('button[aria-label="Back to National Corridors"]').click()`);
  try {
  await waitForCondition(cdp, `document.querySelector('[data-panel-view]:not([hidden])')?.dataset.panelView===${JSON.stringify(previous.key)} && document.activeElement.textContent.includes(${JSON.stringify(previous.name)})`, 'Back restores corridor selection and keyboard focus');
  } catch(error) {
    console.log('Back diagnostic:',JSON.stringify({expected:previous,actual:await cdp.eval(`({key:document.querySelector('[data-panel-view]:not([hidden])')?.dataset.panelView,focusTag:document.activeElement.tagName,focusText:document.activeElement.textContent.slice(0,300),scroll:document.querySelector('[data-panel-view]:not([hidden])')?.scrollTop,back:document.querySelector('[data-panel-back]')?.textContent})`)}));
    await saveScreenshot(cdp,'panel-back-failure.png');
    throw error;
  }
  const restoredScroll = await cdp.eval(`document.querySelector('[data-panel-view]:not([hidden])').scrollTop`);
  assert(Math.abs(restoredScroll-previous.scroll)<=2, 'Back restores the project list scroll position');
  await cdp.eval(`document.querySelector('button[aria-label="Back to Country at a Glance"]').click()`);
  await waitForCondition(cdp, `!document.querySelector('dialog[open]')`, 'Back returns to Country at a Glance');
  assert(await cdp.eval(`document.activeElement.getAttribute('aria-label')==='Open category National Corridors'`), 'Returning to Country restores its selection button focus');
  assert(Math.abs((await cdp.eval(`window.scrollY`))-pageScroll)<=2, 'Dashboard scroll is retained');
  await openCorridors();
  await waitForCondition(cdp, `document.querySelector('[data-panel-view]:not([hidden]) h3')?.textContent==='National Corridors'`, 'Reopened selection');
  assert((await cdp.eval(`document.querySelectorAll('[data-panel-view]').length`))===1, 'A closed drawer starts a fresh navigation history');
  await cdp.eval(`document.querySelector('button[aria-label="Close panel"]').click()`);
  console.log(`PASS: ${viewport} Country -> National Corridors -> project -> Back restores the selection, scroll and focus; Back returns to Country.`);
}

async function cleanupProfileDir(chromeProcess) {

  if (chromeProcess && chromeProcess.exitCode === null) {

    await new Promise((resolve) => {

      const timer = setTimeout(resolve, 3000);

      chromeProcess.once("exit", () => {

        clearTimeout(timer);

        resolve();

      });

      chromeProcess.kill();

    });

  }



  for (let attempt = 0; attempt < 5; attempt++) {

    try {

      fs.rmSync(PROFILE_DIR, { recursive: true, force: true });

      return;

    } catch {

      await sleep(200);

    }

  }

}



async function allocateBrowserPort() {
  const server = createServer();
  const port = await new Promise((resolve, reject) => {
    server.once('error', reject);
    server.listen(0, '127.0.0.1', () => resolve(server.address().port));
  });
  await new Promise((resolve, reject) => server.close(error => error ? reject(error) : resolve()));
  return port;
}

async function main() {

  loadLocalEnv();



  const secName = process.env.SEED_SECRETARY_NAME?.trim() || "Ananya Deshmukh";

  const secEmail =

    process.env.SEED_SECRETARY_EMAIL?.trim().toLowerCase() ||

    "secretary@roadmonitor.example.test";

  const secPassword = process.env.SEED_SECRETARY_PASSWORD;

  const pmName = process.env.SEED_PROJECT_MANAGER_NAME?.trim() || "Rajesh Kulkarni";

  const pmEmail =

    process.env.SEED_PROJECT_MANAGER_EMAIL?.trim().toLowerCase() ||

    "pm.west@roadmonitor.example.test";

  const pmPassword = process.env.SEED_PROJECT_MANAGER_PASSWORD;



  if (!secPassword || !pmPassword) {

    throw new Error(

      "Missing SEED_SECRETARY_PASSWORD or SEED_PROJECT_MANAGER_PASSWORD in environment or .dev.vars."

    );

  }



  if (!CDP_PORT) CDP_PORT = await allocateBrowserPort();
  const chromePath = findChromeBinary();

  // A new profile avoids Windows locks from earlier interrupted browser runs.

  console.log('Launching isolated headless browser.');



  const chrome = spawn(

    chromePath,

    [

      "--headless=new",

      "--disable-gpu",

      `--remote-debugging-port=${CDP_PORT}`,

      `--user-data-dir=${PROFILE_DIR}`,

      "--window-size=1440,900",

      "about:blank",

    ],

    { stdio: "ignore" }

  );



  let cdp;

  try {

    const pageTarget = await waitForCdpTarget();

    cdp = new CdpClient(pageTarget.webSocketDebuggerUrl);

    await cdp.send("Page.enable");

    cdp.on('Runtime.exceptionThrown',params=>console.error('Browser runtime:',params.exceptionDetails.exception?.description || params.exceptionDetails.text));
    await cdp.send("Runtime.enable");
    await cdp.send("Network.clearBrowserCookies");



    // 1. Mobile layout check (390x844)

    await cdp.send("Emulation.setDeviceMetricsOverride", {

      width: 390,

      height: 844,

      deviceScaleFactor: 1,

      mobile: true,

    });

    await cdp.navigate(`${BASE_URL}/login`);

    await sleep(300);

    const mobileMetrics = await cdp.eval(`({

      scrollWidth: document.documentElement.scrollWidth,

      innerWidth: window.innerWidth

    })`);

    assert(

      mobileMetrics.scrollWidth <= mobileMetrics.innerWidth,

      `Mobile horizontal overflow detected: scrollWidth=${mobileMetrics.scrollWidth}, innerWidth=${mobileMetrics.innerWidth}`

    );

    console.log("PASS: Mobile 390x844 has zero horizontal overflow.");



    // 2. Desktop viewport (1440x900) & unauthenticated redirects

    await cdp.send("Emulation.setDeviceMetricsOverride", {

      width: 1440,

      height: 900,

      deviceScaleFactor: 1,

      mobile: false,

    });

    await cdp.navigate(`${BASE_URL}/secretary`);

    await cdp.waitForPathname("/login");

    await cdp.navigate(`${BASE_URL}/`);

    await cdp.waitForPathname("/login");

    console.log("PASS: Unauthenticated /secretary and / redirect to /login.");



    // 3. Keyboard Tab navigation & Show/Hide toggle

    await cdp.eval(`document.getElementById("login-email").focus()`);

    assert(

      (await cdp.eval("document.activeElement.id")) === "login-email",

      "Focus starts on email input"

    );

    await cdp.send("Input.dispatchKeyEvent", {

      type: "keyDown",

      key: "Tab",

      code: "Tab",

      windowsVirtualKeyCode: 9,

    });

    await cdp.send("Input.dispatchKeyEvent", {

      type: "keyUp",

      key: "Tab",

      code: "Tab",

      windowsVirtualKeyCode: 9,

    });

    assert(

      (await cdp.eval("document.activeElement.id")) === "login-password",

      "Tab moved focus to password input"

    );

    await cdp.send("Input.dispatchKeyEvent", {

      type: "keyDown",

      key: "Tab",

      code: "Tab",

      windowsVirtualKeyCode: 9,

    });

    await cdp.send("Input.dispatchKeyEvent", {

      type: "keyUp",

      key: "Tab",

      code: "Tab",

      windowsVirtualKeyCode: 9,

    });

    assert(

      (await cdp.eval("document.activeElement.className")).includes("ui-password-toggle"),

      "Tab moved focus to Show/Hide password toggle"

    );

    await cdp.send("Input.dispatchKeyEvent", {

      type: "rawKeyDown",

      key: " ",

      code: "Space",

      windowsVirtualKeyCode: 32,

    });

    await cdp.send("Input.dispatchKeyEvent", {

      type: "char",

      text: " ",

      key: " ",

      code: "Space",

      windowsVirtualKeyCode: 32,

    });

    await cdp.send("Input.dispatchKeyEvent", {

      type: "keyUp",

      key: " ",

      code: "Space",

      windowsVirtualKeyCode: 32,

    });

    await sleep(50);

    assert(

      (await cdp.eval(`document.getElementById("login-password").type`)) === "text",

      "Show toggle reveals password"

    );

    await cdp.send("Input.dispatchKeyEvent", {

      type: "rawKeyDown",

      key: " ",

      code: "Space",

      windowsVirtualKeyCode: 32,

    });

    await cdp.send("Input.dispatchKeyEvent", {

      type: "char",

      text: " ",

      key: " ",

      code: "Space",

      windowsVirtualKeyCode: 32,

    });

    await cdp.send("Input.dispatchKeyEvent", {

      type: "keyUp",

      key: " ",

      code: "Space",

      windowsVirtualKeyCode: 32,

    });

    await sleep(50);

    assert(

      (await cdp.eval(`document.getElementById("login-password").type`)) === "password",

      "Hide toggle masks password"

    );

    console.log("PASS: Keyboard Tab navigation and Show/Hide toggle verified.");



    // 4. Client field validation errors

    await cdp.eval(`document.querySelector('button[type="submit"]').click()`);

    await sleep(100);

    const emailErr = await cdp.eval(`document.getElementById("login-email-error")?.textContent`);

    const pwErr = await cdp.eval(`document.getElementById("login-password-error")?.textContent`);

    assert(Boolean(emailErr) && Boolean(pwErr), "Required field errors rendered near inputs");

    console.log("PASS: Client field validation errors shown near inputs.");



    async function setInputValue(id, value) {

      await cdp.eval(`(() => {

        const el = document.getElementById(${JSON.stringify(id)});

        const setter = Object.getOwnPropertyDescriptor(HTMLInputElement.prototype, "value").set;

        setter.call(el, ${JSON.stringify(value)});

        el.dispatchEvent(new Event("input", { bubbles: true }));

      })()`);

    }



    // 5. Wrong password check

    await setInputValue("login-email", secEmail);

    await setInputValue("login-password", "WrongPass999!");

    await cdp.eval(`document.querySelector('button[type="submit"]').click()`);

    await waitForCondition(cdp, `Boolean(document.querySelector('.ui-alert'))`, 'Invalid credential response');

    const alertText = await cdp.eval(`document.querySelector('.ui-alert')?.textContent`);

    assert(

      alertText === "Invalid email or password.",

      `Expected generic error, got: ${alertText}`

    );

    console.log("PASS: Wrong password shows generic invalid credentials error.");



    // 6. Secretary login -> /secretary

    const t0 = performance.now();

    await setInputValue("login-email", secEmail);

    await setInputValue("login-password", secPassword);

    await cdp.eval(`document.querySelector('button[type="submit"]').click()`);

    await cdp.waitForPathname("/secretary");

    const loginElapsedMs = Math.round(performance.now() - t0);

    await cdp.waitForBody();



    const secText = await cdp.eval("document.body.innerText");

    assert(secText.includes("Road & Highway Project Monitor"), "Product name in header");

    assert(secText.includes(secName), "Secretary name in header");

    assert(secText.includes("Secretary"), "Secretary badge in header");

    await waitForCondition(cdp, `Boolean(document.querySelector("#assistant-title"))`, "Secretary Home reporting content");

    assert(await cdp.eval(`Boolean(document.querySelector("[data-testid=secretary-home]"))`), "Secretary Home is rendered");

    assert(secText.includes("Assignment prototype"), "Footer shows Assignment prototype");

    assert((await cdp.eval("window.localStorage.length")) === 0, "No tokens in localStorage");

    console.log(`PASS: Secretary login -> /secretary (${loginElapsedMs}ms round-trip).`);



    // Home, data-backed panels, assistant and mobile checks.

    const homePayload = await cdp.eval(`fetch('/api/secretary/home').then(r => r.json())`);

    assert(homePayload.metrics.projectCount > 0, 'Home API contains project data');

    assert(homePayload.attention.length <= 5, 'Attention list is bounded');

    assert((await cdp.eval(`document.querySelectorAll('section[aria-labelledby="explore-title"] a, section[aria-labelledby="explore-title"] button').length`)) === 6, 'All six module shortcuts are rendered');

    await saveScreenshot(cdp, 'secretary-home-initial.png', true);

    await saveScreenshot(cdp, 'secretary-home-desktop.png');

    await verifyPortfolioPages({cdp,baseUrl:BASE_URL,assert,waitForCondition,saveScreenshot});
    await cdp.eval(`document.querySelector('button[title="What are the five most important matters requiring my attention today?"]').click()`);

    await waitForCondition(cdp, `Boolean(document.querySelector('dialog[open]')?.textContent.includes('Your priority brief'))`, 'Demo answer');

    await cdp.eval(`document.querySelector('button[aria-label="Close panel"]').click()`);

    await cdp.eval(`document.querySelector('button[aria-label^="Open project brief"]').click()`);

    await waitForCondition(cdp, `Boolean(document.querySelector('dialog[open]')?.textContent.includes('SAFETY HOLD'))`, 'Project decision brief');

    await cdp.send('Input.dispatchKeyEvent', { type: 'keyDown', key: 'Escape', code: 'Escape', windowsVirtualKeyCode: 27 });

    await cdp.send('Input.dispatchKeyEvent', { type: 'keyUp', key: 'Escape', code: 'Escape', windowsVirtualKeyCode: 27 });

    await waitForCondition(cdp, `!document.querySelector('dialog[open]')`, 'Escape closes project brief');

    await cdp.send('Emulation.setDeviceMetricsOverride', { width: 390, height: 844, deviceScaleFactor: 1, mobile: true });

    await sleep(150);

    const homeMobile = await cdp.eval(`({width: innerWidth, scroll: document.documentElement.scrollWidth})`);

    assert(homeMobile.scroll <= homeMobile.width, 'Secretary Home has no horizontal overflow at 390px');

    await saveScreenshot(cdp, 'secretary-home-mobile.png');

    await cdp.eval(`document.querySelector('button[aria-label="Open navigation"]').click()`);

    assert(await cdp.eval(`document.querySelector('button[aria-label="Open navigation"]').getAttribute('aria-expanded') === 'true'`), 'Mobile navigation opens');

    await cdp.eval(`document.querySelector('button[aria-label="Close navigation"]').click()`);

    await cdp.send('Emulation.setDeviceMetricsOverride', { width: 1440, height: 900, deviceScaleFactor: 1, mobile: false });

    await cdp.navigate(`${BASE_URL}/secretary/country`);

    await waitForCondition(cdp, `Boolean(document.querySelector('#country-health'))`, 'Country dashboard');

    const countryPayload = await cdp.eval(`fetch('/api/secretary/country').then(r => r.json())`);

    assert(countryPayload.metrics.projectCount > 0, 'Country metrics load from D1');

    assert((await cdp.eval(`document.querySelectorAll('section[aria-labelledby^="country-section-"]').length`)) === 3, 'Country has all three required sections');

    assert((await cdp.eval(`document.querySelectorAll('section[aria-labelledby="country-section-A"] tbody tr').length`)) === countryPayload.programs.length, 'Top programs table matches its API');

    const sectionBounds = await cdp.eval(`Array.from(document.querySelectorAll('section[aria-labelledby^="country-section-"]')).map(s => ({top:s.getBoundingClientRect().top,bottom:s.getBoundingClientRect().bottom}))`);

    assert(sectionBounds.every(r => r.top > 0 && r.bottom <= 900), 'All three country sections fit the desktop viewport');

    const programFit = await cdp.eval(`(() => { const list=document.querySelector('section[aria-labelledby="country-section-A"] tbody'); const scroll=list.closest('div[tabindex="0"]'); return {last:list.lastElementChild?.getBoundingClientRect().bottom,bottom:scroll.getBoundingClientRect().bottom,width:scroll.scrollWidth,client:scroll.clientWidth}; })()`);

    assert(programFit.last <= programFit.bottom + 1 && programFit.width <= programFit.client + 1, 'All ten programs fit without desktop table scrolling');

    const schemeFit = await cdp.eval(`(() => { const button=document.querySelector('button[aria-label^="Open scheme"]'); const list=button.parentElement; return {height:list.scrollHeight,client:list.clientHeight}; })()`);

    assert(schemeFit.height <= schemeFit.client + 1, 'All five schemes are visible in the desktop overview');

    await saveScreenshot(cdp, 'country-overview-initial.png', true);

    await saveScreenshot(cdp, 'country-overview-desktop.png');

    await saveScreenshot(cdp, 'country-overview-full.png');
    await verifyPanelBackNavigation(cdp, 'desktop');

    for (const [label, answer] of [['overarching view', 'The national delivery picture'], ['flagship programs', 'Flagship programs: delivery and exposure'], ['regional view', 'Where regional attention is needed']]) {

      await cdp.eval(`document.querySelector('button[aria-label="Ask AI about ${label}"]').click()`);

      await waitForCondition(cdp, `Boolean(document.querySelector('dialog[open]')?.textContent.includes(${JSON.stringify(answer)}))`, 'Country contextual AI answer');

      const composer = await cdp.eval(`(() => { const field=document.querySelector('dialog textarea'); const button=document.querySelector('dialog button[aria-label="Send message"]'); const rect=field.getBoundingClientRect(); return {visible:rect.top>0 && rect.bottom<=innerHeight,disabled:button.disabled}; })()`);

      assert(composer.visible && composer.disabled, 'Every Country AI panel has a visible question box and blocks empty submissions');

      if (label === 'overarching view') {

        const typeQuestion = async question => {

          await cdp.eval(`document.querySelector('dialog textarea').focus()`);

          await cdp.send('Input.insertText', { text: question });

          await waitForCondition(cdp, `!document.querySelector('dialog button[aria-label="Send message"]').disabled`, 'Typed draft enables send');

        };

        await saveScreenshot(cdp, 'assistant-chat-desktop.png');

        await typeQuestion('Summarise Assam');

        await cdp.send('Input.dispatchKeyEvent', { type:'keyDown',key:'Enter',code:'Enter',windowsVirtualKeyCode:13 });

        await cdp.send('Input.dispatchKeyEvent', { type:'keyUp',key:'Enter',code:'Enter',windowsVirtualKeyCode:13 });

        try {

          await waitForCondition(cdp, `document.querySelector('[role="log"]').textContent.includes('Portfolio summary \u00b7 Assam')`, 'Typed chat question');

        } catch (error) {

          await saveScreenshot(cdp, 'assistant-chat-failure.png');

          console.log('Chat diagnostic:', JSON.stringify(await cdp.eval(`({input:document.querySelector('dialog textarea')?.value,alert:document.querySelector('dialog [role="alert"]')?.textContent,messages:document.querySelector('[role="log"]')?.textContent?.slice(-1500)})`)));

          throw error;

        }

        await typeQuestion('What about its budget?');

        await cdp.eval(`document.querySelector('dialog button[aria-label="Send message"]').click()`);

        await waitForCondition(cdp, `document.querySelector('[role="log"]').textContent.includes('Budget & spending \u00b7 Assam')`, 'Chat follow-up keeps its state context');

        await typeQuestion('Write a poem about cats');

        await cdp.eval(`document.querySelector('dialog button[aria-label="Send message"]').click()`);

        await waitForCondition(cdp, `document.querySelector('[role="log"]').textContent.includes('What would you like to explore?')`, 'Honest unsupported question reply');

        await cdp.send('Network.enable');

        await cdp.send('Network.setBlockedURLs', { urls:['*assistant/chat*'] });

        await typeQuestion('What is the national budget?');

        await cdp.eval(`document.querySelector('dialog button[aria-label="Send message"]').click()`);

        await waitForCondition(cdp, `Boolean(document.querySelector('dialog [role="alert"]'))`, 'Chat network error');

        assert(await cdp.eval(`document.querySelector('[role="log"]').textContent.includes('Budget & spending \u00b7 Assam')`), 'Network failure preserves previous chat messages');

        await cdp.send('Network.setBlockedURLs', { urls:[] });

        await cdp.eval(`Array.from(document.querySelectorAll('dialog button')).find(b=>b.textContent==='Try again').click()`);

        await waitForCondition(cdp, `document.querySelector('[role="log"]').textContent.includes('Budget & spending \u00b7 National portfolio')`, 'Chat retry recovers');

        assert((await cdp.eval(`document.querySelectorAll('article[aria-label="Assistant reply"]').length`)) === 5, 'Chat retry adds exactly one reply and retains conversation history');

        await saveScreenshot(cdp, 'assistant-chat-conversation.png');
        await typeQuestion('Keep this draft when I return');
        await cdp.eval(`(() => { const view=document.querySelector('[data-panel-view]:not([hidden])'); const last=view.querySelectorAll('article[aria-label="Assistant reply"]'); const sources=last[last.length-1].querySelector('details'); sources.open=true; const button=sources.querySelector('button'); button.focus(); button.click(); })()`);
        await waitForCondition(cdp, `document.querySelector('[data-panel-view]:not([hidden])')?.textContent.includes('Why this health status?')`, 'Project from assistant source');
        await cdp.eval(`document.querySelector('button[aria-label="Back to Ask the assistant"]').click()`);
        await waitForCondition(cdp, `document.querySelector('[data-panel-view]:not([hidden]) textarea')?.value==='Keep this draft when I return'`, 'Back restores assistant draft');
        assert((await cdp.eval(`document.querySelectorAll('article[aria-label="Assistant reply"]').length`))===5, 'Back retains the full assistant conversation');
        assert(await cdp.eval(`Boolean(document.querySelector('[data-panel-view]:not([hidden]) details[open]'))`), 'Back retains expanded source projects');


      }

      await cdp.eval(`document.querySelector('button[aria-label="Close panel"]').click()`);

    }

    await cdp.eval(`document.querySelector('button[aria-label^="Open program"]').click()`);

    await waitForCondition(cdp, `Boolean(document.querySelector('dialog[open]')?.textContent.includes('PROJECTS IN THIS SELECTION'))`, 'Program drilldown');

    await cdp.eval(`Array.from(document.querySelectorAll('dialog button')).find(b => b.textContent.includes('Open decision brief')).click()`);

    await waitForCondition(cdp, `Boolean(document.querySelector('dialog[open]')?.textContent.includes('Why this health status?'))`, 'Project from program drilldown');

    await cdp.eval(`document.querySelector('button[aria-label="Close panel"]').click()`);

    await cdp.eval(`Array.from(document.querySelectorAll('button[role="tab"]')).find(b => b.textContent.startsWith('North-East')).click()`);

    assert((await cdp.eval(`document.querySelectorAll('[role="tabpanel"] button[aria-label^="Open state"]').length`)) === countryPayload.states.filter(s => s.isNorthEast).length, 'North-East tab filters states');

    await cdp.eval(`document.querySelector('button[aria-label="Open state Assam"]').click()`);

    await waitForCondition(cdp, `Boolean(document.querySelector('dialog[open]')?.textContent.includes('Assam'))`, 'State drilldown');

    await cdp.eval(`document.querySelector('button[aria-label="Close panel"]').click()`);

    await cdp.eval(`document.querySelector('button[aria-label="Refresh reporting data"]').click()`);

    await waitForCondition(cdp, `Boolean(document.querySelector('#country-health'))`, 'Country refresh');

    await cdp.send('Emulation.setDeviceMetricsOverride', { width: 390, height: 844, deviceScaleFactor: 1, mobile: true });

    await sleep(200);

    const countryMobile = await cdp.eval(`({width:innerWidth,scroll:document.documentElement.scrollWidth,client:document.documentElement.clientWidth,visual:visualViewport.width})`);

    assert(countryMobile.width === 390 && countryMobile.scroll <= 390, `Country uses the actual 390px viewport: ${JSON.stringify(countryMobile)}`);

    assert(countryMobile.scroll <= countryMobile.width, 'Country has no horizontal overflow on mobile');

    const mobileSchemes = await cdp.eval(`(() => { const list=document.querySelector('button[aria-label^="Open scheme"]').parentElement; return {height:list.scrollHeight,client:list.clientHeight}; })()`);

    assert(mobileSchemes.height <= mobileSchemes.client + 1, 'All five schemes are visible on mobile');

    await saveScreenshot(cdp, 'country-overview-mobile.png');

    await saveScreenshot(cdp, 'country-overview-mobile-full.png');
    await verifyPanelBackNavigation(cdp, 'mobile');

    await cdp.eval(`document.querySelector('button[aria-label="Ask AI about regional view"]').click()`);

    await waitForCondition(cdp, `Boolean(document.querySelector('dialog textarea'))`, 'Mobile assistant composer');

    const mobileChat = await cdp.eval(`(() => { const dialog=document.querySelector('dialog[open]'); const rect=dialog.querySelector('textarea').getBoundingClientRect(); return {width:innerWidth,scroll:dialog.scrollWidth,client:dialog.clientWidth,visible:rect.top>0&&rect.bottom<=innerHeight}; })()`);

    assert(mobileChat.width===390 && mobileChat.scroll<=mobileChat.client && mobileChat.visible, 'Mobile chat input stays visible without horizontal overflow');

    await saveScreenshot(cdp, 'assistant-chat-mobile.png');

    await cdp.eval(`Array.from(document.querySelectorAll('dialog button')).find(b=>b.textContent.includes('How is the North-East progressing?')).click()`);

    await waitForCondition(cdp, `document.querySelector('[role="log"]').textContent.includes('Progress & schedule \u00b7 North-East')`, 'Mobile suggested question');

    await cdp.eval(`document.querySelector('dialog textarea').focus()`);

    await cdp.send('Input.dispatchKeyEvent', {type:'keyDown',key:'Enter',code:'Enter',windowsVirtualKeyCode:13,modifiers:8});

    await cdp.send('Input.dispatchKeyEvent', {type:'char',text:'\n',key:'Enter',code:'Enter',windowsVirtualKeyCode:13,modifiers:8});

    await cdp.send('Input.dispatchKeyEvent', {type:'keyUp',key:'Enter',code:'Enter',windowsVirtualKeyCode:13,modifiers:8});

    assert((await cdp.eval(`document.querySelectorAll('article[aria-label="Assistant reply"]').length`))===2, 'Shift+Enter does not send a chat message');

    await cdp.eval(`document.querySelector('button[aria-label="Close panel"]').click()`);

    console.log('PASS: Assistant chat has visible desktop/mobile inputs, Enter submission, contextual follow-ups, history, supported suggestions, unsupported guidance and failure/retry recovery.');

    await cdp.send('Emulation.setDeviceMetricsOverride', { width: 1440, height: 900, deviceScaleFactor: 1, mobile: false });

    console.log('PASS: Country national metrics, all sections, top programs, contextual AI, program/project/state details, North-East filter, refresh and mobile layout.');

    await cdp.navigate(`${BASE_URL}/secretary`);

    await waitForCondition(cdp, `Boolean(document.querySelector('#assistant-title'))`, 'Home after navigation');

    console.log('PASS: Home data, six modules, finance preview, demo answer, project brief, Escape, mobile layout/navigation and Country dashboard.');



    // 7. Refresh persists session

    await cdp.send("Page.reload");

    await sleep(500);

    await cdp.waitForPathname("/secretary");

    await cdp.waitForBody();

    assert(

      await cdp.eval(`Boolean(document.querySelector("[data-testid=secretary-home]"))`),

      "Session persisted on refresh"

    );

    console.log("PASS: Session persists on page refresh.");



    // 8. Authenticated redirects

    await cdp.navigate(`${BASE_URL}/login`);

    await cdp.waitForPathname("/secretary");

    await cdp.navigate(`${BASE_URL}/`);

    await cdp.waitForPathname("/secretary");

    await cdp.navigate(`${BASE_URL}/project-manager`);

    await cdp.waitForPathname("/secretary");

    console.log("PASS: Authenticated redirects (/login, /, /project-manager -> /secretary) verified.");



    // 9. Failed logout keeps session intact and surfaces warning alert

    let failLogout = true;

    const stopLogoutMock = cdp.on("Fetch.requestPaused", async (params) => {

      if (failLogout && params.request.url.includes("/api/auth/sign-out")) {

        await cdp.send("Fetch.fulfillRequest", {

          requestId: params.requestId,

          responseCode: 500,

          responseHeaders: [{ name: "Content-Type", value: "application/json" }],

          body: Buffer.from(JSON.stringify({ message: "Simulated server failure" })).toString("base64"),

        });

      } else {

        await cdp.send("Fetch.continueRequest", { requestId: params.requestId });

      }

    });

    await cdp.send("Fetch.enable", {

      patterns: [{ urlPattern: "*sign-out*" }],

    });



    await cdp.eval(

      `(document.querySelector('button[aria-label="Sign out"]') || Array.from(document.querySelectorAll('button')).find(b => b.textContent.includes('Sign out'))).click()`

    );

    await sleep(400);

    assert(

      (await cdp.eval("window.location.pathname")) === "/secretary",

      "Failed logout does not redirect away from /secretary"

    );

    const logoutErrorText = await cdp.eval(`document.querySelector('.ui-alert')?.textContent`);

    assert(

      Boolean(logoutErrorText && logoutErrorText.includes("Could not sign out cleanly")),

      `Expected failed logout alert, got: ${logoutErrorText}`

    );



    failLogout = false;

    await cdp.send("Fetch.disable");
    stopLogoutMock();

    console.log("PASS: Failed logout preserves workspace session and displays error alert.");



    // 10. Successful logout revokes session

    await cdp.eval(

      `(document.querySelector('button[aria-label="Sign out"]') || Array.from(document.querySelectorAll('button')).find(b => b.textContent.includes('Sign out'))).click()`

    );

    await cdp.waitForPathname("/login");

    await cdp.navigate(`${BASE_URL}/secretary`);

    await cdp.waitForPathname("/login");

    console.log("PASS: Logout revokes session and blocks protected pages.");



    // 11. Project Manager login & cross-role redirect

    await setInputValue("login-email", pmEmail);

    await setInputValue("login-password", pmPassword);

    await cdp.eval(`document.querySelector('button[type="submit"]').click()`);

    await cdp.waitForPathname("/project-manager");

    await cdp.waitForBody();

    const pmText = await cdp.eval("document.body.innerText");

    assert(pmText.includes("Road & Highway Project Monitor"), "Product name in header");

    assert(pmText.includes(pmName), "PM name in header");

    assert(pmText.includes("Project Manager"), "PM badge in header");

    await verifyManagerWorkspace({cdp,baseUrl:BASE_URL,assert,waitForCondition,saveScreenshot});



    await cdp.navigate(`${BASE_URL}/secretary`);

    await cdp.waitForPathname("/project-manager");

    await cdp.eval(

      `(document.querySelector('button[aria-label="Sign out"]') || Array.from(document.querySelectorAll('button')).find(b => b.textContent.includes('Sign out'))).click()`

    );

    await cdp.waitForPathname("/login");

    console.log("PASS: Project Manager login, workspace content, and cross-role redirect verified.");

  } finally {

    if (cdp) cdp.close();

    await cleanupProfileDir(chrome);

  }

}



main().catch((err) => {

  console.error("Browser verification failed:", err);

  process.exit(1);

});

