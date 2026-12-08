import { describe,expect,it } from 'vitest';
import { validateReport,type ReportSubmission } from '../../src/shared/contracts/project-report';
const report:ReportSubmission={actualProgress:65,spendCr:120,forecastCr:200,blockerSeverity:'None',safetyHold:false,issue:'No blocking issue.',action:'',actionDueDate:null,completedDate:null,version:0,reportingDate:'2026-12-08',note:'Verified the reported site measurements.'};
describe('Shared project reporting validation',()=>{
  it('accepts zero spend, a safety hold and forecast costs above budget without allowing invalid numeric values',()=>{
    expect(validateReport({...report,spendCr:0,safetyHold:true}).data).not.toBeNull();
    for(const amount of [NaN,Infinity,-1,null,'120'])expect(validateReport({...report,spendCr:amount}).errors.spendCr).toBeDefined();
    expect(validateReport({...report,forecastCr:100}).errors.forecastCr).toBeDefined();
  });
  it('requires real completion dates at 100% progress and rejects dates after the reporting cut-off',()=>{
    expect(validateReport({...report,actualProgress:100}).errors.completedDate).toBeDefined();
    expect(validateReport({...report,actualProgress:100,completedDate:'2026-02-30'}).errors.completedDate).toBeDefined();
    expect(validateReport({...report,actualProgress:100,completedDate:'2026-12-09'}).errors.completedDate).toBeDefined();
    expect(validateReport({...report,actualProgress:100,completedDate:'2026-12-08'}).data).not.toBeNull();
    expect(validateReport({...report,completedDate:'2026-12-07'}).errors.completedDate).toBeDefined();
  });
  it('rejects missing ownership/version context and tampered baseline fields',()=>{
    for(const extra of [{version:-1},{version:1.5},{userId:'another-user'},{health:'On Track'},{budgetCr:1},{plannedProgress:90},{note:'short'}])expect(validateReport({...report,...extra}).data).toBeNull();
    expect(validateReport({...report,note:'   '+report.note+'  '}).data?.note).toBe(report.note);
  });
});
