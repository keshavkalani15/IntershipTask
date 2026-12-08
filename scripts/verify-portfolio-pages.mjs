export async function verifyPortfolioPages({ cdp, baseUrl, assert, waitForCondition, saveScreenshot }) {
  const report = await cdp.eval(`fetch('/api/secretary/portfolio').then(r=>r.json())`);
  assert(report.projects.length > 0, 'Full portfolio API supplies projects');
  const pages = [
    { id: 'programs', title: 'Flagship Programs', probe: '[aria-label="Program comparison table"] tbody tr' },
    { id: 'regions', title: 'Regional View', probe: 'button[aria-label^="Explore state"]' },
    { id: 'projects', title: 'Projects', probe: '[aria-label="Project register table"] tbody tr' },
    { id: 'finance', title: 'Finance', probe: '[aria-label="Financial register table"] tbody tr' },
    { id: 'meetings', title: 'Meetings & Directives', probe: '[aria-label="Directive register table"] tbody tr' },
  ];
  async function open(page, mobile = false) {
    if (mobile) await cdp.eval(`document.querySelector('button[aria-label="Open navigation"]').click()`);
    await cdp.eval(`document.querySelector('nav a[href="/secretary/${page.id}"]').click()`);
    await waitForCondition(cdp, `Boolean(document.querySelector(${JSON.stringify(page.probe)}))`, `${page.title} content`);
    assert((await cdp.eval(`window.location.pathname`)) === `/secretary/${page.id}`, `${page.title} is a full page`);
    assert((await cdp.eval(`document.querySelectorAll('nav a[aria-current="page"]').length`)) === 1, 'Exactly one active navigation item');
    assert((await cdp.eval(`document.querySelector('nav a[aria-current="page"]').textContent`)) === page.title, 'Sidebar active state follows the route');
    assert(!(await cdp.eval(`Boolean(document.querySelector('dialog[open]'))`)), 'Sidebar navigation opens a page without a modal');
  }
  const search = async value => {
    await cdp.eval(`(() => { const field=document.querySelector('main input[type="search"]'); Object.getOwnPropertyDescriptor(HTMLInputElement.prototype,'value').set.call(field,${JSON.stringify(value)}); field.dispatchEvent(new Event('input',{bubbles:true})); })()`);
  };
  const clickIn = (label, text) => cdp.eval(`Array.from(document.querySelectorAll('[aria-label="${label}"] button')).find(b=>b.textContent.startsWith(${JSON.stringify(text)})).click()`);
  const back = async title => {
    await cdp.eval(`document.querySelector('button[aria-label=${JSON.stringify(`Back to ${title}`)}]').click()`);
    await waitForCondition(cdp, `!document.querySelector('dialog[open]')`, `Back to ${title}`);
  };

  for (const page of pages) {
    await open(page);
    await saveScreenshot(cdp, `${page.id}-page-desktop.png`);
    await saveScreenshot(cdp, `${page.id}-page-full.png`);
    if (page.id === 'programs') {
      assert((await cdp.eval(`document.querySelectorAll('[aria-label="Program comparison table"] tbody tr').length`)) === report.programs.length, 'All programs appear');
      const badges = await cdp.eval(`Array.from(document.querySelectorAll('button[aria-label^="Explore"]')).map(button=>{const badge=button.firstElementChild.lastElementChild;return {width:badge.getBoundingClientRect().width,height:badge.getBoundingClientRect().height};})`);
      assert(badges.length===3 && badges.every(badge=>badge.width>40 && badge.height<35), 'All three category health badges keep their compact layout');

      await clickIn('Portfolio grouping', 'Schemes');
      await waitForCondition(cdp, `document.querySelectorAll('[aria-label="Program comparison table"] tbody tr').length===${report.schemes.length}`, 'Scheme directory');
      const scheme = report.schemes[0];
      await cdp.eval(`Array.from(document.querySelectorAll('button')).find(b=>b.getAttribute('aria-label')===${JSON.stringify(`Open scheme ${scheme.label}`)}).click()`);
      await waitForCondition(cdp, `document.querySelector('[data-panel-view]:not([hidden]) h3')?.textContent===${JSON.stringify(scheme.label)}`, 'Scheme detail');
      await back(page.title);
      assert(await cdp.eval(`Array.from(document.querySelectorAll('[aria-label="Portfolio grouping"] button')).find(b=>b.getAttribute('aria-pressed')==='true').textContent.startsWith('Schemes')`), 'Back preserves selected scheme tab');
      await search('nonexistent-program');
      await waitForCondition(cdp, `document.querySelector('main').textContent.includes('No matching records')`, 'Empty program search');
    }
    if (page.id === 'regions') {
      await search('Assam');
      await waitForCondition(cdp, `document.querySelectorAll('button[aria-label^="Explore state"]').length===1`, 'State search');
      await cdp.eval(`document.querySelector('button[aria-label="Explore state Assam"]').click()`);
      await waitForCondition(cdp, `document.querySelector('[data-panel-view]:not([hidden]) h3')?.textContent==='Assam'`, 'Regional state detail');
      await back(page.title);
      assert((await cdp.eval(`document.querySelector('main input[type="search"]').value`)) === 'Assam', 'Back preserves state search');
      await search('');
      await cdp.eval(`Array.from(document.querySelectorAll('button[aria-pressed]')).find(b=>b.querySelector('strong')?.textContent==='North-East').click()`);
      await waitForCondition(cdp, `document.querySelectorAll('button[aria-label^="Explore state"]').length===${report.states.filter(s=>s.isNorthEast).length}`, 'North-East state filter');
    }
    if (page.id === 'projects') {
      await clickIn('Project health filters', 'At Risk');
      await search('PRJ-027');
      await waitForCondition(cdp, `document.querySelectorAll('[aria-label="Project register table"] tbody tr').length===1`, 'Project ID search');
      await cdp.eval(`document.querySelector('button[aria-label="Open project PRJ-027"]').click()`);
      await waitForCondition(cdp, `document.querySelector('[data-panel-view]:not([hidden])')?.textContent.includes('SAFETY HOLD')`, 'Project register decision brief');
      await back(page.title);
      assert((await cdp.eval(`document.querySelector('main input[type="search"]').value`)) === 'PRJ-027', 'Back preserves project filters');
      await search('nonexistent-project');
      await waitForCondition(cdp, `document.querySelector('main').textContent.includes('No matching records')`, 'Empty project search');
      await cdp.eval(`Array.from(document.querySelectorAll('main button')).find(b=>b.textContent==='Reset filters').click()`);
      await waitForCondition(cdp, `Boolean(document.querySelector('button[aria-label="Next page"]:not(:disabled)'))`, 'Reset register filters');
      await cdp.eval(`document.querySelector('button[aria-label="Next page"]').click()`);
      await waitForCondition(cdp, `document.querySelector('main').textContent.includes('Page 2 of 4')`, 'Project pagination');
    }
    if (page.id === 'finance') {
      await clickIn('Financial exposure filter', 'Actual overspend');
      const expected = report.projects.filter(p=>p.spendCr>p.budgetCr).length;
      await waitForCondition(cdp, `document.querySelectorAll('[aria-label="Financial register table"] tbody tr').length===${expected}`, 'Actual overspend filter');
      await cdp.eval(`document.querySelector('[aria-label="Financial register table"] button[aria-label^="Open project"]').click()`);
      await waitForCondition(cdp, `document.querySelector('[data-panel-view]:not([hidden])')?.textContent.includes('Why this health status?')`, 'Finance project detail');
      await back(page.title);
      assert((await cdp.eval(`document.querySelectorAll('[aria-label="Financial register table"] tbody tr').length`)) === expected, 'Finance selection survives Back');
    }
    if (page.id === 'meetings') {
      const selected = report.meetings.find(m=>m.title.includes('North-East'));
      await cdp.eval(`Array.from(document.querySelectorAll('[aria-label="Meeting schedule"] button')).find(b=>b.querySelector('h3').textContent===${JSON.stringify(selected.title)}).click()`);
      await waitForCondition(cdp, `document.querySelector('[aria-label="Selected meeting agenda"] h2').textContent===${JSON.stringify(selected.title)}`, 'Selected meeting agenda');
      assert((await cdp.eval(`document.querySelectorAll('[aria-label="Selected meeting agenda"] button[aria-label^="Open project"]').length`)) === selected.projects.length, 'Meeting project links match D1');
      await cdp.eval(`document.querySelector('[aria-label="Selected meeting agenda"] button[aria-label^="Open project"]').click()`);
      await waitForCondition(cdp, `document.querySelector('[data-panel-view]:not([hidden])')?.textContent.includes('Why this health status?')`, 'Meeting linked project');
      await back(page.title);
      assert((await cdp.eval(`document.querySelector('[aria-label="Selected meeting agenda"] h2').textContent`)) === selected.title, 'Meeting selection survives Back');
      await clickIn('Directive status', 'Overdue');
      await waitForCondition(cdp, `document.querySelectorAll('[aria-label="Directive register table"] tbody tr').length===${report.directives.filter(d=>d.overdueDays>0).length}`, 'Overdue directive filter');
      assert(await cdp.eval(`Array.from(document.querySelectorAll('[aria-label="Directive register table"] tbody tr')).every(row=>row.textContent.includes('days overdue'))`), 'Closed directives are excluded from overdue results');
      await clickIn('Meeting status', 'Completed');
      await waitForCondition(cdp, `document.querySelectorAll('[aria-label="Meeting schedule"] button').length===${report.meetings.filter(m=>m.status==='Completed').length}`, 'Completed meeting filter');
    }
    console.log(`PASS: ${page.title} full page, connected navigation and interactive filters/drilldowns.`);
  }

  await cdp.send('Emulation.setDeviceMetricsOverride', { width:390,height:844,deviceScaleFactor:1,mobile:true });
  for (const page of pages) {
    await open(page, true);
    const width = await cdp.eval(`({inner:innerWidth,scroll:document.documentElement.scrollWidth,client:document.documentElement.clientWidth,menu:document.querySelector('button[aria-label="Open navigation"]').getAttribute('aria-expanded')})`);
    assert(width.inner === 390 && width.scroll <= 390 && width.menu === 'false', `${page.title} stays within 390px and closes mobile navigation: ${JSON.stringify(width)}`);
    await saveScreenshot(cdp, `${page.id}-page-mobile.png`);
    if (page.id === 'finance' || page.id === 'meetings') await saveScreenshot(cdp, `${page.id}-page-mobile-full.png`);
  }
  console.log('PASS: All five pages at 390px with working mobile navigation and zero page overflow.');
  await cdp.send('Emulation.setDeviceMetricsOverride', { width:1440,height:900,deviceScaleFactor:1,mobile:false });
  await cdp.navigate(`${baseUrl}/secretary`);
  await waitForCondition(cdp, `Boolean(document.querySelector('#assistant-title'))`, 'Home after full-page verification');
}
