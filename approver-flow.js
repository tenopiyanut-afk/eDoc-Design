const AF_STORAGE_KEY = 'edoc-approver-flow-mockup-v1';
const AF_BINDING_NONE = 'No Approval Required';
const afClone = value => JSON.parse(JSON.stringify(value));
const afEscape = value => String(value ?? '').replace(/[&<>"']/g, char => ({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[char]));
const afId = () => `af-${Date.now()}-${Math.random().toString(36).slice(2,8)}`;
const afToday = () => new Intl.DateTimeFormat('en-GB',{day:'2-digit',month:'short',year:'numeric'}).format(new Date());
const afDateTime = () => new Intl.DateTimeFormat('en-GB',{day:'2-digit',month:'short',year:'numeric',hour:'2-digit',minute:'2-digit'}).format(new Date());
const AF_USERS = ['Alex Chen','Mina Patel','Niran S.'];
const AF_ROLES = ['Project Manager','Finance Reviewer','Procurement Reviewer','Department Head','Legal Reviewer'];
const AF_DEPARTMENTS = ['Finance','Procurement','Operations','Human Resources'];
const AF_STANDARD_FIELDS = {
  Project:['Project type','Project budget','Department'],
  Document:['Document type','Requested amount','Department','Expiry date'],
  'Input parameter':[]
};
const AF_RULES = ['All','Any one','At least N'];

function afCondition(source='Project',field='Project budget',value='100000') {
  return {id:afId(),source,field,dataType:'Number',operator:'greater than',value};
}
function afApprover(sourceType='Role',reference='Project Manager') {
  return {id:afId(),sourceType,reference,department:'Finance'};
}
function afStep(name='Approval step',approver=afApprover()) {
  return {id:afId(),name,approvalRule:'All',threshold:1,approvers:[approver],conditionLogic:'AND',conditions:[]};
}
function afGroup(name='Sequential approvals',mode='Sequential',steps=[afStep()]) {
  return {id:afId(),name,mode,completionRule:'All',threshold:1,steps};
}
function afRoute(name='Default route',isDefault=true,conditions=[],groups=[afGroup()]) {
  return {id:afId(),name,isDefault,conditionLogic:'AND',conditions,groups};
}
function afDefinition(name='') {
  return {name,description:'',routes:[afRoute('Default route',true,[],[afGroup('Sequential approvals','Sequential',[afStep('Manager review',afApprover('Role','Project Manager'))])])]};
}
function afSampleDefinition(name,route) { return {name,description:'Illustrative sample flow. Replace the sample approvers and conditions with approved organization rules.',routes:[route]}; }
function afSamples() {
  const seq=afSampleDefinition('Sample · Sequential review',afRoute('Default route',true,[],[afGroup('Sequential review','Sequential',[afStep('Project manager review',afApprover('Role','Project Manager')),afStep('Finance review',afApprover('Role','Finance Reviewer'))])]));
  const parallel=afSampleDefinition('Sample · Parallel review',afRoute('Default route',true,[],[afGroup('Parallel review','Parallel',[afStep('Finance review',afApprover('Role','Finance Reviewer')),afStep('Procurement review',afApprover('Role','Procurement Reviewer'))])]));
  const conditional=afSampleDefinition('Sample · Conditional routing',afRoute('Above ฿100,000',false,[afCondition('Project','Project budget','100000')],[afGroup('High-value approvals','Sequential',[afStep('Department head review',afApprover('Role','Department Head')),afStep('Finance review',afApprover('Role','Finance Reviewer'))])]));
  conditional.routes.push(afRoute('Default route',true,[],[afGroup('Standard approvals','Sequential',[afStep('Project manager review',afApprover('Role','Project Manager'))])]));
  return [seq,parallel,conditional].map((definition,index)=>({id:`AF-SAMPLE-${index+1}`,name:definition.name,isSample:true,archived:false,suspended:false,published:[{version:1,status:'Published',definition,updated:'07 Dec 2026',by:'Sample data'}],draft:null,updated:'07 Dec 2026',by:'Sample data',history:[{action:'Published sample v1',by:'Sample data',at:'07 Dec 2026'}]}));
}
function afNormalizeDefinition(source) {
  const d=afClone(source||afDefinition());
  d.name=String(d.name||'');d.description=String(d.description||'');d.routes=Array.isArray(d.routes)?d.routes:[];
  const normalizeCondition=c=>({...c,id:c.id||afId(),source:c.source||'Project',field:c.field||'',dataType:c.dataType||'Text',operator:c.operator||'equals',value:c.value??''});
  const normalizeApprover=a=>({...a,id:a.id||afId(),sourceType:a.sourceType||'Role',reference:a.reference||'',department:a.department||'',committeeMode:a.committeeMode||'Existing committee',position:a.position||'',weight:Number(a.weight)||1});
  d.routes=d.routes.map(route=>({
    ...route,
    id:route.id||afId(),
    name:String(route.name||'Approval route'),
    isDefault:!!route.isDefault,
    conditionLogic:route.conditionLogic==='OR'?'OR':'AND',
    conditions:Array.isArray(route.conditions)?route.conditions.map(normalizeCondition):[],
    groups:Array.isArray(route.groups)?route.groups.map(group=>({
      ...group,
      id:group.id||afId(),
      name:String(group.name||'Approval group'),
      mode:group.mode==='Parallel'?'Parallel':'Sequential',
      completionRule:group.completionRule==='Any'?'Any one':group.completionRule==='Count'?'At least N':group.completionRule||'All',
      threshold:Number(group.threshold)||1,
      steps:Array.isArray(group.steps)?group.steps.map(step=>({
        ...step,
        id:step.id||afId(),
        name:String(step.name||'Approval step'),
        approvalRule:step.approvalRule==='Any'?'Any one':step.approvalRule==='Count'?'At least N':step.approvalRule||'All',
        threshold:Number(step.threshold)||1,
        conditionLogic:step.conditionLogic==='OR'?'OR':'AND',
        conditions:Array.isArray(step.conditions)?step.conditions.map(normalizeCondition):[],
        approvers:Array.isArray(step.approvers)?step.approvers.map(normalizeApprover):[]
      })):[]
    })):[]
  }));
  return d;
}
function afLoad() {
  try {
    const saved=JSON.parse(localStorage.getItem(AF_STORAGE_KEY));
    if(Array.isArray(saved?.flows)) return saved.flows.map(flow=>({...flow,published:Array.isArray(flow.published)?flow.published.map(version=>({...version,definition:afNormalizeDefinition(version.definition)})):[],history:Array.isArray(flow.history)?flow.history:[],draft:flow.draft?afNormalizeDefinition(flow.draft):null}));
  } catch {}
  const flows=afSamples();
  try{localStorage.setItem(AF_STORAGE_KEY,JSON.stringify({flows}));}catch{}
  return flows;
}
let afFlows=afLoad();
const afState={screen:'catalog',filter:'All',search:'',page:1,pageSize:10,currentId:null,definition:null,activeRouteId:null,selectedStepId:null,selectedGroupId:null,selectedRouteId:null,selectedDiagramId:null,view:'diagram',readOnly:false,zoom:1,diagramGraph:null,diagramDrag:null,suppressDiagramClick:false,validation:null,simulation:null,simulationValues:{},modal:null};
function afPersist(){try{localStorage.setItem(AF_STORAGE_KEY,JSON.stringify({flows:afFlows}));}catch{}}
function afToast(message){if(typeof toast==='function')toast(message);}
function afFind(id){return afFlows.find(flow=>flow.id===id);}
function afLatest(flow){return flow?.published?.slice().sort((a,b)=>b.version-a.version)[0]||null;}
function afFlowStatus(flow){if(flow.archived)return 'Archived';if(flow.suspended)return 'Suspended';if(flow.draft)return 'Draft';return flow.published?.length?'Published':'Draft';}
function afStatusBadge(status){const tone=status==='Published'?'active':status==='Draft'?'draft':status==='Suspended'?'inactive':'archived';return `<span class="af-status ${tone}"><i></i>${afEscape(status)}</span>`;}
function afDefinitionOf(flow){return flow?.draft||afLatest(flow)?.definition||null;}
function afReferenceCount(flow){
  try{
    const docs=JSON.parse(localStorage.getItem('edoc-document-core-mockup-v1'))||[];
    const bindings=new Set((flow.published||[]).map(v=>`${flow.id}@${v.version}`));
    return docs.reduce((sum,doc)=>sum+(doc.versions||[]).filter(version=>bindings.has(version.approverFlow)||String(version.approverFlow||'').startsWith(flow.name+' · v')).length,0);
  }catch{return 0;}
}
function afPattern(definition){
  if(!definition)return '—';
  const routes=definition.routes||[],modes=routes.flatMap(route=>route.groups||[]).map(group=>group.mode);
  const conditional=routes.some(route=>!route.isDefault||route.conditions?.length)||(routes.some(route=>(route.groups||[]).some(group=>group.steps?.some(step=>step.conditions?.length))));
  const mode=modes.includes('Parallel')&&modes.includes('Sequential')?'Sequential + parallel':modes.includes('Parallel')?'Parallel approval':'Sequential approval';
  return conditional?`${mode} · Conditional`:mode;
}
function afVersionLabel(flow){const latest=afLatest(flow);return latest?`v${latest.version}${flow.draft?' · Draft in progress':''}`:flow.draft?'Draft · unpublished':'—';}
function afRecordHistory(flow,action){flow.history=flow.history||[];flow.history.unshift({action,by:'Admin User',at:afDateTime()});flow.updated=afToday();flow.by='Admin User';}
function afPageHeader(title,subtitle,action=''){return CatalogComponents.pageHeader({title,subtitle,action});}
function afPageFooter(total,start,end,pageCount){return CatalogComponents.pagination({total,itemLabel:'approver flows',rangeStart:start,rangeEnd:end,page:afState.page,pageCount,pageSize:afState.pageSize,pageSizes:[10,25,50,100],selectId:'af-page-size',selectLabel:'Approver flows per page',pageAttribute:'af-page',extraClass:'af-table-footer'});}
function afRenderCatalog(){
  afState.screen='catalog';afState.currentId=null;afState.definition=null;
  document.body.classList.remove('catalog-view','field-view','layout-view','workflow-view');document.body.classList.add('af-view');
  const visible=afFlows.filter(flow=>afState.filter==='Archived'?flow.archived:!flow.archived&&(afState.filter==='All'||afFlowStatus(flow)===afState.filter)).filter(flow=>`${flow.name} ${afPattern(afDefinitionOf(flow))} ${flow.id}`.toLowerCase().includes(afState.search.toLowerCase())).sort((a,b)=>a.name.localeCompare(b.name));
  const pageCount=Math.max(1,Math.ceil(visible.length/afState.pageSize));afState.page=Math.min(afState.page,pageCount);
  const start=visible.length?(afState.page-1)*afState.pageSize+1:0,end=Math.min(afState.page*afState.pageSize,visible.length),items=visible.slice((afState.page-1)*afState.pageSize,afState.page*afState.pageSize);
  const counts={All:afFlows.filter(f=>!f.archived).length,Draft:afFlows.filter(f=>!f.archived&&afFlowStatus(f)==='Draft').length,Published:afFlows.filter(f=>!f.archived&&afFlowStatus(f)==='Published').length,Suspended:afFlows.filter(f=>!f.archived&&afFlowStatus(f)==='Suspended').length,Archived:afFlows.filter(f=>f.archived).length};
  const tabs=['All','Draft','Published','Suspended','Archived'].map(label=>({label,count:counts[label]}));
  const toolbar=CatalogComponents.toolbar({tabs,selected:afState.filter,filterAttribute:'af-filter',tabLabel:'Approver flow status',searchId:'af-search',searchLabel:'Search approver flows',placeholder:'Search approver flows',value:afState.search});
  const rows=items.map(flow=>{
    const status=afFlowStatus(flow),definition=afDefinitionOf(flow),refs=afReferenceCount(flow);
    const actions=flow.archived
      ? `<button data-af-action="unarchive" data-af-id="${afEscape(flow.id)}">Restore from archive</button><button data-af-action="history" data-af-id="${afEscape(flow.id)}">Version history</button>`
      : status==='Draft'
        ? `<button data-af-action="edit" data-af-id="${afEscape(flow.id)}">Edit draft</button><button data-af-action="view-diagram" data-af-id="${afEscape(flow.id)}">View diagram</button>${afLatest(flow)?`<button data-af-action="history" data-af-id="${afEscape(flow.id)}">Version history</button><div class="af-menu-separator"></div><button class="af-danger" data-af-action="discard-draft" data-af-id="${afEscape(flow.id)}">Discard draft</button>`:`<div class="af-menu-separator"></div><button class="af-danger" data-af-action="delete" data-af-id="${afEscape(flow.id)}" ${refs?'disabled title="Referenced by Document Core"':''}>Delete draft</button>`}`
        : `<button data-af-action="view-diagram" data-af-id="${afEscape(flow.id)}">View diagram</button><button data-af-action="copy-draft" data-af-id="${afEscape(flow.id)}">Copy as draft</button><button data-af-action="history" data-af-id="${afEscape(flow.id)}">Version history</button><div class="af-menu-separator"></div>${status==='Suspended'?`<button data-af-action="resume" data-af-id="${afEscape(flow.id)}">Resume for new use</button>`:`<button data-af-action="suspend" data-af-id="${afEscape(flow.id)}">Suspend new use</button>`}<button class="af-danger" data-af-action="archive" data-af-id="${afEscape(flow.id)}">Archive</button>`;
    return `<tr><td><button class="wf-name-link af-name-link" data-af-action="${status==='Draft'?'edit':'view-diagram'}" data-af-id="${afEscape(flow.id)}"><strong>${afEscape(flow.name||'Untitled approver flow')}</strong>${flow.isSample?'<span class="af-sample-tag">Sample</span>':''}<small>${afEscape(definition?.description||'Reusable approval definition')}</small></button></td><td><span class="af-pattern">${afEscape(afPattern(definition))}</span></td><td>${afStatusBadge(status)}</td><td>${afEscape(afVersionLabel(flow))}</td><td>${refs||'—'}</td><td>${afEscape(flow.updated||'Not saved yet')}</td><td><details class="af-action-menu"><summary class="wf-kebab" aria-label="Actions for ${afEscape(flow.name)}">•••</summary><div class="af-action-popover">${actions}</div></details></td></tr>`;
  }).join('');
  const panel=CatalogComponents.catalogPanel({title:'Approver flow catalog',description:`${visible.length} reusable flows · Published versions stay unchanged`,resultCount:visible.length,columns:[{html:'Approver flow',scope:'col'},{html:'Pattern',scope:'col'},{html:'Status',scope:'col'},{html:'Version',scope:'col'},{html:'Document bindings',scope:'col'},{html:'Last update',scope:'col'},{html:'Actions',scope:'col'}],rows,emptyMessage:'No approver flows match this view.',tableClass:'af-catalog-table',extraClass:'af-catalog-panel',footer:afPageFooter(visible.length,start,end,pageCount)});
  document.querySelector('#app-content').innerHTML=`<section class="content wf-content af-page">${afPageHeader('Approver Flow Management','Create reusable approval paths and publish versioned flows.','<button class="button primary" data-af-action="create"><span class="plus">＋</span>Create approver flow</button>')}${toolbar}<div class="af-boundary-note"><span aria-hidden="true">ⓘ</span><p>Approver flows define reusable approval steps, conditions and approval rules. Document Core pins a published version to each document item; the consuming module resolves approvers and tasks.</p></div>${panel}</section>`;
}
function afDefaultFields(source){return AF_STANDARD_FIELDS[source]||[];}
function afConditionOperators(type){return type==='Number'?['equals','not equals','greater than','at least','less than','at most']:type==='Date'?['equals','before','after']:type==='Boolean'?['is true','is false']:['equals','not equals','contains','is empty','is not empty'];}
function afConditionEditor(owner,ownerId,logic,conditions){
  const logicHtml=`<label class="af-logic">Match <select data-af-${owner}="${afEscape(ownerId)}" data-af-prop="${owner==='route'?'conditionLogic':'conditionLogic'}"><option ${logic==='AND'?'selected':''}>AND</option><option ${logic==='OR'?'selected':''}>OR</option></select> conditions</label>`;
  const rows=(conditions||[]).map(condition=>`<div class="af-condition-row"><select aria-label="Condition source" data-af-condition="${afEscape(condition.id)}" data-af-prop="source"><option ${condition.source==='Project'?'selected':''}>Project</option><option ${condition.source==='Document'?'selected':''}>Document</option><option ${condition.source==='Input parameter'?'selected':''}>Input parameter</option></select>${condition.source==='Input parameter'?`<input aria-label="Input parameter name" data-af-condition="${afEscape(condition.id)}" data-af-prop="field" value="${afEscape(condition.field)}" placeholder="Parameter name">`:`<select aria-label="Condition field" data-af-condition="${afEscape(condition.id)}" data-af-prop="field">${afDefaultFields(condition.source).map(field=>`<option ${field===condition.field?'selected':''}>${afEscape(field)}</option>`).join('')}</select>`}<select aria-label="Data type" data-af-condition="${afEscape(condition.id)}" data-af-prop="dataType">${['Text','Number','Date','Boolean'].map(type=>`<option ${type===condition.dataType?'selected':''}>${type}</option>`).join('')}</select><select aria-label="Condition operator" data-af-condition="${afEscape(condition.id)}" data-af-prop="operator">${afConditionOperators(condition.dataType).map(op=>`<option ${op===condition.operator?'selected':''}>${afEscape(op)}</option>`).join('')}</select><input aria-label="Condition value" data-af-condition="${afEscape(condition.id)}" data-af-prop="value" value="${afEscape(condition.value)}" placeholder="Value" ${['is empty','is not empty','is true','is false'].includes(condition.operator)?'disabled':''}><button type="button" class="af-icon-button af-remove" data-af-action="condition-delete" data-af-owner="${owner}" data-af-owner-id="${afEscape(ownerId)}" data-af-condition-id="${afEscape(condition.id)}" aria-label="Remove condition">×</button></div>`).join('');
  return `<div class="af-condition-editor">${conditions?.length?logicHtml:'<span class="af-no-conditions">No conditions added</span>'}${rows}<button type="button" class="button af-add-condition" data-af-action="condition-add" data-af-owner="${owner}" data-af-owner-id="${afEscape(ownerId)}">＋ Add condition</button></div>`;
}
function afRuleOptions(value='All'){
  const legacy=AF_RULES.includes(value)?'':`<option value="${afEscape(value)}" selected disabled>Historical · ${afEscape(value)} (choose a supported rule)</option>`;
  return `${legacy}${AF_RULES.map(rule=>`<option value="${rule}" ${rule===value?'selected':''}>${rule}</option>`).join('')}`;
}
function afRenderApprover(approver,index){
  const common=`data-af-approver="${afEscape(approver.id)}"`;
  const sourceTypes=['User','Role','Department','Committee'];
  const legacy=!sourceTypes.includes(approver.sourceType)||(approver.sourceType==='Committee'&&approver.committeeMode==='Committee position');
  const legacyValue=approver.sourceType==='Committee'?'Historical Committee position':approver.sourceType;
  const sourceOptions=`${legacy?`<option value="${afEscape(legacyValue)}" selected disabled>Historical · ${afEscape(legacyValue)}</option>`:''}${sourceTypes.map(type=>`<option value="${type}" ${type===approver.sourceType&&!legacy?'selected':''}>${type}</option>`).join('')}`;
  const references=approver.sourceType==='User'?AF_USERS:approver.sourceType==='Department'?AF_DEPARTMENTS:AF_ROLES;
  const referenceLabel=approver.sourceType==='User'?'user':approver.sourceType==='Department'?'department':approver.sourceType==='Committee'?'existing committee':'role';
  const reference=legacy?`<p class="af-helper">Historical source: ${afEscape(approver.sourceType)} (${afEscape(approver.reference)}). Choose a supported source to continue.</p>`:approver.sourceType==='Committee'?`<input ${common} data-af-prop="reference" value="${afEscape(approver.reference)}" placeholder="Committee name" aria-label="Existing committee">`:`<select ${common} data-af-prop="reference" aria-label="Approver reference"><option value="">Select a ${referenceLabel}</option>${references.map(value=>`<option value="${afEscape(value)}" ${value===approver.reference?'selected':''}>${afEscape(value)}</option>`).join('')}</select>`;
  return `<div class="af-approver-card"><div class="af-approver-heading"><strong>Approver ${index+1}</strong><button type="button" class="af-icon-button af-remove" data-af-action="approver-delete" data-af-approver-id="${afEscape(approver.id)}" aria-label="Remove approver">×</button></div><div class="af-approver-grid"><label>Source<select ${common} data-af-prop="sourceType">${sourceOptions}</select></label><label>${referenceLabel}${reference}</label></div></div>`;
}
function afFindStep(id){for(const route of afState.definition?.routes||[])for(const group of route.groups||[])for(const step of group.steps||[])if(step.id===id)return step;return null;}
function afStepSummary(step){return (step.approvers||[]).map(a=>a.reference||a.sourceType).join(', ')||'Approver not configured';}
function afRenderStepInspector(step){
  if(!step)return `<div class="af-inspector-empty"><span>＋</span><strong>Select an approval step</strong><p>Choose a step in the flow to configure its approvers, rules and conditions.</p></div>`;
  const rule=step.approvalRule||'All';
  return `<div class="af-inspector-top"><span class="af-inspector-kicker">APPROVAL STEP</span><h2>Step settings</h2><p>Configure who reviews this step and how approvals are resolved.</p></div><label class="af-field-label">Step name<input class="input" data-af-step="${afEscape(step.id)}" data-af-prop="name" value="${afEscape(step.name)}"></label><section class="af-inspector-section"><div class="af-section-title"><h3>Approvers</h3><button class="button af-small-button" data-af-action="approver-add" data-af-step-id="${afEscape(step.id)}">＋ Add approver</button></div>${step.approvers.map(afRenderApprover).join('')}</section><section class="af-inspector-section"><div class="af-section-title"><h3>Approval rule</h3></div><label class="af-field-label">Resolve step when<select data-af-step="${afEscape(step.id)}" data-af-prop="approvalRule">${afRuleOptions(rule)}</select></label>${rule==='At least N'?`<label class="af-field-label">Required approvals<input type="number" min="1" max="${step.approvers.length}" step="1" data-af-step="${afEscape(step.id)}" data-af-prop="threshold" value="${afEscape(step.threshold)}"></label>`:''}${AF_RULES.includes(rule)?'':'<p class="af-helper">This saved rule is historical. Choose All, Any one, or At least N to publish.</p>'}<p class="af-helper">All requires every selected approver; Any one requires one; At least N uses the number you enter.</p></section><section class="af-inspector-section"><div class="af-section-title"><h3>Conditional step</h3></div><p class="af-helper">When conditions do not match, this step is skipped.</p>${afConditionEditor('step',step.id,step.conditionLogic,step.conditions)}</section><div class="af-policy-note"><strong>Return behavior</strong><p>Only Approve and Return actions are defined here. A valid Return sends the item back immediately; resubmission starts this flow again from its first step.</p></div>`;
}
function afRenderGroup(route,group){
  const parallel=group.mode==='Parallel';
  const steps=(group.steps||[]).map((step,index)=>`<div class="af-step-row ${step.id===afState.selectedStepId?'selected':''}"><button type="button" class="af-step-select" data-af-action="step-select" data-af-step-id="${afEscape(step.id)}"><span class="af-step-index">${String(index+1).padStart(2,'0')}</span><span class="af-step-copy"><strong>${afEscape(step.name)}</strong><small>${afEscape(afStepSummary(step))}</small></span><span class="af-step-rule">${afEscape(step.approvalRule||'All')}</span></button><div class="af-order-actions"><button type="button" data-af-action="step-move" data-af-route-id="${afEscape(route.id)}" data-af-group-id="${afEscape(group.id)}" data-af-step-id="${afEscape(step.id)}" data-direction="up" aria-label="Move step up" ${index===0?'disabled':''}>↑</button><button type="button" data-af-action="step-move" data-af-route-id="${afEscape(route.id)}" data-af-group-id="${afEscape(group.id)}" data-af-step-id="${afEscape(step.id)}" data-direction="down" aria-label="Move step down" ${index===group.steps.length-1?'disabled':''}>↓</button><button type="button" class="af-remove" data-af-action="step-delete" data-af-route-id="${afEscape(route.id)}" data-af-group-id="${afEscape(group.id)}" data-af-step-id="${afEscape(step.id)}" aria-label="Remove step">×</button></div></div>`).join('');
  return `<article class="af-group-card ${parallel?'parallel':''}"><header class="af-group-head"><div class="af-group-symbol" aria-hidden="true">${parallel?'Ⅱ':'↧'}</div><div class="af-group-title"><label>Approval group<input data-af-group="${afEscape(group.id)}" data-af-prop="name" value="${afEscape(group.name)}"></label><small>${parallel?'Approvers run in parallel':'Approvers run in sequence'}</small></div><label class="af-group-mode">Mode<select data-af-group="${afEscape(group.id)}" data-af-prop="mode"><option ${!parallel?'selected':''}>Sequential</option><option ${parallel?'selected':''}>Parallel</option></select></label><button class="af-icon-button af-remove" data-af-action="group-delete" data-af-route-id="${afEscape(route.id)}" data-af-group-id="${afEscape(group.id)}" aria-label="Remove group">×</button></header>${parallel?`<div class="af-parallel-rule"><span>Group completion rule</span><select data-af-group="${afEscape(group.id)}" data-af-prop="completionRule">${afRuleOptions(group.completionRule||'All')}</select>${group.completionRule==='At least N'?`<label>Required approvals<input type="number" min="1" max="${group.steps.length}" step="1" data-af-group="${afEscape(group.id)}" data-af-prop="threshold" value="${afEscape(group.threshold)}"></label>`:''}</div>`:''}<div class="af-step-list ${parallel?'parallel-list':''}">${steps}</div><button type="button" class="button af-add-step" data-af-action="step-add" data-af-route-id="${afEscape(route.id)}" data-af-group-id="${afEscape(group.id)}">＋ Add approval step</button></article>`;
}
function afRenderRoute(route,index){
  return `<article class="af-route-card"><header class="af-route-head"><span class="af-route-index">Route ${index+1}</span><label class="af-route-name">Route name<input data-af-route="${afEscape(route.id)}" data-af-prop="name" value="${afEscape(route.name)}"></label><label class="af-default-toggle"><input type="checkbox" data-af-route="${afEscape(route.id)}" data-af-prop="isDefault" ${route.isDefault?'checked':''}> Default fallback</label>${!route.isDefault?`<button class="af-icon-button af-remove" data-af-action="route-delete" data-af-route-id="${afEscape(route.id)}" aria-label="Remove route">×</button>`:''}</header>${route.isDefault?'<div class="af-fallback-note">Used when no conditional route matches.</div>':`<div class="af-route-condition"><div class="af-section-title"><h3>Route conditions</h3><span>Choose when this route is selected</span></div>${afConditionEditor('route',route.id,route.conditionLogic,route.conditions)}</div>`}<div class="af-route-groups">${(route.groups||[]).map(group=>afRenderGroup(route,group)).join('')}</div><div class="af-route-actions"><button type="button" class="button af-add-group" data-af-action="group-add" data-af-route-id="${afEscape(route.id)}">＋ Add approval group</button>${index>0?`<button type="button" class="button af-copy-route" data-af-action="route-copy" data-af-route-id="${afEscape(route.id)}">Copy route</button>`:''}</div></article>`;
}
function afDiagramStep(step,index,route,group){
  return `<div class="af-diagram-step-wrap"><button type="button" class="af-diagram-step ${step.id===afState.selectedStepId?'selected':''}" data-af-action="step-select" data-af-step-id="${afEscape(step.id)}"><span class="af-step-index">${String(index+1).padStart(2,'0')}</span><strong>${afEscape(step.name)}</strong><small>${afEscape(afStepSummary(step))}</small><em>${afEscape(step.approvalRule||'All')}</em></button><div class="af-diagram-step-actions"><button type="button" data-af-action="step-move" data-af-route-id="${afEscape(route.id)}" data-af-group-id="${afEscape(group.id)}" data-af-step-id="${afEscape(step.id)}" data-direction="up" aria-label="Move step earlier" ${index===0?'disabled':''}>↑</button><button type="button" data-af-action="step-move" data-af-route-id="${afEscape(route.id)}" data-af-group-id="${afEscape(group.id)}" data-af-step-id="${afEscape(step.id)}" data-direction="down" aria-label="Move step later" ${index===group.steps.length-1?'disabled':''}>↓</button><button type="button" class="af-remove" data-af-action="step-delete" data-af-route-id="${afEscape(route.id)}" data-af-group-id="${afEscape(group.id)}" data-af-step-id="${afEscape(step.id)}" aria-label="Remove approval step">×</button></div></div>`;
}
function afDiagramGroup(route,group,index){
  const parallel=group.mode==='Parallel';
  return `<article class="af-diagram-group ${parallel?'parallel':''}"><header><span class="af-group-symbol" aria-hidden="true">${parallel?'Ⅱ':'↧'}</span><label>Approval group<input data-af-group="${afEscape(group.id)}" data-af-prop="name" value="${afEscape(group.name)}"></label><label>Mode<select data-af-group="${afEscape(group.id)}" data-af-prop="mode"><option ${!parallel?'selected':''}>Sequential</option><option ${parallel?'selected':''}>Parallel</option></select></label><button type="button" class="af-icon-button af-remove" data-af-action="group-delete" data-af-route-id="${afEscape(route.id)}" data-af-group-id="${afEscape(group.id)}" aria-label="Remove approval group">×</button></header>${parallel?`<div class="af-parallel-rule"><span>Complete</span><select data-af-group="${afEscape(group.id)}" data-af-prop="completionRule">${afRuleOptions(group.completionRule||'All')}</select>${group.completionRule==='At least N'?`<input aria-label="Required approvals" type="number" min="1" max="${group.steps.length}" data-af-group="${afEscape(group.id)}" data-af-prop="threshold" value="${afEscape(group.threshold)}">`:''}</div>`:''}<div class="af-diagram-steps ${parallel?'parallel':''}">${group.steps.map((step,i)=>afDiagramStep(step,i,route,group)).join('')}</div><button type="button" class="button af-add-step" data-af-action="step-add" data-af-route-id="${afEscape(route.id)}" data-af-group-id="${afEscape(group.id)}">＋ Add approval step</button></article>`;
}
function afRenderDiagramRoute(route,index){
  return `<section class="af-diagram-route ${route.isDefault?'default':''}"><header class="af-diagram-route-head"><span class="af-route-index">${String(index+1).padStart(2,'0')}</span><label>Route name<input data-af-route="${afEscape(route.id)}" data-af-prop="name" value="${afEscape(route.name)}"></label><label class="af-default-toggle"><input type="checkbox" data-af-route="${afEscape(route.id)}" data-af-prop="isDefault" ${route.isDefault?'checked':''}> Default fallback</label>${!route.isDefault?`<button class="af-icon-button af-remove" data-af-action="route-delete" data-af-route-id="${afEscape(route.id)}" aria-label="Remove route">×</button>`:''}</header>${route.isDefault?'<p class="af-fallback-note">Used when no conditional route matches.</p>':`<div class="af-route-condition"><div class="af-section-title"><h3>When this route runs</h3><span>Condition</span></div>${afConditionEditor('route',route.id,route.conditionLogic,route.conditions)}</div>`}<div class="af-diagram-track"><div class="af-flow-terminal start">Start</div>${route.groups.map((group,i)=>`<span class="af-track-arrow" aria-hidden="true">→</span>${afDiagramGroup(route,group,i)}`).join('')}<span class="af-track-arrow" aria-hidden="true">→</span><div class="af-flow-terminal end">Complete</div></div><div class="af-route-actions"><button type="button" class="button af-add-group" data-af-action="group-add" data-af-route-id="${afEscape(route.id)}">＋ Add approval group</button>${index>0?`<button type="button" class="button af-copy-route" data-af-action="route-copy" data-af-route-id="${afEscape(route.id)}">Copy route</button>`:''}</div></section>`;
}
function afRenderTableRoute(route,index){
  const groups=route.groups.map(group=>`<section class="af-table-group"><header><div class="af-table-group-name"><span class="af-group-symbol" aria-hidden="true">${group.mode==='Parallel'?'Ⅱ':'↧'}</span><label>Approval group<input data-af-group="${afEscape(group.id)}" data-af-prop="name" value="${afEscape(group.name)}"></label></div><label>Mode<select data-af-group="${afEscape(group.id)}" data-af-prop="mode"><option ${group.mode!=='Parallel'?'selected':''}>Sequential</option><option ${group.mode==='Parallel'?'selected':''}>Parallel</option></select></label>${group.mode==='Parallel'?`<label>Completion<select data-af-group="${afEscape(group.id)}" data-af-prop="completionRule">${afRuleOptions(group.completionRule||'All')}</select></label>${group.completionRule==='At least N'?`<input class="af-threshold-input" aria-label="Required approvals" type="number" min="1" max="${group.steps.length}" data-af-group="${afEscape(group.id)}" data-af-prop="threshold" value="${afEscape(group.threshold)}">`:''}`:''}<button class="button af-small-button" data-af-action="step-add" data-af-route-id="${afEscape(route.id)}" data-af-group-id="${afEscape(group.id)}">＋ Add step</button><button class="af-icon-button af-remove" data-af-action="group-delete" data-af-route-id="${afEscape(route.id)}" data-af-group-id="${afEscape(group.id)}" aria-label="Remove approval group">×</button></header><div class="table-wrap"><table class="af-flow-table"><thead><tr><th>Order</th><th>Approval step</th><th>Approvers</th><th>Approval rule</th><th></th></tr></thead><tbody>${group.steps.map((step,i)=>`<tr class="${step.id===afState.selectedStepId?'selected':''}"><td>${String(i+1).padStart(2,'0')}</td><td><input class="af-table-step-name" aria-label="Step name" data-af-step="${afEscape(step.id)}" data-af-prop="name" value="${afEscape(step.name)}"></td><td>${afEscape(afStepSummary(step))}</td><td>${afEscape(step.approvalRule||'All')}</td><td><div class="af-order-actions"><button type="button" class="af-select-step" data-af-action="step-select" data-af-step-id="${afEscape(step.id)}" aria-label="Edit ${afEscape(step.name)}">›</button><button type="button" data-af-action="step-move" data-af-route-id="${afEscape(route.id)}" data-af-group-id="${afEscape(group.id)}" data-af-step-id="${afEscape(step.id)}" data-direction="up" aria-label="Move step earlier" ${i===0?'disabled':''}>↑</button><button type="button" data-af-action="step-move" data-af-route-id="${afEscape(route.id)}" data-af-group-id="${afEscape(group.id)}" data-af-step-id="${afEscape(step.id)}" data-direction="down" aria-label="Move step later" ${i===group.steps.length-1?'disabled':''}>↓</button><button type="button" class="af-remove" data-af-action="step-delete" data-af-route-id="${afEscape(route.id)}" data-af-group-id="${afEscape(group.id)}" data-af-step-id="${afEscape(step.id)}" aria-label="Remove approval step">×</button></div></td></tr>`).join('')}</tbody></table></div></section>`).join('');
  return `<section class="af-table-route"><header><span class="af-route-index">Route ${index+1}</span><label>Route name<input data-af-route="${afEscape(route.id)}" data-af-prop="name" value="${afEscape(route.name)}"></label><label class="af-default-toggle"><input type="checkbox" data-af-route="${afEscape(route.id)}" data-af-prop="isDefault" ${route.isDefault?'checked':''}> Default fallback</label>${!route.isDefault?`<button class="af-icon-button af-remove" data-af-action="route-delete" data-af-route-id="${afEscape(route.id)}" aria-label="Remove route">×</button>`:''}</header>${route.isDefault?'<p class="af-fallback-note">Fallback route</p>':`<div class="af-route-condition"><div class="af-section-title"><h3>Route conditions</h3></div>${afConditionEditor('route',route.id,route.conditionLogic,route.conditions)}</div>`}<div class="af-table-groups">${groups}</div><div class="af-route-actions"><button type="button" class="button af-add-group" data-af-action="group-add" data-af-route-id="${afEscape(route.id)}">＋ Add approval group</button>${index>0?`<button type="button" class="button af-copy-route" data-af-action="route-copy" data-af-route-id="${afEscape(route.id)}">Copy route</button>`:''}</div></section>`;
}
function afDiagramGraph(definition){
  const nodes=[],edges=[],layout=definition.diagramLayout||(definition.diagramLayout={}),routes=definition.routes||[];
  const routeHeights=routes.map(route=>Math.max(230,(route.groups||[]).reduce((sum,group)=>sum+(group.mode==='Parallel'?Math.max(220,(group.steps||[]).length*112+70):140),120)+80));
  const height=Math.max(620,routeHeights.reduce((sum,value)=>sum+value,80)+80);let laneTop=50;let width=1050;
  const addNode=(id,type,title,subtitle,x,y,routeId='',groupId='',stepId='')=>{
    const saved=layout[id]||{};const node={id,type,title,subtitle,x:Number.isFinite(Number(saved.x))?Number(saved.x):x,y:Number.isFinite(Number(saved.y))?Number(saved.y):y,routeId,groupId,stepId};nodes.push(node);return node;
  };
  const connect=(from,to,label='')=>edges.push({id:`${from.id}>${to.id}`,from:from.id,to:to.id,label});
  const start=addNode('start','start','Start','Approver flow',100,height/2);
  routes.forEach((route,routeIndex)=>{
    const laneHeight=routeHeights[routeIndex],center=laneTop+laneHeight/2;
    const conditionText=route.isDefault?'Default fallback':(route.conditions||[]).map(c=>`${c.field} ${c.operator} ${c.value}`).join(` ${route.conditionLogic||'AND'} `)||'Condition needed';
    const routeNode=addNode(`route:${route.id}`,'route',route.name,conditionText,320,center,route.id);
    connect(start,routeNode,route.isDefault?'Default':'When matched');
    let previous=routeNode,cursorX=510;
    (route.groups||[]).forEach(group=>{
      if(group.mode==='Parallel'){
        const split=addNode(`group:${group.id}:split`,'junction','Parallel split',group.name,cursorX,center,route.id,group.id);
        connect(previous,split);
        const steps=group.steps||[],branchYs=steps.map((_,i)=>center+(i-(steps.length-1)/2)*94);
        const joinX=cursorX+440,join=addNode(`group:${group.id}:join`,'junction','Parallel join',`${group.completionRule||'All'} complete`,joinX,center,route.id,group.id);
        steps.forEach((step,index)=>{
          const node=addNode(`step:${step.id}`,'step',step.name,afStepSummary(step),cursorX+220,branchYs[index],route.id,group.id,step.id);
          connect(split,node,`Branch ${index+1}`);
          connect(node,join,group.completionRule||'All');
          if(index===steps.length-1)previous=join;
        });
        if(!steps.length){join.subtitle='No steps';connect(split,join);previous=join;}
        cursorX+=650;
      }else{
        (group.steps||[]).forEach(step=>{
          const node=addNode(`step:${step.id}`,'step',step.name,afStepSummary(step),cursorX,center,route.id,group.id,step.id);
          connect(previous,node);previous=node;cursorX+=240;
        });
      }
    });
    const end=addNode(`end:${route.id}`,'end','Complete',route.name,cursorX+70,center,route.id);
    connect(previous,end);width=Math.max(width,cursorX+250);laneTop+=laneHeight;
  });
  nodes.forEach(node=>{node.x=Math.max(80,Math.min(width-110,node.x));node.y=Math.max(55,Math.min(height-55,node.y));});
  return {nodes,edges,width,height};
}
function afDiagramEdgesMarkup(graph){
  const byId=new Map(graph.nodes.map(node=>[node.id,node]));
  const anchor=node=>node.type==='junction'||node.type==='route'?38:node.type==='start'||node.type==='end'?95:112;
  const paths=graph.edges.map(edge=>{const from=byId.get(edge.from),to=byId.get(edge.to);if(!from||!to)return'';const dx=to.x-from.x,sourceAnchor=anchor(from),targetAnchor=anchor(to),x1=from.x+(dx>=0?sourceAnchor:-sourceAnchor),x2=to.x+(dx>=0?-targetAnchor:targetAnchor),curve=Math.max(35,Math.abs(x2-x1)*.42),d=`M ${x1} ${from.y} C ${x1+curve} ${from.y}, ${x2-curve} ${to.y}, ${x2} ${to.y}`;return `<path class="wf-connector-line" d="${d}" marker-end="url(#af-arrow)"><title>${afEscape(edge.label||'Next')}</title></path>${edge.label?`<text class="af-edge-label" x="${(x1+x2)/2}" y="${(from.y+to.y)/2-8}">${afEscape(edge.label)}</text>`:''}`;}).join('');
  return `<svg class="wf-connector-layer af-connector-layer" viewBox="0 0 ${graph.width} ${graph.height}" aria-hidden="true"><defs><marker id="af-arrow" markerWidth="8" markerHeight="8" refX="7" refY="4" orient="auto"><path d="M0,0 L8,4 L0,8 z" fill="#8d9aaa"></path></marker></defs>${paths}</svg>`;
}
function afRenderDiagramNode(node){
  const selected=afState.selectedDiagramId===node.id;
  const action=node.stepId?'step-select':node.groupId?'group-select':node.routeId?'route-select':'diagram-select';
  const nodeClass=node.type==='junction'||node.type==='route'?'junction':node.type;
  return `<button type="button" class="wf-node ${nodeClass} af-node-${node.type} ${selected?'selected':''}" data-af-action="${action}" data-af-diagram-node="${afEscape(node.id)}" ${node.routeId?`data-af-route-id="${afEscape(node.routeId)}"`:''} ${node.groupId?`data-af-group-id="${afEscape(node.groupId)}"`:''} ${node.stepId?`data-af-step-id="${afEscape(node.stepId)}"`:''} style="left:${node.x}px;top:${node.y}px" aria-label="${afEscape(node.title)}; ${afEscape(node.subtitle)}"><span class="wf-node-symbol">${node.type==='step'?'<svg viewBox="0 0 24 24" aria-hidden="true"><circle cx="12" cy="8" r="3.2"></circle><path d="M5 20c.8-4.4 3.1-6.5 7-6.5s6.2 2.1 7 6.5"></path></svg>':''}</span><span class="wf-node-copy"><strong>${afEscape(node.title)}</strong><small>${afEscape(node.subtitle)}</small></span></button>`;
}
function afReadOnlyStepInspector(step){return step?`<div class="af-inspector-top"><span class="af-inspector-kicker">APPROVAL STEP · VIEW ONLY</span><h2>${afEscape(step.name)}</h2><p>${afEscape(afStepSummary(step))}</p></div><section class="af-inspector-section"><h3>Approval rule</h3><p>${afEscape(step.approvalRule||'All')}${step.approvalRule==='At least N'?` · ${afEscape(step.threshold)}`:''}</p></section><section class="af-inspector-section"><h3>Conditions</h3><p>${step.conditions?.length?step.conditions.map(c=>`${afEscape(c.source)} · ${afEscape(c.field)} ${afEscape(c.operator)} ${afEscape(c.value)}`).join('<br>'):'No step conditions'}</p></section>`:`<div class="af-inspector-empty"><strong>Select a diagram element</strong><p>Choose a route, approval group or step to inspect it.</p></div>`;}
function afRenderDiagramInspector(){
  const selected=afState.diagramGraph?.nodes.find(node=>node.id===afState.selectedDiagramId);
  if(!selected)return `<div class="af-inspector-empty"><span>◎</span><strong>Approver flow diagram</strong><p>Drag elements to arrange the board. Select a step, route or group to edit its settings.</p></div>`;
  if(selected.stepId){const step=afFindStep(selected.stepId);return afState.readOnly?afReadOnlyStepInspector(step):afRenderStepInspector(step);}
  if(selected.routeId){const route=afState.definition.routes.find(item=>item.id===selected.routeId);if(!route)return afReadOnlyStepInspector(null);return afState.readOnly?`<div class="af-inspector-top"><span class="af-inspector-kicker">${route.isDefault?'DEFAULT ROUTE':'CONDITIONAL ROUTE'}</span><h2>${afEscape(route.name)}</h2><p>${afEscape(route.isDefault?'Used when no conditional route matches.':(route.conditions||[]).map(c=>`${c.field} ${c.operator} ${c.value}`).join(` ${route.conditionLogic||'AND'} `)||'No conditions configured')}</p></div>`:`<div class="af-inspector-top"><span class="af-inspector-kicker">${route.isDefault?'DEFAULT ROUTE':'CONDITIONAL ROUTE'}</span><h2>Route settings</h2></div><label class="af-field-label">Route name<input data-af-route="${afEscape(route.id)}" data-af-prop="name" value="${afEscape(route.name)}"></label><label class="af-field-label af-default-toggle"><input type="checkbox" data-af-route="${afEscape(route.id)}" data-af-prop="isDefault" ${route.isDefault?'checked':''}> Default fallback</label>${route.isDefault?'<p class="af-helper">Used when no conditional route matches.</p>':`<section class="af-inspector-section"><h3>Route conditions</h3>${afConditionEditor('route',route.id,route.conditionLogic,route.conditions)}</section>`}`;}
  if(selected.groupId){let route=null;for(const item of afState.definition.routes)if(item.groups.some(group=>group.id===selected.groupId)){route=item;break;}const group=route?.groups.find(item=>item.id===selected.groupId);if(!group)return afReadOnlyStepInspector(null);return afState.readOnly?`<div class="af-inspector-top"><span class="af-inspector-kicker">${group.mode.toUpperCase()} APPROVAL GROUP</span><h2>${afEscape(group.name)}</h2><p>${group.steps.length} approval step${group.steps.length===1?'':'s'} · ${afEscape(group.completionRule)} completion</p></div>`:`<div class="af-inspector-top"><span class="af-inspector-kicker">APPROVAL GROUP</span><h2>Group settings</h2></div><label class="af-field-label">Group name<input data-af-group="${afEscape(group.id)}" data-af-prop="name" value="${afEscape(group.name)}"></label><label class="af-field-label">Execution mode<select data-af-group="${afEscape(group.id)}" data-af-prop="mode"><option ${group.mode==='Sequential'?'selected':''}>Sequential</option><option ${group.mode==='Parallel'?'selected':''}>Parallel</option></select></label>${group.mode==='Parallel'?`<label class="af-field-label">Completion rule<select data-af-group="${afEscape(group.id)}" data-af-prop="completionRule">${afRuleOptions(group.completionRule||'All')}</select></label>${group.completionRule==='At least N'?`<label class="af-field-label">Required approvals<input type="number" min="1" max="${group.steps.length}" data-af-group="${afEscape(group.id)}" data-af-prop="threshold" value="${afEscape(group.threshold)}"></label>`:''}`:''}<button class="button af-small-button" data-af-action="step-add" data-af-route-id="${afEscape(route.id)}" data-af-group-id="${afEscape(group.id)}">＋ Add approval step</button>`;}
  return afState.readOnly?afReadOnlyStepInspector(null):`<div class="af-inspector-empty"><strong>${afEscape(selected.title)}</strong><p>${afEscape(selected.subtitle)}</p></div>`;
}
function afRenderApproverDiagram(){
  const graph=afState.diagramGraph=afDiagramGraph(afState.definition||afDefinition());
  const board=`<div class="af-diagram-zoom-wrap" style="width:${graph.width*afState.zoom}px;height:${graph.height*afState.zoom}px"><div class="af-diagram-board" style="width:${graph.width}px;height:${graph.height}px;transform:scale(${afState.zoom})">${afDiagramEdgesMarkup(graph)}${graph.nodes.map(afRenderDiagramNode).join('')}</div></div>`;
  return `<div class="af-diagram-layout"><section class="wf-canvas-panel af-diagram-panel"><div class="wf-canvas-legend"><span><i class="start"></i>Start</span><span><i class="step"></i>Approval step</span><span><i class="branch"></i>Route</span><span><i class="end"></i>Complete</span></div><div class="wf-canvas-scroll af-diagram-scroll"><div class="af-diagram-viewport">${board}</div></div><div class="wf-canvas-controls af-diagram-controls"><button type="button" data-af-action="diagram-zoom-out" aria-label="Zoom out">−</button><span>${Math.round(afState.zoom*100)}%</span><button type="button" data-af-action="diagram-zoom-in" aria-label="Zoom in">＋</button><button type="button" data-af-action="diagram-fit" aria-label="Fit diagram">⤢</button></div></section><aside class="af-step-inspector af-diagram-inspector">${afRenderDiagramInspector()}</aside></div>`;
}
function afRenderBuilder(){
  const d=afState.definition||afDefinition(),flow=afFind(afState.currentId),routes=d.routes||[],active=routes.find(r=>r.id===afState.activeRouteId)||routes[0],selected=afFindStep(afState.selectedStepId),latest=afLatest(flow),readOnly=afState.readOnly;
  afState.activeRouteId=active?.id||null;
  document.body.classList.remove('catalog-view','field-view','layout-view','workflow-view');document.body.classList.add('af-view');
  const errors=afState.validation?.errors||[],warnings=afState.validation?.warnings||[],version=latest?.version||0;
  const topActions=readOnly?`${flow?.draft?'<button class="button primary" data-af-action="edit">Edit draft</button>':`<button class="button primary" data-af-action="copy-draft" data-af-id="${afEscape(flow?.id||'')}">Copy as draft</button>`}<button class="button" data-af-action="close-view">Close</button>`:`<button class="button" data-af-action="save">Save draft</button><button class="button" data-af-action="validate">Validate</button><button class="button primary" data-af-action="preview">Preview flow <span>→</span></button>`;
  const nameFields=readOnly?`<div class="af-definition-summary"><strong>${afEscape(d.name||flow?.name||'Approver flow')}</strong><span>${afEscape(d.description||'No description')}</span></div>`:`<div class="af-definition-fields"><label>Flow name<input class="input" data-af-flow="name" value="${afEscape(d.name)}" placeholder="Name this approver flow"></label><label>Description<input class="input" data-af-flow="description" value="${afEscape(d.description)}" placeholder="Describe when this reusable flow is used"></label></div>`;
  const tabs=readOnly?`<div class="af-view-title"><span>▧</span><strong>Diagram view</strong><small>${flow?.draft?'Draft':`Published v${version}`}</small></div>`:`<div class="wf-view-tabs" role="tablist" aria-label="Approver flow editor view"><button type="button" class="${afState.view==='diagram'?'selected':''}" data-af-view="diagram" role="tab" aria-selected="${afState.view==='diagram'}">▧ Diagram</button><button type="button" class="${afState.view==='table'?'selected':''}" data-af-view="table" role="tab" aria-selected="${afState.view==='table'}">▤ Table</button></div>`;
  const toolbarActions=readOnly?'':`<div class="af-editor-toolbar-actions"><strong>${afState.view==='diagram'?'Approval paths':'Workflow structure'}</strong><button class="button af-add-route" data-af-action="route-add">＋ Add conditional route</button></div>`;
  const surface=afState.view==='diagram'?afRenderApproverDiagram():`<div class="af-table-canvas"><div class="af-table-intro"><div><h2>Approval flow structure</h2><p class="panel-sub">Diagram and table edit the same approver flow.</p></div></div>${routes.map(afRenderTableRoute).join('')}</div>`;
  const inspector=afState.view==='diagram'?'':`<aside class="af-step-inspector">${selected?(readOnly?afReadOnlyStepInspector(selected):afRenderStepInspector(selected)):`<div class="af-inspector-empty"><span>＋</span><strong>Select an approval step</strong><p>Choose a step in the flow to configure its approvers, rules and conditions.</p></div>`}</aside>`;
  document.querySelector('#app-content').innerHTML=`<section class="content wf-content af-page af-builder-page ${readOnly?'af-readonly':''}"><div class="wf-page-heading af-builder-page-head"><div><span class="af-eyebrow">APPROVER FLOW · ${readOnly?(flow?.draft?'DRAFT VIEW':`PUBLISHED v${version}`):flow?.isSample?'SAMPLE COPY':'DRAFT'}</span><h1>${readOnly?afEscape(d.name||flow?.name||'Approver flow'):'Approver Flow Builder'}</h1><p class="wf-subtitle">${readOnly?'Approval path diagram and settings.':'Build reusable approval stages, conditions and decision rules.'}</p></div><div class="af-top-actions">${topActions}</div></div>${nameFields}${errors.length||warnings.length?`<div class="af-validation-box ${errors.length?'has-errors':''}"><strong>${errors.length?`${errors.length} issue${errors.length===1?'':'s'} to fix`:'No blocking issues'}</strong><ul>${errors.map(e=>`<li>${afEscape(e)}</li>`).join('')}${warnings.map(e=>`<li class="warning">${afEscape(e)}</li>`).join('')}</ul></div>`:''}<div class="af-builder-toolbar wf-builder-toolbar">${tabs}${toolbarActions}</div><div class="af-builder-layout ${afState.view==='diagram'?'diagram-mode':'table-mode'}"><main class="af-editor-surface ${afState.view==='diagram'?'diagram-mode':'table-mode'}">${surface}</main>${inspector}</div>${readOnly?`<footer class="af-bottom-actions"><button class="button" data-af-action="close-view">← Back to approver flows</button><span class="af-save-indicator"><i></i>${flow?.draft?'Draft':'Published version'}</span></footer>`:`<footer class="af-bottom-actions"><button class="button" data-af-action="back-catalog">← Back to approver flows</button><span class="af-save-indicator"><i></i>${flow?.draft?'Draft changes':'Unsaved draft'}</span><button class="button primary" data-af-action="preview">Preview flow <span>→</span></button></footer>`}</section>`;
}
function afAllConditions(definition){
  const list=[];
  (definition.routes||[]).forEach(route=>{(route.conditions||[]).forEach(c=>list.push(c));(route.groups||[]).forEach(group=>(group.steps||[]).forEach(step=>(step.conditions||[]).forEach(c=>list.push(c))))});
  const seen=new Set();return list.filter(c=>{const key=`${c.source}|${c.field}|${c.dataType}`;if(seen.has(key))return false;seen.add(key);return true;});
}
function afSampleValue(condition){
  if(condition.dataType==='Number')return /budget|amount|price|cost|value/i.test(condition.field)?'150000':'10';
  if(condition.dataType==='Date')return '2026-12-31';
  if(condition.dataType==='Boolean')return 'true';
  if(/project type|document type/i.test(condition.field))return 'Capital project';
  if(/department/i.test(condition.field))return 'Finance';
  return 'Sample value';
}
function afConditionKey(condition){return `${condition.source}::${condition.field}`;}
function afEvaluate(condition,values){
  const key=afConditionKey(condition),actual=Object.prototype.hasOwnProperty.call(values,key)?values[key]:afSampleValue(condition);if(actual==null||actual==='')return ['is empty'].includes(condition.operator);
  const expected=condition.value??'';if(condition.operator==='is empty')return !String(actual).trim();if(condition.operator==='is not empty')return !!String(actual).trim();
  if(condition.dataType==='Number'){
    const a=Number(actual),b=Number(expected);if(!Number.isFinite(a)||!Number.isFinite(b))return false;
    return condition.operator==='equals'?a===b:condition.operator==='not equals'?a!==b:condition.operator==='greater than'?a>b:condition.operator==='at least'?a>=b:condition.operator==='less than'?a<b:a<=b;
  }
  if(condition.dataType==='Date'){
    const a=Date.parse(actual),b=Date.parse(expected);if(!Number.isFinite(a)||!Number.isFinite(b))return false;
    return condition.operator==='before'?a<b:condition.operator==='after'?a>b:a===b;
  }
  if(condition.dataType==='Boolean')return condition.operator==='is true'?String(actual)==='true':condition.operator==='is false'?String(actual)==='false':String(actual)===String(expected);
  return condition.operator==='not equals'?String(actual).toLowerCase()!==String(expected).toLowerCase():condition.operator==='contains'?String(actual).toLowerCase().includes(String(expected).toLowerCase()):String(actual).toLowerCase()===String(expected).toLowerCase();
}
function afMatchConditions(owner,values){const conditions=owner.conditions||[];if(!conditions.length)return true;const result=conditions.map(c=>afEvaluate(c,values));return owner.conditionLogic==='OR'?result.some(Boolean):result.every(Boolean);}
function afSimulationResult(){
  const d=afState.definition,values=afState.simulationValues,routes=d.routes||[],matches=routes.filter(route=>!route.isDefault&&afMatchConditions(route,values));
  if(matches.length>1)return {status:'Pending',message:'More than one conditional route matches these values.',route:null,groups:[]};
  const route=matches[0]||routes.find(item=>item.isDefault);
  if(!route)return {status:'Pending',message:'No route matched and no fallback route is defined.',route:null,groups:[]};
  const groups=(route.groups||[]).map(group=>({...group,steps:(group.steps||[]).map(step=>({...step,result:afMatchConditions(step,values)?'Included':'Skipped by condition'}))}));
  return {status:'Resolved',message:matches.length?'Conditional route matched.':route.isDefault?'No conditional route matched; the fallback was selected.':'Route selected.',route,groups};
}
function afRenderPreview(){
  const d=afState.definition||afDefinition(),conditions=afAllConditions(d),result=afState.simulation;
  document.body.classList.remove('catalog-view','field-view','layout-view','workflow-view');document.body.classList.add('af-view');
  const inputs=conditions.length?conditions.map(condition=>{const key=afConditionKey(condition),value=afState.simulationValues[key]??afSampleValue(condition);return `<label class="af-preview-input"><span>${afEscape(condition.source)} · ${afEscape(condition.field)} <small>${afEscape(condition.dataType)}</small></span><input data-af-sim="${afEscape(key)}" type="${condition.dataType==='Number'?'number':condition.dataType==='Date'?'date':'text'}" value="${afEscape(value)}"></label>`}).join(''):'<p class="af-helper">This flow has no conditions. The default route will be selected.</p>';
  const groups=result?.groups.map((group,index)=>`<article class="af-preview-group"><header><span>${String(index+1).padStart(2,'0')}</span><strong>${afEscape(group.name)}</strong><small>${group.mode==='Parallel'?'Parallel group':'Sequential group'}${group.mode==='Parallel'?` · ${afEscape(group.completionRule)} completion`:''}</small></header><div class="af-preview-steps ${group.mode==='Parallel'?'parallel-list':''}">${group.steps.map((step,i)=>`<div class="af-preview-step ${step.result==='Skipped by condition'?'skipped':''}"><span class="af-preview-step-no">${String(i+1).padStart(2,'0')}</span><div><strong>${afEscape(step.name)}</strong><small>${afEscape(afStepSummary(step))} · ${afEscape(step.approvalRule)}</small></div><span class="af-step-result">${step.result==='Included'?'Included':'Skipped'}</span></div>`).join('')}</div></article>`).join('')||'';
  const publishedFlow=afFind(afState.currentId);
  document.querySelector('#app-content').innerHTML=`<section class="content wf-content af-page af-preview-page"><div class="wf-page-heading"><div><span class="af-eyebrow">APPROVER FLOW · SYNTHETIC PREVIEW</span><h1>Preview approver flow</h1><p class="wf-subtitle">Check the selected route and expected approver sources. No approval tasks are created.</p></div><div class="af-top-actions"><button class="button" data-af-action="preview-back">← Back to builder</button><button class="button" data-af-action="publish" ${afState.validation?.errors?.length?'disabled':''}>Publish v${(afLatest(publishedFlow)?.version||0)+1}</button></div></div><div class="af-preview-grid"><section class="panel af-preview-context"><div class="panel-head"><div><h2>Synthetic inputs</h2><p class="panel-sub">Use sample values only. The consuming module supplies real attributes.</p></div><span class="af-sample-tag">TEST DATA</span></div><div class="af-preview-form">${inputs}<button type="button" class="button primary" data-af-action="simulate">▶ Simulate route</button></div><div class="af-policy-note"><strong>Runtime boundary</strong><p>This module publishes the approval definition only. The consuming module resolves approvers, due dates, permissions and tasks.</p></div></section><section class="panel af-preview-result"><div class="panel-head"><div><h2>Expected approval path</h2><p class="panel-sub">${afEscape(d.name||'Untitled approver flow')}</p></div>${result?`<span class="af-preview-state ${result.status.toLowerCase()}">${afEscape(result.status)}</span>`:''}</div>${result?`<div class="af-route-result"><span>Selected route</span><strong>${afEscape(result.route?.name||result.message)}</strong><small>${afEscape(result.message)}</small></div><div class="af-preview-flow">${groups}</div>`:`<div class="af-preview-empty"><span>◎</span><strong>Ready to preview</strong><p>Run a synthetic preview to see the selected route and approval steps.</p></div>`}<div class="af-preview-note">Preview uses synthetic inputs and creates no tasks or approval records.</div></section></div><footer class="af-bottom-actions"><button class="button" data-af-action="preview-back">← Back to builder</button><div><button class="button" data-af-action="save">Save draft</button><button class="button primary" data-af-action="publish" ${afState.validation?.errors?.length?'disabled':''}>Publish v${(afLatest(publishedFlow)?.version||0)+1}</button></div></footer></section>`;
}
function afRender(){if(afState.screen==='builder')afRenderBuilder();else if(afState.screen==='preview')afRenderPreview();else afRenderCatalog();}
function renderApproverCatalog(){afState.filter='All';afState.search='';afState.page=1;afRenderCatalog();}
function afInitDiagramSelection(definition){
  const route=definition?.routes?.[0],group=route?.groups?.[0],step=group?.steps?.[0];
  afState.activeRouteId=route?.id||null;afState.selectedRouteId=route?.id||null;afState.selectedGroupId=group?.id||null;afState.selectedStepId=step?.id||null;afState.selectedDiagramId=step?`step:${step.id}`:route?`route:${route.id}`:null;
}
function afStartNew(){
  const definition=afDefinition();afState.currentId=afId();afState.definition=definition;afInitDiagramSelection(definition);afState.view='diagram';afState.readOnly=false;afState.zoom=1;afState.screen='builder';afState.validation=null;afState.simulation=null;afState.simulationValues={};afRender();document.querySelector('[data-af-flow="name"]')?.focus();
}
function afOpenDraft(id){
  const flow=afFind(id);if(!flow?.draft)return;
  afState.currentId=id;afState.definition=afNormalizeDefinition(flow.draft);afInitDiagramSelection(afState.definition);afState.view='diagram';afState.readOnly=false;afState.zoom=1;afState.screen='builder';afState.validation=null;afState.simulation=null;afState.simulationValues={};afRender();
}
function afOpenDiagramView(id){
  const flow=afFind(id);if(!flow)return;
  const latest=afLatest(flow),definition=flow.draft||latest?.definition;if(!definition)return;
  afState.currentId=id;afState.definition=afNormalizeDefinition(definition);afInitDiagramSelection(afState.definition);afState.view='diagram';afState.readOnly=true;afState.zoom=1;afState.screen='builder';afState.validation=null;afState.simulation=null;afRender();
}
function afFindGroup(id){for(const route of afState.definition?.routes||[])for(const group of route.groups||[])if(group.id===id)return {route,group};return null;}
function afFindStepContext(id){for(const route of afState.definition?.routes||[])for(const group of route.groups||[])for(const step of group.steps||[])if(step.id===id)return {route,group,step};return null;}
function afUpdateDiagramEdges(){
  const board=document.querySelector('.af-diagram-board'),graph=afDiagramGraph(afState.definition||afDefinition());afState.diagramGraph=graph;
  if(!board)return;
  const svg=board.querySelector('.af-connector-layer');if(svg)svg.outerHTML=afDiagramEdgesMarkup(graph);
}
function afFitDiagram(){
  const viewport=document.querySelector('.af-diagram-scroll'),graph=afState.diagramGraph;if(!viewport||!graph)return;
  const availableWidth=Math.max(320,viewport.clientWidth-32),availableHeight=Math.max(260,viewport.clientHeight-32);
  afState.zoom=Math.max(.35,Math.min(1,Math.min(availableWidth/graph.width,availableHeight/graph.height)));
  afRenderBuilder();
}
function afDragDiagramNode(event){
  if(afState.readOnly||afState.view!=='diagram'||event.button!==0||event.target.closest('input,select,textarea,[contenteditable="true"]'))return;
  const node=event.target.closest('.af-diagram-board [data-af-diagram-node]');if(!node)return;
  event.preventDefault();node.setPointerCapture?.(event.pointerId);
  afState.diagramDrag={pointerId:event.pointerId,id:node.dataset.afDiagramNode,node,startX:event.clientX,startY:event.clientY,originX:Number.parseFloat(node.style.left)||0,originY:Number.parseFloat(node.style.top)||0,moved:false};
  node.classList.add('af-node-dragging');
}
function afMoveDiagramNode(event){
  const drag=afState.diagramDrag;if(!drag||drag.pointerId!==event.pointerId)return;
  const dx=(event.clientX-drag.startX)/afState.zoom,dy=(event.clientY-drag.startY)/afState.zoom;
  if(Math.abs(dx)+Math.abs(dy)>3)drag.moved=true;
  const graph=afState.diagramGraph;if(!graph)return;
  const node=graph.nodes.find(item=>item.id===drag.id);if(!node)return;
  node.x=Math.max(45,Math.min(graph.width-45,drag.originX+dx));node.y=Math.max(45,Math.min(graph.height-45,drag.originY+dy));
  afState.definition.diagramLayout=afState.definition.diagramLayout||{};afState.definition.diagramLayout[drag.id]={x:node.x,y:node.y};
  drag.node.style.left=`${node.x}px`;drag.node.style.top=`${node.y}px`;
  const svg=drag.node.closest('.af-diagram-board')?.querySelector('.af-connector-layer');if(svg)svg.outerHTML=afDiagramEdgesMarkup(graph);
}
function afEndDiagramNode(event){
  const drag=afState.diagramDrag;if(!drag||drag.pointerId!==event.pointerId)return;
  drag.node.classList.remove('af-node-dragging');afState.diagramDrag=null;
  if(drag.moved){afState.suppressDiagramClick=true;afPersist();setTimeout(()=>{afState.suppressDiagramClick=false;},0);}
}
function afCopyDraft(id){
  const flow=afFind(id);if(!flow)return;
  const latest=afLatest(flow);if(!latest){afOpenDraft(id);return;}
  flow.draft=afNormalizeDefinition(latest.definition);flow.suspended=false;afRecordHistory(flow,`Draft v${latest.version+1} created from published version`);afPersist();afOpenDraft(id);afToast('Draft copied. Published versions and existing bindings stay unchanged.');
}
function afSaveDraft(returnToCatalog=false){
  const d=afState.definition;if(!d)return;
  d.name=String(d.name||'').trim();if(!d.name){afState.validation={errors:['Enter an approver flow name.'],warnings:[]};if(returnToCatalog)afRenderBuilder();else afRenderBuilder();document.querySelector('[data-af-flow="name"]')?.focus();return;}
  let flow=afFind(afState.currentId);
  if(!flow){flow={id:afState.currentId,name:d.name,isSample:false,archived:false,suspended:false,published:[],draft:null,updated:afToday(),by:'Admin User',history:[]};afFlows.unshift(flow);}
  flow.name=d.name;flow.draft=afNormalizeDefinition(d);flow.suspended=false;afRecordHistory(flow,`Draft saved${afLatest(flow)?` from v${afLatest(flow).version}`:''}`);afPersist();
  if(returnToCatalog){afState.definition=null;afState.screen='catalog';afState.page=1;afRenderCatalog();afToast('Approver flow draft saved.');}
  else {afState.validation=null;afRenderBuilder();afToast('Approver flow draft saved.');}
}
function afValidate(){
  const d=afState.definition,errors=[],warnings=[],ids=new Set();
  const checkId=(id,type)=>{if(!id)errors.push(`A ${type} is missing its ID.`);else if(ids.has(id))errors.push(`Duplicate ${type} ID detected.`);else ids.add(id);};
  if(!String(d?.name||'').trim())errors.push('Add a name for this approver flow.');
  if(!d?.routes?.length)errors.push('Add at least one approval route.');
  const defaults=(d?.routes||[]).filter(route=>route.isDefault);if(defaults.length!==1)errors.push('Define exactly one default fallback route.');
  (d?.routes||[]).forEach((route,ri)=>{
    checkId(route.id,'route');
    if(!route.name.trim())errors.push(`Route ${ri+1}: add a route name.`);
    if(!route.isDefault&&!route.conditions.length)errors.push(`${route.name}: add a condition or mark this as the default route.`);
    route.conditions.forEach(condition=>{checkId(condition.id,'condition');if(!condition.field.trim())errors.push(`${route.name}: choose a condition field or input parameter.`);if(!condition.value&& !['is empty','is not empty','is true','is false'].includes(condition.operator))errors.push(`${route.name}: enter a condition value.`);});
    if(!route.groups.length)errors.push(`${route.name}: add an approval group.`);
    let routeApprovals=0;
    route.groups.forEach((group,gi)=>{
      checkId(group.id,'group');
      if(!group.steps.length)errors.push(`${route.name}, group ${gi+1}: add an approval step.`);
      group.steps.forEach(step=>{
        routeApprovals++;
        checkId(step.id,'step');
        if(!step.name.trim())errors.push(`${route.name}: every approval step needs a name.`);
        if(!step.approvers.length)errors.push(`${step.name}: add at least one approver source.`);
        step.approvers.forEach(approver=>{
          checkId(approver.id,'approver');
          if(!approver.reference.trim())errors.push(`${step.name}: select a ${approver.sourceType.toLowerCase()} reference.`);
          if(approver.sourceType==='User'&&approver.reference&&!AF_USERS.includes(approver.reference))errors.push(`${step.name}: the selected user is unavailable.`);
          if(approver.sourceType==='Role'&&approver.reference&&!AF_ROLES.includes(approver.reference))errors.push(`${step.name}: the selected role is unavailable.`);
          if(approver.sourceType==='Department'&&approver.reference&&!AF_DEPARTMENTS.includes(approver.reference))errors.push(`${step.name}: the selected department is unavailable.`);
          if(!['User','Role','Department','Committee'].includes(approver.sourceType)||(approver.sourceType==='Committee'&&approver.committeeMode==='Committee position'))errors.push(`${step.name}: replace the historical source with a simple User, Role, Department, or existing Committee reference.`);


        });
        if(!AF_RULES.includes(step.approvalRule))errors.push(`${step.name}: replace the historical approval rule with All, Any one, or At least N.`);
        if(step.approvalRule==='At least N'&&(!Number.isInteger(Number(step.threshold))||Number(step.threshold)<1||Number(step.threshold)>step.approvers.length))errors.push(`${step.name}: required approvals must be between 1 and its approver count.`);
        step.conditions.forEach(condition=>{checkId(condition.id,'condition');if(!condition.field.trim())errors.push(`${step.name}: choose a conditional step field or input parameter.`);if(!condition.value&&!['is empty','is not empty','is true','is false'].includes(condition.operator))errors.push(`${step.name}: enter a conditional step value.`);});
      });
      if(group.mode==='Parallel'&&!AF_RULES.includes(group.completionRule))errors.push(`${route.name}, ${group.name}: replace the historical completion rule with All, Any one, or At least N.`);
      if(group.mode==='Parallel'&&group.completionRule==='At least N'&&(!Number.isInteger(Number(group.threshold))||Number(group.threshold)<1||Number(group.threshold)>group.steps.length))errors.push(`${route.name}, ${group.name}: required approvals must be between 1 and the number of steps.`);
    });
    if(!routeApprovals)errors.push(`${route.name}: every route must contain at least one approval step.`);
  });
  const conditionalRoutes=(d?.routes||[]).filter(route=>!route.isDefault);
  for(let i=0;i<conditionalRoutes.length;i++)for(let j=i+1;j<conditionalRoutes.length;j++){
    const a=conditionalRoutes[i],b=conditionalRoutes[j];
    const exact=a.conditions.some(x=>b.conditions.some(y=>x.source===y.source&&x.field===y.field&&x.operator===y.operator&&String(x.value)===String(y.value)));
    if(exact)errors.push(`${a.name} and ${b.name} contain overlapping conditions; make routes mutually exclusive.`);
  }
  if(!errors.length)warnings.push('This builder creates linear, acyclic paths within each route; the consuming module resolves real approvers, tasks and due dates.');
  return {errors,warnings};
}
function afPublish(){
  const check=afValidate();if(check.errors.length){afState.validation=check;afRenderPreview();return;}
  let flow=afFind(afState.currentId);if(!flow){flow={id:afState.currentId,name:afState.definition.name,isSample:false,archived:false,suspended:false,published:[],draft:null,updated:afToday(),by:'Admin User',history:[]};afFlows.unshift(flow);}
  const version=Math.max(0,...flow.published.map(v=>Number(v.version)||0))+1;
  flow.name=afState.definition.name.trim();flow.published.push({version,status:'Published',definition:afNormalizeDefinition(afState.definition),updated:afToday(),by:'Admin User'});flow.draft=null;flow.suspended=false;afRecordHistory(flow,`Published v${version}`);afPersist();
  afState.screen='catalog';afState.definition=null;afState.page=1;afState.filter='All';afRenderCatalog();afToast(`Approver flow published as v${version}.`);
}
function afModal(title,body,actions){document.querySelector('#modal-root').innerHTML=`<div class="overlay"><div class="modal af-modal" role="dialog" aria-modal="true"><div class="modal-head"><h2>${afEscape(title)}</h2><button class="icon-button" data-af-action="modal-close" aria-label="Close">×</button></div><div class="modal-body">${body}</div><div class="modal-actions">${actions}</div></div></div>`;}
function afShowHistory(id){
  const flow=afFind(id);if(!flow)return;
  const versions=(flow.published||[]).slice().sort((a,b)=>b.version-a.version).map(version=>`<div class="af-history-row"><span class="af-history-dot"></span><div><strong>v${version.version} · Published</strong><small>${afEscape(version.updated)} · ${afEscape(version.by)}</small></div><button type="button" class="button af-small-button" data-af-action="copy-draft" data-af-id="${afEscape(flow.id)}">Copy as draft</button></div>`).join('')||'<p class="af-empty-note">No published versions yet.</p>';
  const audit=(flow.history||[]).slice(0,8).map(event=>`<div class="af-audit-row"><strong>${afEscape(event.action)}</strong><small>${afEscape(event.at)} · ${afEscape(event.by)}</small></div>`).join('');
  afModal('Version history',`<p class="af-modal-subtitle">${afEscape(flow.name)} · published snapshots cannot be edited.</p><h3 class="af-modal-section-title">Published versions</h3><div class="af-history-list">${versions}</div><h3 class="af-modal-section-title">Recent changes</h3><div class="af-audit-list">${audit||'<p class="af-empty-note">No changes recorded.</p>'}</div>`,`<button class="button" data-af-action="modal-close">Close</button>`);
}
function afShowDetails(id){
  const flow=afFind(id);if(!flow)return;const latest=afLatest(flow),d=latest?.definition;
  afModal('Approver flow details',`<div class="af-detail-grid"><div><small>Status</small>${afStatusBadge(afFlowStatus(flow))}</div><div><small>Latest version</small><strong>${latest?`v${latest.version}`:'Not published'}</strong></div><div><small>Pattern</small><strong>${afEscape(afPattern(d||flow.draft))}</strong></div><div><small>Document bindings</small><strong>${afReferenceCount(flow)}</strong></div></div><p class="af-modal-subtitle">${afEscape(latest?.definition.description||flow.draft?.description||'No description provided.')}</p><div class="af-policy-note"><strong>Version behavior</strong><p>Document Core keeps its selected version pinned until an administrator changes that binding.</p></div>`,`<button class="button" data-af-action="modal-close">Close</button><button class="button primary" data-af-action="copy-draft" data-af-id="${afEscape(flow.id)}">Copy as draft</button>`);
}
function afMove(array,id,direction){const index=array.findIndex(item=>item.id===id),next=index+(direction==='up'?-1:1);if(index<0||next<0||next>=array.length)return;[array[index],array[next]]=[array[next],array[index]];}
function afConditionOwner(owner,id){
  if(owner==='route')return afState.definition.routes.find(route=>route.id===id);
  return afFindStep(id);
}
function afHandleAction(target){
  const action=target.dataset.afAction,id=target.dataset.afId,flow=id&&afFind(id);
  if(afState.readOnly&&!['view-diagram','close-view','edit','copy-draft','history','step-select','route-select','group-select','diagram-select','diagram-zoom-in','diagram-zoom-out','diagram-fit'].includes(action))return;
  switch(action){
    case 'create':afStartNew();break;
    case 'save':afSaveDraft(false);break;
    case 'save-and-exit':afSaveDraft(true);break;
    case 'back-catalog':afSaveDraft(true);break;
    case 'preview':{const check=afValidate();afState.validation=check;if(check.errors.length){afRenderBuilder();return;}afState.simulation=null;afState.simulationValues={};afState.screen='preview';afRenderPreview();break;}
    case 'preview-back':afState.screen='builder';afState.simulation=null;afRenderBuilder();break;
    case 'validate':afState.validation=afValidate();afRenderBuilder();break;
    case 'simulate':afState.simulation=afSimulationResult();afRenderPreview();break;
    case 'publish':afPublish();break;
    case 'step-select':{const context=afFindStepContext(target.dataset.afStepId);afState.selectedStepId=target.dataset.afStepId;afState.selectedDiagramId=`step:${target.dataset.afStepId}`;if(context){afState.activeRouteId=context.route.id;afState.selectedRouteId=context.route.id;afState.selectedGroupId=context.group.id;}afRenderBuilder();break;}
    case 'route-select':afState.selectedRouteId=target.dataset.afRouteId;afState.selectedGroupId=null;afState.selectedStepId=null;afState.selectedDiagramId=`route:${target.dataset.afRouteId}`;afState.activeRouteId=target.dataset.afRouteId;afRenderBuilder();break;
    case 'group-select':afState.selectedGroupId=target.dataset.afGroupId;afState.selectedRouteId=target.dataset.afRouteId;afState.selectedStepId=null;afState.selectedDiagramId=`group:${target.dataset.afGroupId}:split`;afState.activeRouteId=target.dataset.afRouteId;afRenderBuilder();break;
    case 'diagram-select':afState.selectedDiagramId=target.dataset.afDiagramNode;afState.selectedStepId=null;afState.selectedGroupId=null;afState.selectedRouteId=null;afRenderBuilder();break;
    case 'diagram-zoom-in':afState.zoom=Math.min(1.5,Number((afState.zoom+.1).toFixed(2)));afRenderBuilder();break;
    case 'diagram-zoom-out':afState.zoom=Math.max(.35,Number((afState.zoom-.1).toFixed(2)));afRenderBuilder();break;
    case 'diagram-fit':afFitDiagram();break;
    case 'step-add':{const route=afState.definition.routes.find(r=>r.id===target.dataset.afRouteId),group=route?.groups.find(g=>g.id===target.dataset.afGroupId);if(group){const step=afStep(`Approval step ${group.steps.length+1}`);group.steps.push(step);afState.selectedStepId=step.id;afState.selectedDiagramId=`step:${step.id}`;afState.selectedGroupId=group.id;afState.selectedRouteId=route.id;afRenderBuilder();}break;}
    case 'step-delete':{const route=afState.definition.routes.find(r=>r.id===target.dataset.afRouteId),group=route?.groups.find(g=>g.id===target.dataset.afGroupId);if(group){group.steps=group.steps.filter(s=>s.id!==target.dataset.afStepId);afState.selectedStepId=group.steps[0]?.id||null;afState.selectedDiagramId=afState.selectedStepId?`step:${afState.selectedStepId}`:`group:${group.id}:split`;afRenderBuilder();}break;}
    case 'step-move':{const route=afState.definition.routes.find(r=>r.id===target.dataset.afRouteId),group=route?.groups.find(g=>g.id===target.dataset.afGroupId);if(group){afMove(group.steps,target.dataset.afStepId,target.dataset.direction);afRenderBuilder();}break;}
    case 'group-add':{const route=afState.definition.routes.find(r=>r.id===target.dataset.afRouteId);if(route){const group=afGroup(`Approval group ${route.groups.length+1}`);route.groups.push(group);afState.selectedStepId=group.steps[0].id;afState.selectedGroupId=group.id;afState.selectedRouteId=route.id;afState.selectedDiagramId=`step:${group.steps[0].id}`;afRenderBuilder();}break;}
    case 'group-delete':{const route=afState.definition.routes.find(r=>r.id===target.dataset.afRouteId);if(route){const group=route.groups.find(g=>g.id===target.dataset.afGroupId);route.groups=route.groups.filter(g=>g.id!==target.dataset.afGroupId);if(group?.steps.some(step=>step.id===afState.selectedStepId))afState.selectedStepId=null;afRenderBuilder();}break;}
    case 'route-add':{const route=afRoute(`Conditional route ${afState.definition.routes.length}`,false,[afCondition()],[afGroup('Conditional approvals','Sequential',[afStep('Approval step')])]);afState.definition.routes.splice(Math.max(0,afState.definition.routes.findIndex(r=>r.isDefault)),0,route);afState.activeRouteId=route.id;afState.selectedRouteId=route.id;afState.selectedStepId=null;afState.selectedDiagramId=`route:${route.id}`;afState.validation=null;afRenderBuilder();break;}
    case 'route-delete':afState.definition.routes=afState.definition.routes.filter(r=>r.id!==target.dataset.afRouteId);afState.activeRouteId=afState.definition.routes[0]?.id||null;afState.selectedStepId=null;afState.selectedRouteId=null;afState.selectedDiagramId=null;afRenderBuilder();break;
    case 'route-copy':{const route=afState.definition.routes.find(r=>r.id===target.dataset.afRouteId);if(route){const copy=afNormalizeDefinition({name:'',routes:[route]}).routes[0];copy.id=afId();copy.name=`${route.name} copy`;copy.isDefault=false;copy.conditions=copy.conditions.map(c=>({...c,id:afId()}));copy.groups.forEach(g=>{g.id=afId();g.steps.forEach(s=>{s.id=afId();s.approvers.forEach(a=>a.id=afId());s.conditions.forEach(c=>c.id=afId());});});afState.definition.routes.splice(Math.max(0,afState.definition.routes.findIndex(r=>r.isDefault)),0,copy);afState.activeRouteId=copy.id;afRenderBuilder();}break;}
    case 'approver-add':{const step=afFindStep(target.dataset.afStepId);if(step){step.approvers.push(afApprover('Role',''));afRenderBuilder();}break;}
    case 'approver-delete':{for(const route of afState.definition.routes)for(const group of route.groups)for(const step of group.steps)step.approvers=step.approvers.filter(a=>a.id!==target.dataset.afApproverId);afRenderBuilder();break;}
    case 'condition-add':{const owner=afConditionOwner(target.dataset.afOwner,target.dataset.afOwnerId);if(owner){owner.conditions.push(afCondition());afRenderBuilder();}break;}
    case 'condition-delete':{const owner=afConditionOwner(target.dataset.afOwner,target.dataset.afOwnerId);if(owner){owner.conditions=owner.conditions.filter(c=>c.id!==target.dataset.afConditionId);afRenderBuilder();}break;}
    case 'view-diagram':afOpenDiagramView(id);break;
    case 'edit':if(afState.readOnly&&afFind(afState.currentId)?.draft)afOpenDraft(afState.currentId);else afOpenDraft(id);break;
    case 'copy-draft':afCopyDraft(id);document.querySelector('#modal-root').innerHTML='';break;
    case 'details':afShowDetails(id);break;
    case 'close-view':afState.readOnly=false;afState.definition=null;afState.screen='catalog';afRenderCatalog();break;
    case 'history':afShowHistory(id);break;
    case 'suspend':if(flow){flow.suspended=true;afRecordHistory(flow,'Suspended for new use');afPersist();afRenderCatalog();}break;
    case 'resume':if(flow){flow.suspended=false;afRecordHistory(flow,'Resumed for new use');afPersist();afRenderCatalog();}break;
    case 'archive':if(flow){flow.archived=true;afRecordHistory(flow,'Archived; existing bindings preserved');afPersist();afRenderCatalog();}break;
    case 'unarchive':if(flow){flow.archived=false;afRecordHistory(flow,'Restored from archive');afPersist();afRenderCatalog();}break;
    case 'discard-draft':if(flow?.draft&&flow.published?.length){flow.draft=null;afRecordHistory(flow,'Draft changes discarded; published versions preserved');afPersist();afRenderCatalog();afToast('Draft changes discarded. Published versions remain available.');}break;
    case 'delete':if(flow&&afFlowStatus(flow)==='Draft'&&!flow.published?.length&&!afReferenceCount(flow)){afFlows=afFlows.filter(f=>f.id!==id);afPersist();afRenderCatalog();afToast('Draft deleted.');}else afToast('Only an unreferenced, never-published draft can be deleted.');break;
    case 'modal-close':document.querySelector('#modal-root').innerHTML='';break;
  }
}
function afHandleProperty(target){
  const prop=target.dataset.afProp,value=target.type==='checkbox'?target.checked:target.type==='number'?Number(target.value):target.value;
  if(target.dataset.afFlow){afState.definition[target.dataset.afFlow]=value;return;}
  if(target.dataset.afRoute){const route=afState.definition.routes.find(r=>r.id===target.dataset.afRoute);if(!route)return;if(prop==='isDefault'&&value)afState.definition.routes.forEach(r=>r.isDefault=r.id===route.id);else route[prop]=value;return;}
  if(target.dataset.afGroup){for(const route of afState.definition.routes){const group=route.groups.find(g=>g.id===target.dataset.afGroup);if(group){group[prop]=value;return;}}}
  if(target.dataset.afStep){const step=afFindStep(target.dataset.afStep);if(step){step[prop]=value;return;}}
  if(target.dataset.afApprover){for(const route of afState.definition.routes)for(const group of route.groups)for(const step of group.steps){const approver=step.approvers.find(a=>a.id===target.dataset.afApprover);if(approver){approver[prop]=value;if(prop==='sourceType'){approver.reference='';approver.committeeMode='Existing committee';approver.position='';}return;}}}
  if(target.dataset.afCondition){for(const route of afState.definition.routes)for(const condition of [...route.conditions,...route.groups.flatMap(g=>g.steps.flatMap(s=>s.conditions))])if(condition.id===target.dataset.afCondition){condition[prop]=value;if(prop==='source'){condition.field=afDefaultFields(value)[0]||'';condition.dataType=value==='Input parameter'?'Text':'Number';condition.operator=condition.dataType==='Number'?'greater than':'equals';condition.value='';}if(prop==='dataType'){condition.operator=afConditionOperators(value)[0];condition.value='';}return;}}
}
document.querySelector('#app-content').addEventListener('pointerdown',afDragDiagramNode);
document.querySelector('#app-content').addEventListener('pointermove',afMoveDiagramNode);
document.querySelector('#app-content').addEventListener('pointerup',afEndDiagramNode);
document.querySelector('#app-content').addEventListener('pointercancel',afEndDiagramNode);
document.addEventListener('click',event=>{
  const target=event.target.closest('[data-af-action],[data-af-filter],[data-af-page],[data-af-select-route],[data-af-view]');if(!target)return;
  if(afState.suppressDiagramClick){event.preventDefault();event.stopImmediatePropagation();afState.suppressDiagramClick=false;return;}
  if(target.dataset.afView){afState.view=target.dataset.afView;afRenderBuilder();return;}
  if(target.dataset.afFilter){afState.filter=target.dataset.afFilter;afState.page=1;afRenderCatalog();return;}
  if(target.dataset.afPage){afState.page=Number(target.dataset.afPage);afRenderCatalog();return;}
  if(target.dataset.afSelectRoute){afState.activeRouteId=target.dataset.afSelectRoute;afState.selectedStepId=null;afRenderBuilder();return;}
  event.preventDefault();afHandleAction(target);
});
document.addEventListener('input',event=>{
  const target=event.target;
  if(target.id==='af-search'){afState.search=target.value;afState.page=1;afRenderCatalog();const search=document.querySelector('#af-search');search?.focus();search?.setSelectionRange(target.value.length,target.value.length);return;}
  if(target.matches('[data-af-flow],[data-af-route],[data-af-group],[data-af-step],[data-af-approver],[data-af-condition]'))afHandleProperty(target);
  if(target.dataset.afSim){afState.simulationValues[target.dataset.afSim]=target.value;}
});
document.addEventListener('change',event=>{
  const target=event.target;
  if(target.id==='af-page-size'){afState.pageSize=Number(target.value)||10;afState.page=1;afRenderCatalog();return;}
  if(target.matches('[data-af-flow],[data-af-route],[data-af-group],[data-af-step],[data-af-approver],[data-af-condition]')){afHandleProperty(target);if(afState.screen==='builder')afRenderBuilder();return;}
  if(target.dataset.afSim)afState.simulationValues[target.dataset.afSim]=target.value;
});
document.querySelector('#modal-root').addEventListener('click',event=>{if(event.target.classList.contains('overlay'))document.querySelector('#modal-root').innerHTML='';});

// Replace the legacy sample names with pinned, published Approver Flow versions in Document Core.
if(typeof renderLayoutScreen==='function'){
  const afBaseRenderLayoutScreen=renderLayoutScreen;
  window.renderLayoutScreen=function(){
    afBaseRenderLayoutScreen();
    const select=document.querySelector('#approver-flow');if(!select||typeof working==='undefined'||!working)return;
    const current=String(working.approverFlow||'');
    const options=[`<option value="">Select an approver flow</option>`,`<option value="${AF_BINDING_NONE}" ${current===AF_BINDING_NONE?'selected':''}>No Approval Required</option>`];
    afFlows.filter(flow=>!flow.archived&&!flow.suspended).forEach(flow=>(flow.published||[]).forEach(version=>options.push(`<option value="${afEscape(flow.id+'@'+version.version)}" ${current===`${flow.id}@${version.version}`?'selected':''}>${afEscape(flow.name)} · v${version.version}${flow.isSample?' · Sample':''}</option>`)));
    if(current&&current!==AF_BINDING_NONE&&!options.some(option=>option.includes(`value="${afEscape(current)}"`))){
      const [flowId,versionText]=current.split('@'),boundFlow=afFind(flowId),boundVersion=boundFlow?.published?.find(version=>String(version.version)===versionText);
      if(boundFlow&&boundVersion)options.push(`<option value="${afEscape(current)}" selected disabled>${afEscape(boundFlow.name)} · v${afEscape(versionText)} (${boundFlow.suspended?'Suspended':'Archived'} · existing binding)</option>`);
      else options.push(`<option value="${afEscape(current)}" selected>Existing reference · ${afEscape(current)}</option>`);
    }
    select.innerHTML=options.join('');
    const label=select.closest('.aside-card')?.querySelector('label[for="approver-flow"]');if(label)label.textContent='Published approval definition';
    select.insertAdjacentHTML('afterend','<p class="af-binding-note">The selected Published version stays pinned until you change this binding.</p>');
    select.addEventListener('change',()=>{working.approverFlow=select.value;});
  };
}
