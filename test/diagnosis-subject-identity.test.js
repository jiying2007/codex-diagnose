'use strict';
const test=require('node:test');
const assert=require('node:assert/strict');
const http=require('node:http');
const {runDiagnosis}=require('../src/diagnose');
const {GitLabDiagnoseClient}=require('../src/gitlab');
const sha='a'.repeat(40),other='b'.repeat(40);
const row=(id=1,extra={})=>({id,status:'failed',name:'build',stage:'build',failure_reason:'runner_system_failure',project_id:7,pipeline:{id:9,sha,project_id:7},commit:{id:sha},...extra});
async function fixture(t){
 const requests=[];
 const state={pipeline:{id:9,sha,project_id:7},jobs:[row()],job:row(),trace:'runner system failure'};
 const server=http.createServer((req,res)=>{
  const path=new URL(req.url,'http://fixture.invalid').pathname;
  requests.push([req.method,path]);
  if(path.endsWith('/trace')){res.end(state.trace);return;}
  res.setHeader('content-type','application/json');
  if(path.endsWith('/pipelines/9'))res.end(JSON.stringify(state.pipeline));
  else if(path.endsWith('/pipelines/9/jobs')){res.setHeader('x-next-page','');res.end(JSON.stringify(state.jobs));}
  else if(path.endsWith('/jobs/1'))res.end(JSON.stringify(state.job));
  else if(path.endsWith('/diff')){res.setHeader('x-next-page','');res.end('[]');}
  else{res.statusCode=404;res.end('{}');}
 });
 await new Promise(resolve=>server.listen(0,'127.0.0.1',resolve));
 t.after(()=>new Promise(resolve=>{server.closeAllConnections();server.close(resolve);}));
 const previous=process.env.TEST_BOUND_DIAG_TOKEN;
 process.env.TEST_BOUND_DIAG_TOKEN='fixture';
 t.after(()=>{if(previous===undefined)delete process.env.TEST_BOUND_DIAG_TOKEN;else process.env.TEST_BOUND_DIAG_TOKEN=previous;});
 const client=new GitLabDiagnoseClient({baseUrl:'http://127.0.0.1:'+server.address().port,token:'fixture'});
 let calls=0;
 const run=extra=>runDiagnosis({project:'7',pipelineId:9,gitlabTokenEnv:'TEST_BOUND_DIAG_TOKEN',artifacts:[],...extra},{client,runCodexFn:async()=>{calls++;throw Error('unexpected model call');}});
 return{requests,state,run,calls:()=>calls};
}
test('native HTTP pipeline response must identify the exact requested pipeline and commit before enumeration',async t=>{
 const {requests,state,run,calls}=await fixture(t);
 for(const pipeline of [{id:10,sha},{id:9},{id:9,sha:'main'},{id:'9e0',sha},{id:[9],sha},{id:9,sha,project_id:8}]){
  state.pipeline=pipeline;requests.length=0;
  await assert.rejects(run({publish:true}),{code:'EGITLABIDENTITY'});
  assert.deepEqual(requests,[['GET','/api/v4/projects/7/pipelines/9']]);
 }
 assert.equal(calls(),0);
});
test('the complete failed-job set is bound before any trace, artifact, model or note action',async t=>{
 const {requests,state,run,calls}=await fixture(t);
 for(const jobs of [[row(),row()], [row(),row(2,{pipeline:{id:10,sha}})], [row(),row(2,{pipeline:{id:9,sha:other}})], [row(),row(2,{commit:{id:other}})], [row(),row(2,{pipeline:undefined})], [row(),row(2,{commit:undefined,pipeline:{id:9}})], [row(),row(2,{project_id:8})], [row(),row(2,{status:'success',pipeline:{id:10,sha}})], [row(),row('2e0')],[row(),row([2])]]){
  state.jobs=jobs;requests.length=0;
  await assert.rejects(run({publish:true,artifacts:[{kind:'junit',path:'report.xml'}]}),{code:'EGITLABIDENTITY'});
  assert.deepEqual(requests,[['GET','/api/v4/projects/7/pipelines/9'],['GET','/api/v4/projects/7/pipelines/9/jobs']]);
 }
 assert.equal(calls(),0);
});
test('native HTTP explicit job mismatch fails before evidence acquisition; exact job still uses zero-model runner diagnosis',async t=>{
 const {requests,state,run,calls}=await fixture(t);
 for(const job of [row(2),row(1,{pipeline:undefined}),row(1,{commit:{id:other}}),row(1,{project_id:8}),row(1,{commit:undefined,pipeline:{id:9}})]){
  state.job=job;requests.length=0;
  await assert.rejects(run({pipelineId:0,jobId:1,publish:true}),{code:'EGITLABIDENTITY'});
  assert.deepEqual(requests,[['GET','/api/v4/projects/7/jobs/1']]);
 }
 state.job=row();requests.length=0;
 const result=await run({pipelineId:0,jobId:1});
 assert.equal(result.execution.mode,'deterministic');
 assert.equal(result.evidence.subject.jobId,1);assert.equal(result.evidence.subject.pipelineId,9);assert.equal(result.evidence.subject.commitSha,sha);
 assert.equal(calls(),0);
 assert.deepEqual(requests.map(x=>x[1]),['/api/v4/projects/7/jobs/1','/api/v4/projects/7/jobs/1/trace','/api/v4/projects/7/repository/commits/'+sha+'/diff']);
});
test('native HTTP valid pipeline identities retain the deterministic path and exact failed set',async t=>{
 const {requests,state,run,calls}=await fixture(t);
 state.jobs=[row(2),row(1)];
 const result=await run({});
 assert.equal(result.execution.mode,'deterministic');assert.equal(result.evidence.subject.commitSha,sha);
 assert.deepEqual(result.evidence.failedJobs.map(x=>x.id).sort(),[1,2]);assert.equal(calls(),0);
 assert.deepEqual(requests.filter(x=>x[1].endsWith('/trace')).map(x=>x[1]),['/api/v4/projects/7/jobs/1/trace','/api/v4/projects/7/jobs/2/trace']);
});
