import fs from 'node:fs';
import path from 'node:path';
import { afterAll, beforeAll, describe, expect, it } from 'vitest';
import { getPlatformProxy } from 'wrangler';
import { createApp } from '../../src/server';
import { createDb } from '../../src/server/db';
import { validateEnv, type AppEnv } from '../../src/server/config/env';
import { createAuth } from '../../src/server/modules/auth/auth';
import { seedProjectsIntoDb } from '../../scripts/seed-projects';
import { seedAssignmentsIntoDb } from '../../scripts/seed-assignments';
import type { ProjectReportResponse, ReportSubmission } from '../../src/shared/contracts/project-report';
import type { PortfolioResponse } from '../../src/shared/contracts/portfolio';

const ORIGIN='http://localhost:5173', TEMP=path.resolve('.wrangler/test-project-manager');
let proxy:Awaited<ReturnType<typeof getPlatformProxy<AppEnv>>>,env:AppEnv,app:ReturnType<typeof createApp>;
const cookies:Record<string,string>={},ids:Record<string,string>={};
async function request(url:string,who='pm',options:RequestInit={}) {
  const headers=new Headers(options.headers);if(cookies[who])headers.set('Cookie',cookies[who]);if(!headers.has('Origin'))headers.set('Origin',ORIGIN);
  return app.fetch(new Request(`${ORIGIN}${url}`,{...options,headers}),env);
}
async function getReport(id='PRJ-001') { const response=await request(`/api/project-manager/projects/${id}/report`);expect(response.status).toBe(200);return response.json() as Promise<ProjectReportResponse>; }
const submission=(report:ProjectReportResponse,extra:Partial<ReportSubmission>={}):ReportSubmission=>({...report.values,version:report.version,reportingDate:report.context.reportingDate,note:'Verified project reporting update for the review.',...extra});
const put=(body:unknown,id='PRJ-001',who='pm',headers:Record<string,string>={})=>request(`/api/project-manager/projects/${id}/report`,who,{method:'PUT',headers:{'Content-Type':'application/json',...headers},body:typeof body==='string'?body:JSON.stringify(body)});

