function ldWorkflowFor(project){
  if(project?.workflowSnapshot&&project.workflowId)return project.workflowSnapshot;
  const catalog=ldWorkflowCatalog();
  const selected=catalog.find(w=>w.id===(project.workflowId||project.workflow)||w.name===project.workflow);
  if(selected)return selected.status==='Active'?selected:null;
  return project.workflow?null:catalog.find(w=>w.status==='Active'&&w.isDefault)||null;
}
function ldProjectContext(project,doc){
  const budget=project.budget||project.amount||'0',amount=doc?.amount||'',context={
    'ctx:projectType':project.type||'Operational','ctx:budgetAmount':budget,
    'ctx:department':project.department||'','ctx:requester':project.owner||'',
    'Project type':project.type||'Operational','Project budget':budget,'Budget amount':budget,
    'Department':project.department||'','Requester':project.owner||'','Project owner':project.owner||'',
    'Document type':doc?.template||'','Requested amount':amount,'Amount':amount,
    'Expiry date':doc?.fieldValues?.['Expiry date']||''
  };
  for(const field of doc?.templateSnapshot?.fields||[]){const id=String(field.id||field.fieldCode||field.name),value=doc?.fieldValues?.[id];if(value!==undefined)context[field.name||field.label||id]=value;}
  return context;
}
function ldConditionValue(condition,context){
  const field=String(condition.field||'').trim(),key=field.toLowerCase();
  const aliases={'project budget':'ctx:budgetAmount','budget amount':'ctx:budgetAmount','project type':'ctx:projectType','department':'ctx:department','requester':'ctx:requester','project owner':'ctx:requester','document type':'Document type','requested amount':'Requested amount','amount':'Requested amount','expiry date':'Expiry date'};
  const exact=context[field]??context[aliases[key]]??context[key];
  return exact??Object.entries(context).find(([name])=>name.toLowerCase()===key)?.[1];
}
function ldConditionMatches(condition,context){
  const actual=ldConditionValue(condition,context),expected=condition.value??'',missing=actual===undefined||actual===null||actual==='';
  const op=String(condition.operator||'equals').toLowerCase().replace(/[_-]/g,' ');
  if(['is empty','isempty'].includes(op))return missing;
  if(['is not empty','isnotempty'].includes(op))return !missing;
  if(missing){if(condition.onMissing==='use default')return ldConditionMatches({...condition,field:'',value:condition.defaultValue,onMissing:'stop'},{'':condition.defaultValue});return false;}
  const a=String(actual).toLowerCase(),b=String(expected).toLowerCase(),n=Number(actual),m=Number(expected);
  if(['not equals','not equals to','notequals','is not'].includes(op))return a!==b;
  if(['greater than','greaterthan','>'].includes(op))return Number.isFinite(n)&&Number.isFinite(m)&&n>m;
  if(['greater than or equal to','greater or equal','greaterorequal','greaterthanorequal','>='].includes(op))return Number.isFinite(n)&&Number.isFinite(m)&&n>=m;
  if(['less than','lessthan','<'].includes(op))return Number.isFinite(n)&&Number.isFinite(m)&&n<m;
  if(['less than or equal to','less or equal','lessorequal','lessthanorequal','<='].includes(op))return Number.isFinite(n)&&Number.isFinite(m)&&n<=m;
  if(op==='contains')return a.includes(b);
  if(op==='before'||op==='after'){const x=Date.parse(actual),y=Date.parse(expected);return Number.isFinite(x)&&Number.isFinite(y)&&(op==='before'?x<y:x>y);}
  return a===b;
}
function ldRuleMatch(groups,context){
  if(!Array.isArray(groups)||!groups.length)return true;
  return groups.some(group=>{const results=(group.conditions||[]).map(condition=>ldConditionMatches(condition,context));return group.join==='OR'?results.some(Boolean):results.every(Boolean);});
}
function ldConditionsMatch(owner,context){
  const conditions=owner?.conditions||[],results=conditions.map(condition=>ldConditionMatches(condition,context));
  return !results.length||(owner.conditionLogic==='OR'?results.some(Boolean):results.every(Boolean));
}
function ldLegacyConditionMatch(text,context){
  const match=String(text||'').match(/^(.+?)\s+(?:is\s+)?(at most|no more than|less than or equal to|less than|greater than or equal to|at least|greater than|equals?|is not|not equals)\s+([\d,]+(?:\.\d+)?)$/i);
  if(!match)return false;
  const operators={'at most':'lessThanOrEqual','no more than':'lessThanOrEqual','less than or equal to':'lessThanOrEqual','less than':'lessThan','greater than or equal to':'greaterThanOrEqual','at least':'greaterThanOrEqual','greater than':'greaterThan','equal':'equals','equals':'equals','is not':'notEquals','not equals':'notEquals'};
  return ldConditionMatches({field:match[1].trim(),operator:operators[match[2].toLowerCase()]||'equals',value:match[3].replace(/,/g,'')},context);
}
function ldConnectorMatches(connector,context){
  const usable=connector.conditions?.some(group=>group.conditions?.some(condition=>condition.field));
  if(usable)return ldRuleMatch(connector.conditions,context);
  if(typeof connector.legacyCondition==='string'&&connector.legacyCondition.trim())return ldLegacyConditionMatch(connector.legacyCondition,context);
  if(connector.condition&&typeof connector.condition==='object')return ldRuleMatch([connector.condition],context);
  if(typeof connector.condition==='string'&&connector.condition.trim())return ldLegacyConditionMatch(connector.condition,context);
  if(connector.conditions?.length)return ldRuleMatch(connector.conditions,context);
  return false;
}
function ldPinApprovalFlow(reference){
  const match=ldFindApprovalDefinition(reference);
  if(!match)return {reference,snapshot:null};
  return {reference:match.flow.id+'@'+match.version.version,snapshot:{flowId:match.flow.id,flowName:match.flow.name,version:match.version.version,definition:ldCopy(match.definition)}};
}
function ldChooseAlternative(routes,context,label){
  const alternatives=routes.filter(c=>c.type==='Alternative'),matched=alternatives.filter(c=>!c.isDefault&&ldConnectorMatches(c,context));
  if(matched.length>1)throw new Error((label||'Workflow')+' has overlapping routes for this project. Update the conditions so only one route matches.');
  const selected=matched[0]||alternatives.find(c=>c.isDefault);
  if(!selected)throw new Error((label||'Workflow')+' has no matching route or default fallback.');
  return [selected];
}
function ldStartProjectWorkflow(project){
  const workflow=ldWorkflowFor(project),context=ldProjectContext(project);
  if(!workflow){project.workflowRun={status:'No active workflow',requiredDocuments:[],context};return false;}
  const snapshot=ldCopy(workflow),start=snapshot.nodes?.find(node=>node.type==='start');
  if(!start){project.workflowId=workflow.id;project.workflowVersion=workflow.version;project.workflowSnapshot=snapshot;project.workflowRun={workflowId:workflow.id,workflowVersion:workflow.version,workflowSnapshot:snapshot,status:'In progress',requiredDocuments:[],context,started:ldDate(),legacy:true};return true;}
  if(!ldRuleMatch(start.conditions||[],context)){project.workflowRun={status:'Entry rule not matched',requiredDocuments:[],context};return false;}
  const outgoing=new Map();(snapshot.connectors||[]).forEach(connector=>{if(!outgoing.has(connector.from))outgoing.set(connector.from,[]);outgoing.get(connector.from).push(connector);});
  const queue=[start.id],seen=new Set(),selectedConnectors=new Set(),required=[];
  while(queue.length){const id=queue.shift();if(!id||seen.has(id))continue;seen.add(id);const node=snapshot.nodes.find(item=>item.id===id);if(!node)continue;
    if(node.type==='step'&&ldConditionsMatch(node,context))for(const doc of node.docs||[])if(doc.documentId&&!required.some(item=>item.documentId===doc.documentId&&item.nodeId===node.id)){
      const defaultFlow=doc.versionSnapshot?.approvalFlow||doc.versionSnapshot?.approverFlow||doc.approval||'',override=doc.approverFlowOverride||'',pinned=ldPinApprovalFlow(override||defaultFlow);
      required.push({documentId:doc.documentId,nodeId:node.id,stepName:node.name,versionNumber:doc.versionNumber,versionSnapshot:doc.versionSnapshot,approverFlowOverride:override?pinned.reference:'',approvalFlowReference:pinned.reference,approvalFlowSnapshot:pinned.snapshot});
    }
    const routes=outgoing.get(id)||[];let selected=routes;
    if(routes.some(connector=>connector.type==='Alternative'))selected=ldChooseAlternative(routes,context,node.name);
    else if(routes.some(connector=>connector.type==='Parallel split'))selected=routes.filter(connector=>connector.type==='Parallel split');
    for(const connector of selected){selectedConnectors.add(connector.id);queue.push(connector.to);}
  }
  const pathNodeIds=[...seen];
  project.workflowId=workflow.id;project.workflowVersion=workflow.version;project.workflowSnapshot=snapshot;
  project.workflowRun={workflowId:workflow.id,workflowVersion:workflow.version,workflowSnapshot:snapshot,status:'In progress',requiredDocuments:required,pathNodeIds,selectedConnectorIds:[...selectedConnectors],context,started:ldDate()};
  ldSyncWorkflowProgress(project);
  return true;
}
function ldSyncWorkflowProgress(project){
  const run=project?.workflowRun;if(!run)return;
  const workflow=run.workflowSnapshot||project.workflowSnapshot,required=run.requiredDocuments||[],documents=ld.documents.filter(doc=>doc.projectId===project.id);
  const documentComplete=item=>documents.some(doc=>doc.templateId===item.documentId&&(!item.nodeId||doc.workflowNodeId===item.nodeId)&&doc.status==='Complete');
  const allRequiredComplete=required.every(documentComplete);
  if(!workflow?.nodes?.length){run.status=allRequiredComplete&&(!run.legacy||documents.length>0&&documents.every(doc=>doc.status==='Complete'))?'Complete':'In progress';return;}
  const allowed=new Set(run.pathNodeIds||[]),selected=new Set(run.selectedConnectorIds||[]),incoming=new Map();
  (workflow.connectors||[]).filter(connector=>selected.has(connector.id)).forEach(connector=>{if(!incoming.has(connector.to))incoming.set(connector.to,[]);incoming.get(connector.to).push(connector);});
  const start=workflow.nodes.find(node=>node.type==='start'),queue=start?[start.id]:[],visited=new Set(),complete=new Set(),active=new Set(),waiting=new Set(),ends=workflow.nodes.filter(node=>node.type==='end'&&allowed.has(node.id));
  while(queue.length){const id=queue.shift();if(visited.has(id)||!allowed.has(id))continue;visited.add(id);const node=workflow.nodes.find(item=>item.id===id);if(!node)continue;
    if(node.type==='step'){const nodeDocs=required.filter(item=>item.nodeId===id);if(nodeDocs.some(item=>!documentComplete(item))){active.add(id);continue;}}
    complete.add(id);
    const routes=(workflow.connectors||[]).filter(connector=>connector.from===id&&selected.has(connector.id));
    for(const connector of routes){const target=workflow.nodes.find(item=>item.id===connector.to);if(!target)continue;
      if(connector.type==='Parallel join'){const joinSources=(incoming.get(target.id)||[]).filter(item=>item.type==='Parallel join').map(item=>item.from);if(joinSources.some(source=>!complete.has(source))){waiting.add(target.id);continue;}}
      queue.push(target.id);
    }
    for(const targetId of [...waiting]){const sources=(incoming.get(targetId)||[]).filter(item=>item.type==='Parallel join').map(item=>item.from);if(sources.length&&sources.every(source=>complete.has(source))){waiting.delete(targetId);queue.push(targetId);}}
  }
  run.completedNodeIds=[...complete];run.activeNodeIds=[...active];run.waitingNodeIds=[...waiting];
  run.status=ends.length?ends.every(node=>complete.has(node.id))&&allRequiredComplete?'Complete':'In progress':allRequiredComplete?'Complete':'In progress';
}
function ldFindApprovalDefinition(reference){
  if(typeof afFlows==='undefined'||!reference)return null;
  const value=String(reference),exact=afFlows.find(item=>!item.archived&&!item.suspended&&(item.id===value||item.name===value)),idVersion=value.match(/^([^@]+)@(\d+)$/),labelVersion=value.match(/^(.*?)\s+[·-]\s+v?(\d+)$/i),id=idVersion?.[1],name=labelVersion?.[1];
  const flow=exact||afFlows.find(item=>!item.archived&&!item.suspended&&(item.id===id||item.name===name||value.startsWith(item.name+' ·')));
  const versionNo=Number(idVersion?.[2]||labelVersion?.[2]),version=flow?.published?.find(item=>versionNo&&Number(item.version)===versionNo)||(versionNo?null:flow?.published?.slice().sort((a,b)=>b.version-a.version)[0]);
  return flow&&version?{flow,version,definition:version.definition}:null;
}
function ldApproverUsers(approver,project){
  let users=[];
  if(approver.sourceType==='User')users=ld.users.filter(user=>user.name===approver.reference);
  else if(approver.sourceType==='Department')users=ld.users.filter(user=>user.department===approver.reference);
  else if(approver.sourceType==='Role'){
    const reference=String(approver.reference||'');
    if(/project manager/i.test(reference)){const owner=ld.users.find(user=>user.name===project?.owner);users=owner?[owner]:[];}
    else if(/department head/i.test(reference)){const manager=ld.departments.find(department=>department.name===project?.department)?.manager;users=ld.users.filter(user=>user.name===manager);}
    else if(/procurement reviewer/i.test(reference)){users=ld.users.filter(user=>user.department===project?.department&&user.role==='Project Member');}
    else if(/finance reviewer/i.test(reference)){users=ld.users.filter(user=>user.role==='Approver'&&user.department==='Finance');}
    else users=ld.users.filter(user=>user.role===reference);
  }
  return users.filter(user=>user.status==='Active');
}
function ldApprovalTasksFor(doc,groupIndex){
  const group=doc.approvalSnapshot?.groups[groupIndex];if(!group)return[];
  const indices=group.mode==='Parallel'?group.steps.map((step,index)=>step.status==='Pending'?index:-1).filter(index=>index>=0):[Number(group.currentStep)||0];
  const created=[];return indices.flatMap(stepIndex=>{const step=group.steps[stepIndex];return (step?.approvers||[]).map(user=>{const task={id:ldId('TSK',ld.tasks.concat(created)),title:step.name,documentId:doc.id,projectId:doc.projectId,approverUserId:user.id,assigneeRole:user.role,assignee:user.name,status:'Pending',due:'20 Dec 2026',groupIndex,stepIndex,approvalRule:step.rule};created.push(task);return task;});});
}
function ldTaskVisible(task){return task?.status==='Pending correction'?task.assignee===ldUser().name||ldIsDelegated(task):task?.approverUserId?task.approverUserId===ldUser().id||ldIsDelegated(task):task?.assigneeRole===ldRole()||task?.assignee===ldUser().name||ldIsDelegated(task);}
function ldCanActOnTask(task){return !!task&&task.status==='Pending'&&ldTaskVisible(task);}
function ldActivateApprovalGroup(doc,groupIndex){
  const run=doc.approvalSnapshot;run.currentGroup=groupIndex;
  if(groupIndex>=run.groups.length){run.status='Complete';doc.status='Complete';doc.updated=ldDate();doc.history.unshift({action:'Approved',by:ldUser().name,date:ldDate()});ldSyncWorkflowProgress(ld.projects.find(project=>project.id===doc.projectId));return;}
  const group=run.groups[groupIndex];if(group.status==='Skipped'){ldActivateApprovalGroup(doc,groupIndex+1);return;}
  group.status='Pending';group.currentStep=group.steps.findIndex(step=>step.status==='Pending');
  if(group.currentStep<0){group.status='Complete';ldActivateApprovalGroup(doc,groupIndex+1);return;}
  ld.tasks.push(...ldApprovalTasksFor(doc,groupIndex));
}
function ldConditionsForApproverFlow(definition,project,doc){
  const context=ldProjectContext(project,doc),routes=definition.routes||[],matches=routes.filter(route=>!route.isDefault&&ldConditionsMatch(route,context));
  if(matches.length>1)throw new Error('More than one Approver Flow route matches this document. Simplify the route conditions.');
  const route=matches[0]||routes.find(item=>item.isDefault);
  if(!route)throw new Error('The selected Approver Flow has no matching route or default fallback.');
  return {route,context};
}
function ldCreateApprovalTasks(doc,template,override='',project,definitionSnapshot=null){
  const reference=override||template?.approvalFlow||'',match=definitionSnapshot?.definition?{flow:{id:definitionSnapshot.flowId,name:definitionSnapshot.flowName},version:{version:definitionSnapshot.version},definition:definitionSnapshot.definition}:ldFindApprovalDefinition(reference);let groups,snapshot={};
  if(reference&&!match&&!/^no approval required$/i.test(reference))throw new Error('The selected Approver Flow version is unavailable. Choose an available published version.');
  if(match){
    const resolved=ldConditionsForApproverFlow(match.definition,project,doc),route=resolved.route;
    groups=(route.groups||[]).map(group=>({name:group.name,mode:group.mode==='Parallel'?'Parallel':'Sequential',completionRule:group.completionRule||'All',threshold:Number(group.threshold)||1,status:'Pending',currentStep:0,steps:(group.steps||[]).map(step=>{
      const included=ldConditionsMatch(step,resolved.context),approvers=included?(step.approvers||[]).flatMap(approver=>ldApproverUsers(approver,project).map(user=>({id:user.id,name:user.name,role:user.role}))):[],rule=step.approvalRule||'All',threshold=Number(step.threshold)||1;
      if(included&&!approvers.length)throw new Error('The selected Approver Flow has a step with no available user. Update its approver source before submitting.');
      if(included&&rule==='At least N'&&threshold>approvers.length)throw new Error(step.name+' needs '+threshold+' approvals, but only '+approvers.length+' eligible approver(s) are available.');
      return {name:step.name,rule,threshold,approvers,approvedIds:[],status:included?'Pending':'Skipped'};
    })}));
    groups.forEach(group=>{if(group.steps.every(step=>step.status==='Skipped'))group.status='Skipped';const activeSteps=group.steps.filter(step=>step.status!=='Skipped').length;if(group.mode==='Parallel'&&group.completionRule==='At least N'&&activeSteps<group.threshold)throw new Error(group.name+' needs '+group.threshold+' active approval steps, but fewer match the project.');});
    snapshot={flowId:match.flow.id,flowName:match.flow.name,version:match.version.version,routeId:resolved.route.id,routeName:resolved.route.name,definition:ldCopy(match.definition),context:resolved.context};
  }else if(/^no approval required$/i.test(reference)){
    groups=[];snapshot={reference:'No approval required',context:ldProjectContext(project,doc)};
  }else{
    const manager=ld.departments.find(department=>department.name===project?.department)?.manager,user=ld.users.find(item=>item.name===manager&&item.status==='Active');
    if(!user)throw new Error('No active approver is configured for this project department. Configure a department manager or select a published Approver Flow.');
    groups=[{name:'Department manager review',mode:'Sequential',completionRule:'All',threshold:1,status:'Pending',currentStep:0,steps:[{name:'Department manager review',rule:'All',threshold:1,approvers:[{id:user.id,name:user.name,role:user.role}],approvedIds:[],status:'Pending'}]}];
    snapshot={reference:'Department manager',context:ldProjectContext(project,doc)};
  }
  doc.approvalSnapshot={...snapshot,groups,status:'Pending',currentGroup:0,decisions:[]};
  if(groups.every(group=>group.status==='Skipped')){doc.approvalSnapshot.status='Complete';doc.status='Complete';doc.updated=ldDate();doc.history.unshift({action:'Completed without approval',by:ldUser().name,date:ldDate()});return[];}
  return ldApprovalTasksFor(doc,0);
}
function ldApproveTask(task){
  if(!ldCanActOnTask(task))return false;
  const doc=ld.documents.find(item=>item.id===task.documentId);if(!doc)return false;
  const run=doc.approvalSnapshot;
  if(!run?.groups?.length){doc.status='Complete';doc.updated=ldDate();doc.history.unshift({action:'Approved',by:ldUser().name,date:ldDate()});ld.tasks=ld.tasks.filter(item=>item.id!==task.id);ldSyncWorkflowProgress(ld.projects.find(project=>project.id===doc.projectId));return true;}
  const groupIndex=Number(task.groupIndex??run.currentGroup??0),group=run.groups[groupIndex],step=group?.steps[Number(task.stepIndex)];
  if(!group||!step||groupIndex!==Number(run.currentGroup||0)||step.status!=='Pending')return false;
  const approverId=task.approverUserId||ldUser().id;step.approvedIds=step.approvedIds||[];
  if(!step.approvedIds.includes(approverId))step.approvedIds.push(approverId);
  run.decisions.push({group:group.name,step:step.name,by:ldUser().name,actingFor:approverId!==ldUser().id?task.assignee:'',date:ldDate(),decision:'Approve'});
  ld.tasks=ld.tasks.filter(item=>item.id!==task.id);
  const needed=step.rule==='Any one'?1:step.rule==='At least N'?Math.max(1,step.threshold):step.approvers.length;
  if(step.approvedIds.length<needed)return true;
  step.status='Complete';ld.tasks=ld.tasks.filter(item=>!(item.documentId===doc.id&&Number(item.groupIndex)===groupIndex&&Number(item.stepIndex)===Number(task.stepIndex)));
  if(group.mode==='Parallel'){
    const complete=group.steps.filter(item=>item.status==='Complete').length,required=group.completionRule==='Any one'?1:group.completionRule==='At least N'?Math.max(1,group.threshold):group.steps.filter(item=>item.status!=='Skipped').length;
    if(complete<required)return true;
    ld.tasks=ld.tasks.filter(item=>!(item.documentId===doc.id&&Number(item.groupIndex)===groupIndex));
    group.steps.filter(item=>item.status==='Pending').forEach(item=>item.status='Skipped');
    group.status='Complete';ldActivateApprovalGroup(doc,groupIndex+1);return true;
  }
  const nextStep=group.steps.findIndex((item,index)=>index>Number(task.stepIndex)&&item.status==='Pending');
  if(nextStep>=0){group.currentStep=nextStep;ld.tasks.push(...ldApprovalTasksFor(doc,groupIndex));return true;}
  group.status='Complete';ldActivateApprovalGroup(doc,groupIndex+1);return true;
}
function ldTasks(){
  const mine=ld.tasks.filter(ldTaskVisible),rows=mine.map(task=>{const doc=ld.documents.find(item=>item.id===task.documentId),project=ld.projects.find(item=>item.id===task.projectId),actions=task.status==='Pending correction'?'<button class="button" data-live-action="correct" data-id="'+ldEsc(task.id)+'">Open to correct</button>':'<button class="button primary" data-live-action="approve" data-id="'+ldEsc(task.id)+'">Approve</button><button class="button" data-live-action="return" data-id="'+ldEsc(task.id)+'">Return</button>';return '<tr><td><strong>'+ldEsc(task.title)+'</strong><small class="live-subcell">'+ldEsc(task.id)+'</small></td><td>'+ldEsc(doc?.title||'—')+'</td><td>'+ldEsc(project?.name||'—')+'</td><td>'+ldEsc(task.due)+'</td><td>'+ldStatus(task.status)+'</td><td><div class="live-row-actions">'+actions+'</div></td></tr>';}).join('');
  ldPage('SCR-021',ldHeading('SCR-021','Work assigned to the selected demo user. Actions update local records.',ldRoute('Create document','SCR-100','primary'))+ldNotice()+'<div class="live-card"><div class="live-card-heading"><div><h2>My tasks</h2><p>'+ldEsc(ldUser().name)+' · '+ldEsc(ldRole())+'</p></div><span class="live-count large">'+mine.length+' tasks</span></div>'+(rows?'<div class="live-table-wrap"><table class="live-table"><thead><tr><th>Task</th><th>Document</th><th>Project</th><th>Due</th><th>Status</th><th>Action</th></tr></thead><tbody>'+rows+'</tbody></table></div>':'<div class="live-empty"><strong>No tasks assigned</strong><span>Switch demo users to view the next step.</span></div>')+'</div>');
}
