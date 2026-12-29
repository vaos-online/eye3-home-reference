const by=id=>document.getElementById(id);
const set=(id,text)=>{by(id).textContent=text;};
let mode=null, fixture='empty', active=false, epoch=0, history=[];
function activity(){
  by('activity').replaceChildren(...history.map(s=>{const li=document.createElement('li');li.textContent=s;return li;}));
  by('activity-empty').hidden=history.length!==0;
}
function unavailable(){
  set('mode','REFERENCE PREVIEW · LOCAL GATEWAY UNVERIFIED');
  set('source','—');set('health-label','Not verified');set('health','Local gateway did not respond successfully.');
  set('scope','Awaiting evidence');set('observation','No current observation verified');
  set('detail','Presence and risk are unknown.');set('answer','No Runtime answer is available.');
  by('controls').hidden=true;
}
function render(s){
  if (!s || !['synthetic','runtime-readonly'].includes(s.mode)||s.semanticAuthority!==false||s.actionAuthorized!==false) throw Error('Unqualified state');
  mode=s.mode;
  const synthetic=mode==='synthetic';
  by('controls').hidden=!synthetic;
  set('mode',synthetic?'SYNTHETIC FIXTURE ONLY · CAMERA OFF':'READ-ONLY RUNTIME · CAMERA NOT CONTROLLED');
  set('source',s.source);
  set('health-label',synthetic?'Not connected':s.health==='responded'?'HTTP responded':'Not verified');
  set('health',synthetic?'Local SDK validates fixture structure. No Runtime is connected.':s.health==='responded'?'SDK received a health response. Observation availability is separate.':'Runtime health has not been verified.');
  set('scope','Awaiting evidence');
  const fixtureValid=synthetic&&['empty','candidate'].includes(s.fixture)&&s.observation==='synthetic_fixture'&&s.candidateCount===(s.fixture==='candidate'?1:0);
  set('observation',fixtureValid?`${s.candidateCount} synthetic candidate${s.candidateCount===1?'':'s'}`:!synthetic&&s.observation==='matching_response_unqualified'?'Matching source response received':'No current observation verified');
  set('detail',fixtureValid?'Fixture structure accepted locally. Neither presence nor absence is established.':!synthetic&&s.observation==='matching_response_unqualified'?'Freshness, perception and semantic authority are unverified.':'Presence and risk are unknown.');
  set('answer',fixtureValid?'Fixture guidance: candidate counts do not establish presence, safety, memory or prediction.':'No fresh qualified evidence. No Runtime cognition or action is requested.');
}
async function refresh(record=false){
  if(active)return;
  active=true;const request=epoch;
  try {
    const query=mode==='synthetic'?'?fixture='+encodeURIComponent(fixture):'';
    const response=await fetch('/api/status'+query,{cache:'no-store',signal:AbortSignal.timeout(7000)});
    if(!response.ok)throw Error('HTTP failure');
    const state=await response.json();if(request!==epoch)return;
    render(state);
    if(record&&mode==='synthetic'){history.unshift('Synthetic scenario: '+fixture+' · no authority');history=history.slice(0,12);activity();}
  }catch{if(request===epoch)unavailable();}
  finally{active=false;if(request!==epoch)void refresh(true);}
}
by('fixture').addEventListener('change',e=>{fixture=e.target.value;epoch++;void refresh(true);});
by('clear').addEventListener('click',()=>{history=[];activity();});
void refresh();setInterval(()=>void refresh(),4000);