describe('Assigned-project PM reporting and isolation',()=>{
  beforeAll(async()=>{
    fs.rmSync(TEMP,{recursive:true,force:true});process.env.XDG_CONFIG_HOME??=path.resolve('.wrangler/xdg');
    proxy=await getPlatformProxy<AppEnv>({persist:{path:TEMP}});env={...proxy.env,BETTER_AUTH_SECRET:'pm-test-secret-at-least-32-characters-long',BETTER_AUTH_URL:ORIGIN,APP_ENV:'development'};
    for(const file of fs.readdirSync('migrations').filter(f=>f.endsWith('.sql')).sort())for(const statement of fs.readFileSync(path.join('migrations',file),'utf8').split('--> statement-breakpoint').map(s=>s.trim()).filter(Boolean))await env.DB.prepare(statement).run();
    await seedProjectsIntoDb(createDb(env.DB));
    const auth=createAuth(validateEnv(env)),context=await auth.$context;
    for(const who of ['pm','other','empty','secretary']){
      const user=await context.internalAdapter.createUser({name:`Test ${who}`,email:`${who}@pm.example.test`,emailVerified:true,role:who==='secretary'?'secretary':'project_manager'},{method:'admin'});ids[who]=user.id;
      await context.internalAdapter.linkAccount({userId:user.id,providerId:'credential',accountId:user.id,password:await context.password.hash('Project-test-passphrase!')});
    }
    await seedAssignmentsIntoDb(env.DB,'pm@pm.example.test');
    await env.DB.prepare('UPDATE project_assignments SET user_id=? WHERE project_id=?').bind(ids.other,'PRJ-003').run();
    app=createApp();
    for(const who of ['pm','other','empty','secretary']){
      const response=await request('/api/auth/sign-in/email','none',{method:'POST',headers:{'Content-Type':'application/json'},body:JSON.stringify({email:`${who}@pm.example.test`,password:'Project-test-passphrase!'})});expect(response.status).toBe(200);
      cookies[who]=response.headers.get('set-cookie')!.match(/better-auth\.session_token=[^;]+/)![0];
    }
  },30000);
  afterAll(async()=>{if(proxy){let timer:ReturnType<typeof setTimeout>|undefined;await Promise.race([proxy.dispose(),new Promise(resolve=>{timer=setTimeout(resolve,3000);})]);if(timer)clearTimeout(timer);}});
  it('keeps all 40 projects assigned to individuals, is idempotent and preserves existing ownership',async()=>{
    const totals=await seedAssignmentsIntoDb(env.DB,'pm@pm.example.test');expect(totals?.projects).toBe(40);expect(totals?.testPmProjects).toBe(3);
    expect((await env.DB.prepare('SELECT user_id FROM project_assignments WHERE project_id=?').bind('PRJ-003').first<{user_id:string}>())?.user_id).toBe(ids.other);
    expect((await env.DB.prepare("SELECT COUNT(*) n FROM project_assignments a JOIN user u ON u.id=a.user_id WHERE u.role<>'project_manager'").first<{n:number}>())?.n).toBe(0);
  });
  it('authenticates every PM reporting endpoint and rejects the Secretary role on PM APIs',async()=>{
    for(const endpoint of ['/home','/portfolio','/country','/country/groups/state/GJ','/projects/PRJ-001','/projects/PRJ-001/report','/projects/PRJ-001/history','/assistant/priorities','/modules/finance']){
      expect((await request(`/api/project-manager${endpoint}`,'none')).status).toBe(401);
      expect((await request(`/api/project-manager${endpoint}`,'secretary')).status).toBe(403);
      const response=await request(`/api/project-manager${endpoint}`);expect(response.status).toBe(200);expect(response.headers.get('Cache-Control')).toContain('no-store');
    }
  });
  it('scopes projects, aggregates, directives, meetings and assistant source links to the authenticated owner',async()=>{
    const response=await request('/api/project-manager/portfolio');const report=await response.json() as PortfolioResponse;
    const allowed=['PRJ-001','PRJ-002','PRJ-011'];expect(report.projects.map(p=>p.id).sort()).toEqual(allowed);expect(report.metrics.projectCount).toBe(3);
    expect(report.directives.every(d=>d.project&&allowed.includes(d.project.id))).toBe(true);
    expect(report.meetings.flatMap(m=>m.projects).every(p=>allowed.includes(p.id))).toBe(true);
    expect(report.regions.map(r=>r.label)).toEqual(['West']);
    const answer=await(await request('/api/project-manager/assistant/priorities')).json() as {projects:Array<{id:string}>};expect(answer.projects.every(p=>allowed.includes(p.id))).toBe(true);
    for(const suffix of ['','/report','/history'])expect((await request(`/api/project-manager/projects/PRJ-003${suffix}`)).status).toBe(404);
    expect((await request('/api/project-manager/projects/PRJ-001','other')).status).toBe(404);
    expect((await request('/api/project-manager/country/groups/state/RJ')).status).toBe(404);
    const empty=await(await request('/api/project-manager/portfolio','empty')).json() as PortfolioResponse;expect(empty.projects).toEqual([]);expect(empty.meetings).toEqual([]);expect(empty.metrics.projectCount).toBe(0);
  });
  it('validates writes, origin, JSON, field bounds, baseline tampering and assignment ownership',async()=>{
    const report=await getReport(),base=submission(report);
    expect((await put(base,'PRJ-003')).status).toBe(404);expect((await put(base,'PRJ-001','other')).status).toBe(404);expect((await put(base,'PRJ-001','secretary')).status).toBe(403);expect((await put(base,'PRJ-001','none')).status).toBe(401);
    expect((await put(base,'PRJ-001','pm',{Origin:'https://untrusted.example'})).status).toBe(403);
    expect((await put(base,'PRJ-001','pm',{'Sec-Fetch-Site':'cross-site'})).status).toBe(403);
    expect((await put(base,'PRJ-001','pm',{'Content-Type':'text/plain'})).status).toBe(415);expect((await put('{')).status).toBe(400);
    for(const extra of [{actualProgress:-1},{actualProgress:101},{spendCr:-1},{forecastCr:0},{health:'On Track'},{budgetCr:1},{userId:ids.other},{completedDate:'2026-02-30'},{note:'short'}])expect((await put({...base,...extra})).status).toBe(400);
    expect((await put({...base,note:'x'.repeat(17000)})).status).toBe(413);
    expect((await put({...base,reportingDate:'2026-12-01'})).status).toBe(409);
    expect((await request('/api/project-manager/portfolio?userId=other')).status).toBe(400);
  });
  it('saves atomically, recalculates Secretary metrics and preserves previous reporting snapshots',async()=>{
    const current=await getReport();
    const previous=await env.DB.prepare('SELECT actual_progress_pct FROM road_project_snapshots WHERE project_id=? AND reporting_date=?').bind('PRJ-001','2026-12-01').first();
    const result=await put(submission(current,{actualProgress:10,issue:'Land access needs a revised recovery plan.'}));expect(result.status).toBe(200);
    const saved=await result.json() as ProjectReportResponse;expect(saved.version).toBe(current.version+1);expect(saved.project.actualProgress).toBe(10);expect(saved.project.health).toBe('At Risk');expect(saved.project.budgetCr).toBe(current.project.budgetCr);expect(saved.history[0].author).toBe('Test pm');expect(saved.history[0].before.actualProgress).toBe(current.values.actualProgress);
    expect(await env.DB.prepare('SELECT actual_progress_pct FROM road_project_snapshots WHERE project_id=? AND reporting_date=?').bind('PRJ-001','2026-12-01').first()).toEqual(previous);
    const national=await(await request('/api/secretary/portfolio','secretary')).json() as PortfolioResponse;expect(national.projects.find(p=>p.id==='PRJ-001')?.actualProgress).toBe(10);expect(national.metrics.projectCount).toBe(40);expect(national.metrics.atRisk).toBe(11);
    const history=await request('/api/secretary/projects/PRJ-001/history','secretary');expect(history.status).toBe(200);
    await expect(env.DB.prepare("UPDATE project_report_history SET note='tampered' WHERE project_id='PRJ-001'").run()).rejects.toThrow();
    await expect(env.DB.prepare("DELETE FROM project_report_history WHERE project_id='PRJ-001'").run()).rejects.toThrow();
  });
  it('rejects stale and simultaneous edits without losing an audit record or overwriting a newer report',async()=>{
    const current=await getReport(),body=submission(current,{actualProgress:12});
    const responses=await Promise.all([put(body),put({...body,actualProgress:13})]);expect(responses.map(r=>r.status).sort()).toEqual([200,409]);
    const latest=await getReport();expect(latest.version).toBe(current.version+1);expect(latest.history).toHaveLength(current.history.length+1);
    expect((await put(body)).status).toBe(409);
  });
  it('records completion in the current snapshot and revokes access immediately after reassignment',async()=>{
    const current=await getReport();const result=await put(submission(current,{actualProgress:100,completedDate:current.context.reportingDate}));expect(result.status).toBe(200);
    const saved=await result.json() as ProjectReportResponse;expect(saved.project.completedDate).toBe(current.context.reportingDate);
    expect((await env.DB.prepare('SELECT completed_on FROM road_snapshot_metrics WHERE project_id=? AND reporting_date=?').bind('PRJ-001','2026-12-01').first<{completed_on:string|null}>())?.completed_on).toBeNull();
    await env.DB.prepare('UPDATE project_assignments SET user_id=? WHERE project_id=?').bind(ids.other,'PRJ-001').run();
    expect((await request('/api/project-manager/projects/PRJ-001/report')).status).toBe(404);expect((await put(submission(saved))).status).toBe(404);
  });
});
