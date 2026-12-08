export async function verifyManagerWorkspace({cdp,baseUrl,assert,waitForCondition,saveScreenshot}) {
  await waitForCondition(cdp,`Boolean(document.querySelector('[data-testid="manager-dashboard"] h2'))`,'PM dashboard');
  const portfolio=await cdp.eval(`fetch('/api/project-manager/portfolio').then(r=>r.json())`);
  assert(portfolio.projects.length===3,'Existing PM sees its three assigned projects');
  assert((await cdp.eval(`fetch('/api/project-manager/projects/PRJ-003').then(r=>r.status)`))===404,'PM cannot read another manager project');
  const expectedActions=portfolio.projects.filter(project=>project.health!=='On Track').slice(0,3).map(project=>project.id);
  const actualActions=await cdp.eval(`Array.from(document.querySelectorAll('[data-action-project]')).map(row=>row.dataset.actionProject)`);
  assert(JSON.stringify(actualActions)===JSON.stringify(expectedActions),'Dashboard contains at most three At Risk/To Watch projects, ordered by priority');
  assert(!(await cdp.eval(`document.querySelector('[data-testid="manager-dashboard"]').textContent.includes('Your assigned projects')`)),'Dashboard no longer repeats the full assigned-project register');
  const summaryBounds=await cdp.eval(`document.querySelector('[data-testid="manager-action-summary"]').getBoundingClientRect().height`);
  assert(summaryBounds<540,'Dashboard action summary is compact');
  await saveScreenshot(cdp,'manager-dashboard-desktop.png');
  for(const [path,probe] of [['projects','[aria-label="Project register table"]'],['country','#country-health'],['programs','[aria-label="Program comparison table"]'],['regions','button[aria-label^="Explore state"]'],['finance','[aria-label="Financial register table"]'],['meetings','[aria-label="Meeting schedule"]']]) {
    await cdp.eval(`document.querySelector('nav a[href="/project-manager/${path}"]').click()`);
    await waitForCondition(cdp,`Boolean(document.querySelector(${JSON.stringify(probe)}))`,`PM ${path}`);
    assert((await cdp.eval(`document.querySelector('nav a[aria-current="page"]').getAttribute('href')`))===`/project-manager/${path}`,'PM navigation stays in its own workspace');
    assert((await cdp.eval(`fetch('/api/secretary/portfolio').then(r=>r.status)`))===403,'Secretary API remains inaccessible to PM');
    if(path==='country') {
      await saveScreenshot(cdp,'manager-portfolio-desktop.png');
      const cards=await cdp.eval(`Array.from(document.querySelectorAll('section[aria-labelledby^="country-section-"]')).map(card=>{const r=card.getBoundingClientRect();return {top:r.top,bottom:r.bottom,width:r.width,height:r.height};})`);
      assert(cards.length===3 && cards.every(card=>Math.abs(card.width-cards[0].width)<2 && Math.abs(card.top-cards[0].top)<2 && Math.abs(card.bottom-cards[0].bottom)<2),'PM portfolio cards have equal widths and aligned headers/footers: '+JSON.stringify(cards));
      assert(!(await cdp.eval(`Boolean(document.querySelector('button[aria-label="Open North-East performance"]'))`)),'PM portfolio hides North-East focus when no assigned projects are there');
      assert((await cdp.eval(`document.querySelectorAll('button[aria-label^="Open category"]').length`))===portfolio.categories.filter(group=>group.metrics.projectCount>0).length,'PM flagship overview contains only assigned categories');
    }
    if(path==='projects') {
      assert((await cdp.eval(`document.querySelectorAll('[aria-label="Project register table"] tbody tr').length`))===portfolio.projects.length,'Shared project register is scoped');
      await saveScreenshot(cdp,'manager-projects-desktop.png');
    }
  }
  await cdp.navigate(`${baseUrl}/project-manager/projects/PRJ-001/update`);
  await waitForCondition(cdp,`Boolean(document.querySelector('#report-note'))`,'PM project update form');
  const initial=await cdp.eval(`fetch('/api/project-manager/projects/PRJ-001/report').then(r=>r.json())`);
  assert((await cdp.eval(`document.querySelector('nav a[aria-current="page"]').getAttribute('href')`))==='/project-manager/projects','Project update stays in the My Projects navigation section');
  await saveScreenshot(cdp,'manager-update-desktop.png');
  await cdp.eval(`document.querySelector('button[type="submit"]').click()`);
  await waitForCondition(cdp,`Boolean(document.querySelector('#error-note'))`,'Update requires an explanatory note');
  async function note(text) {
    await cdp.eval(`(() => {const field=document.querySelector('#report-note');Object.getOwnPropertyDescriptor(HTMLTextAreaElement.prototype,'value').set.call(field,${JSON.stringify(text)});field.dispatchEvent(new Event('input',{bubbles:true}));})()`);
  }
  // Backend persistence is tested against isolated D1. These browser replies exercise
  // UI save/error states without adding artificial audit records to the user's data.
  let mode='error';
  const stop=cdp.on('Fetch.requestPaused',async params=>{
    if(params.request.method!=='PUT') {await cdp.send('Fetch.continueRequest',{requestId:params.requestId});return;}
    const payload=mode==='error'?{error:{code:'TEST_FAILURE',message:'The report could not be saved. Please try again.'}}:mode==='conflict'?{error:{code:'REPORT_CONFLICT',message:'This report changed. Reload the latest values before saving.'}}:{...initial,version:initial.version+1,history:[{id:'browser-only',reportingDate:initial.context.reportingDate,version:initial.version+1,author:'Demo Project Manager',submittedAt:new Date().toISOString(),note:'Browser-only report confirmation',before:initial.values,after:initial.values},...initial.history]};
    await cdp.send('Fetch.fulfillRequest',{requestId:params.requestId,responseCode:mode==='error'?500:mode==='conflict'?409:200,responseHeaders:[{name:'Content-Type',value:'application/json'}],body:Buffer.from(JSON.stringify(payload)).toString('base64')});
  });
  await cdp.send('Fetch.enable',{patterns:[{urlPattern:'*api/project-manager/projects/*/report',requestStage:'Request'}]});
  try {
    await note('Checked the delivery figures for the next reporting review.');
    await cdp.eval(`document.querySelector('button[type="submit"]').click()`);
    await waitForCondition(cdp,`document.querySelector('[role="alert"]')?.textContent.includes('could not be saved')`,'Save failure feedback');
    assert((await cdp.eval(`document.querySelector('#report-note').value`)).includes('Checked the delivery'),'Failed save preserves the draft');
    mode='success';
    await cdp.eval(`document.querySelector('button[type="submit"]').click()`);
    await waitForCondition(cdp,`document.querySelector('[role="status"]')?.textContent.includes('Report saved')`,'Successful save feedback');
    assert((await cdp.eval(`document.querySelector('#report-note').value`))==='','Saved note is cleared for the next report');
    mode='conflict';await note('A second reporting update to exercise conflict recovery.');
    await cdp.eval(`document.querySelector('button[type="submit"]').click()`);
    await waitForCondition(cdp,`Array.from(document.querySelectorAll('button')).some(b=>b.textContent==='Reload latest values')`,'Stale report feedback');
    assert(await cdp.eval(`document.querySelector('button[type="submit"]').disabled`),'Conflict blocks overwriting a newer report');
    await cdp.eval(`Array.from(document.querySelectorAll('button')).find(b=>b.textContent==='Reload latest values').click()`);
    await waitForCondition(cdp,`!document.querySelector('[role="alert"]') && document.querySelector('#report-note').value===''`,'Reload current report');
  } finally { await cdp.send('Fetch.disable');stop(); }
  const after=await cdp.eval(`fetch('/api/project-manager/projects/PRJ-001/report').then(r=>r.json())`);
  assert(after.version===initial.version && after.history.length===initial.history.length,'Browser checks leave real reports and audit records unchanged');
  await cdp.send('Emulation.setDeviceMetricsOverride',{width:390,height:844,deviceScaleFactor:1,mobile:true});
  assert(await cdp.eval(`innerWidth===390&&document.documentElement.scrollWidth<=390`),'PM update form fits 390px');
  await saveScreenshot(cdp,'manager-update-mobile.png');await saveScreenshot(cdp,'manager-update-mobile-full.png');
  await cdp.navigate(`${baseUrl}/project-manager`);
  await waitForCondition(cdp,`Boolean(document.querySelector('[data-testid="manager-dashboard"] h2'))`,'Mobile PM dashboard');
  assert(await cdp.eval(`innerWidth===390&&document.documentElement.scrollWidth<=390`),'PM dashboard fits mobile');
  await saveScreenshot(cdp,'manager-dashboard-mobile.png');
  await cdp.navigate(`${baseUrl}/project-manager/country`);
  await waitForCondition(cdp,`Boolean(document.querySelector('#country-health'))`,'Mobile PM portfolio');
  assert(await cdp.eval(`innerWidth===390&&document.documentElement.scrollWidth<=390`),'Compact PM portfolio fits mobile');
  await saveScreenshot(cdp,'manager-portfolio-mobile-full.png');

  await cdp.send('Emulation.setDeviceMetricsOverride',{width:1440,height:900,deviceScaleFactor:1,mobile:false});
  console.log('PASS: PM dashboard and shared pages, scoped project register, report validation, failure/success/conflict states, draft preservation and mobile layouts.');
}
