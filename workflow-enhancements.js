/* Workflow Builder interaction layer: shared model, pinned references, validation and simulation. */
const WF_DOC_KEY = "edoc-document-core-mockup-v1";
const wfBaseRender = wfRender;
const wfUiExtras = {zoom:1, context:{}, missing:{}, simulationPending:null};

function wfEnhanceEsc(value){ return wfEscape(value); }
function wfReadDocuments(){
  try { if(typeof docs!=="undefined"&&Array.isArray(docs))return docs;const value=JSON.parse(localStorage.getItem(WF_DOC_KEY)||"[]"); return Array.isArray(value)?value:[]; } catch { return []; }
}
function wfLatestPublished(doc){
  const versions=Array.isArray(doc&&doc.versions)?doc.versions:[];
  return [...versions].reverse().find(v=>v.status==="Published")||null;
}
function wfAvailableDocuments(){
  return wfReadDocuments().filter(d=>d.coreStatus!=="Inactive").map(doc=>{
    const version=wfLatestPublished(doc);
    if(!version||version.fieldsSaved===false)return null;
    return {doc:doc,version:version};
  }).filter(Boolean);
}
function wfAvailableApproverFlows(){
  const flows=typeof afFlows==="undefined"?[]:afFlows;
  return flows.filter(flow=>!flow.archived&&!flow.suspended&&flow.published?.length).map(flow=>({flow,version:typeof afLatest==="function"?afLatest(flow):flow.published.slice().sort((a,b)=>b.version-a.version)[0]})).filter(item=>item.version?.status==="Published");
}
function wfApproverFlowLabel(item){
  const override=wfAvailableApproverFlows().find(entry=>entry.flow.id===item.approverFlowOverride);
  return override?override.flow.name+" · v"+override.version.version:item.defaultApproverFlow||item.approval||"No approval required";
}
function wfDocLabel(doc,version){
  return (doc.name||doc.id)+(doc.short?" · "+doc.short:"")+" · v"+version.number;
}
function wfPinnedDocument(doc,version){
  const approval=version.approvalFlow||version.approverFlow||"No approval required";
  return {id:wfId(),documentId:doc.id,documentName:doc.name||doc.id,shortName:doc.short||"",versionNumber:version.number,document:wfDocLabel(doc,version),required:true,approval:approval,defaultApproverFlow:approval,approverFlowOverride:"",versionSnapshot:wfClone(version)};
}
function wfJoinMode(value){
  const mode=String(value||"ALL").toUpperCase();
  return mode.includes("ANY")?"ANY":mode.includes("THRESH")?"THRESHOLD":"ALL";
}
function wfGroups(groups){
  if(!Array.isArray(groups))return [];
  return groups.map(group=>{
    const raw=group.conditions||group.rows||[];
    return {id:group.id||wfId(),join:(group.join==="OR"||group.operator==="OR")?"OR":"AND",conditions:raw.map(c=>({id:c.id||wfId(),field:c.field||c.sourceField||c.fieldId||"",operator:c.operator||"equals",value:c.value??"",onMissing:c.onMissing||c.missingBehavior||"stop",defaultValue:c.defaultValue??""}))};
  });
}
function wfNormalizeWorkflow(source,createGraph){
  const wf=wfClone(source||{});
  wf.id=wf.id||wfId();wf.name=wf.name||"Untitled workflow";wf.scope=wf.scope==="Standalone"?"Standalone":"Project-based";wf.status=wf.status||"Draft";wf.version=wf.version||"Draft";
  wf.nodes=Array.isArray(wf.nodes)?wf.nodes:[];wf.connectors=Array.isArray(wf.connectors)?wf.connectors:[];
  if(!wf.nodes.length&&createGraph){
    const built=wfFreshGraph(wf.scope,wf.name);wf.nodes=built.nodes;wf.connectors=built.connectors;
  }
  const seen=new Set();
  wf.nodes.forEach(n=>{n.id=n.id||wfId();if(seen.has(n.id))n.id=wfId();seen.add(n.id);n.type=n.type||"step";n.name=n.name||({start:"Workflow start",step:"Document step",branch:"Condition",end:"Workflow complete"}[n.type]||"Workflow item");n.x=Number.isFinite(Number(n.x))?Number(n.x):50;n.y=Number.isFinite(Number(n.y))?Number(n.y):Math.min(88,12+wf.nodes.indexOf(n)*18);});
  const start=wf.nodes.find(n=>n.type==="start");
  if(start){
    const legacy=wf.rootConditions||wf.rootGroups||wf.conditions;
    if(!start.conditions&&legacy)start.conditions=legacy;
    start.conditions=wfGroups(start.conditions||[]);
  }
  wf.nodes.forEach(n=>{
    if(n.type==="step"){
      n.docs=Array.isArray(n.docs)?n.docs:[];
      n.docs=n.docs.map(old=>{
        const item=typeof old==="string"?{document:old}:old;
        item.id=item.id||wfId();
        item.documentId=item.documentId||item.docId||"";
        item.versionNumber=item.versionNumber||item.version||"";
        item.documentName=item.documentName||item.name||String(item.document||"").replace(/\s*·\s*[^·]+$/,"");
        item.required=item.required!==false;
        const minimum=Number(item.min);item.min=Number.isInteger(minimum)&&minimum>=0?minimum:(item.required?1:0);
        if(item.max===null||item.max===""||item.max==="Unlimited")item.max=null;
        else {const maximum=Number(item.max);item.max=Number.isInteger(maximum)&&maximum>=0?maximum:1;}
        if(item.documentId&&!item.versionSnapshot){const doc=wfReadDocuments().find(d=>d.id===item.documentId);const version=doc&&doc.versions.find(v=>String(v.number)===String(item.versionNumber));if(version){item.versionSnapshot=wfClone(version);item.documentName=doc.name;item.shortName=doc.short||"";item.approval=item.approval||version.approvalFlow||"No approval required";}}
        if(!item.documentId){
          const match=wfAvailableDocuments().find(entry=>entry.doc.name===item.documentName||wfDocLabel(entry.doc,entry.version)===item.document);
          if(match){const pinned=wfPinnedDocument(match.doc,match.version);Object.assign(item,pinned,{id:item.id,required:item.required,min:item.min,max:item.max});}
        }
        item.defaultApproverFlow=item.defaultApproverFlow||item.versionSnapshot?.approvalFlow||item.versionSnapshot?.approverFlow||item.approval||"No approval required";item.approverFlowOverride=item.approverFlowOverride||"";item.approval=wfApproverFlowLabel(item);item.versionSnapshot=item.versionSnapshot||null;
        return item;
      });
      n.conditions=wfGroups(n.conditions||[]);
      n.skipWhen=n.skipWhen||"continue";
      n.instanceLimit=n.instanceLimit??"";
    }
    if(n.type==="branch"||n.type==="end"){n.conditions=wfGroups(n.conditions||[]);}
  });
  wf.connectors.forEach(c=>{
    c.id=c.id||wfId();c.type=c.type||"Sequential";c.trigger=c.trigger||"When source completes";c.label=c.label||c.type;
    if(c.condition&&typeof c.condition==="string"){c.legacyCondition=c.condition;c.condition=null;}
    const routeGroups=Array.isArray(c.conditions)?c.conditions:c.condition?[{id:wfId(),join:"AND",conditions:[c.condition]}]:[];
    c.conditions=wfGroups(routeGroups);c.condition=null;
    if(c.type==="Alternative"&&!c.isDefault&&!c.conditions.length)c.conditions=[{id:wfId(),join:"AND",conditions:[{id:wfId(),field:"",operator:"equals",value:"",onMissing:"stop"}]}];
    c.joinRule=wfJoinMode(c.joinRule);c.joinThreshold=Number(c.joinThreshold)||1;
  });
  if(start)wf.rootConditions=wfClone(start.conditions||[]);
  return wf;
}
function wfFreshGraph(scope,name){
  scope="Project-based";
  const start=wfId(),step=wfId(),end=wfId(),available=wfAvailableDocuments()[0];
  const docs=available?[wfPinnedDocument(available.doc,available.version)]:[];
  const nodes=[
    {id:start,type:"start",name:"Project submitted",scope:scope,conditions:[],x:50,y:12},
    {id:step,type:"step",name:"Review request",docs:docs,x:50,y:48},
    {id:end,type:"end",name:"Workflow complete",endCondition:"All required documents completed",x:50,y:83}
  ];
  return {nodes:nodes,connectors:[{id:wfId(),from:start,to:step,type:"Sequential",trigger:"Start",label:"Start"},{id:wfId(),from:step,to:end,type:"Sequential",trigger:"When source completes",label:"Complete"}]};
}
function wfNewWorkflow(scope,source){
  if(source?.scope!=="Standalone"&&source)return wfMakeDraftCopy(source);
  scope="Project-based";
  const graph=wfFreshGraph(scope,"");
  return {id:wfId(),name:"New workflow",scope:scope,status:"Draft",version:"Draft",nodes:graph.nodes,connectors:graph.connectors,updated:"Not saved yet",by:"Admin User",instances:0,publishedVersions:[]};
}
function wfRegenerateIds(wf){
  const map=new Map(),docMap=new Map();
  wf.nodes.forEach(n=>{const old=n.id;n.id=wfId();map.set(old,n.id);(n.docs||[]).forEach(d=>{const oldDoc=d.id;d.id=wfId();docMap.set(oldDoc,d.id);});(n.conditions||[]).forEach(g=>{g.id=wfId();(g.conditions||[]).forEach(c=>c.id=wfId());});});
  wf.nodes.forEach(n=>(n.conditions||[]).forEach(g=>(g.conditions||[]).forEach(c=>{if(c.field&&c.field.startsWith("doc:")){const parts=c.field.split(":");if(docMap.has(parts[1]))c.field="doc:"+docMap.get(parts[1])+":"+parts.slice(2).join(":");}})));
  wf.connectors.forEach(c=>{c.id=wfId();c.from=map.get(c.from)||c.from;c.to=map.get(c.to)||c.to;(c.conditions||[]).forEach(g=>{g.id=wfId();(g.conditions||[]).forEach(condition=>{condition.id=wfId();if(condition.field&&condition.field.startsWith("doc:")){const parts=condition.field.split(":");if(docMap.has(parts[1]))condition.field="doc:"+docMap.get(parts[1])+":"+parts.slice(2).join(":");}});});});
  wf.id=wfId();return wf;
}
function wfMakeDraftCopy(source){
  let wf=wfNormalizeWorkflow(source,true);wf=wfRegenerateIds(wf);wf.name=(source.name||"Workflow")+" (Draft)";wf.status="Draft";wf.version="Draft";wf.published=false;wf.updated="Not saved yet";wf.by="Admin User";wf.isDefault=false;
  return wf;
}
function wfUpsertCatalog(status){
  if(!wfUi.workflow)return;
  const wf=wfNormalizeWorkflow(wfUi.workflow,true);wfUi.workflow=wf;
  const existing=wfCatalog.find(item=>item.id===wf.id)||{};
  const now=new Date();const stamp=now.toLocaleDateString("en-GB",{day:"2-digit",month:"short",year:"numeric"})+" · "+now.toLocaleTimeString("en-GB",{hour:"2-digit",minute:"2-digit"});
  wf.status=status||"Draft";wf.version=status==="Draft"?"Draft":wf.version;wf.documents=wf.nodes.filter(n=>n.type==="step").reduce((sum,n)=>sum+(n.docs||[]).length,0);wf.updated=stamp;wf.by="Admin User";wf.published=wf.status==="Active";
  const row=Object.assign({},existing,wf,{name:wf.name||"Untitled workflow",status:wf.status,version:wf.version,instances:existing.instances||0});
  const i=wfCatalog.findIndex(item=>item.id===wf.id);if(i<0)wfCatalog.unshift(row);else wfCatalog[i]=row;wfPersist();
}
function wfStart(){
  wfUi.workflow=wfNormalizeWorkflow(wfNewWorkflow("Project-based"),true);wfUi.step=1;wfUi.view="diagram";wfUi.selectedNode=wfUi.workflow.nodes.find(n=>n.type==="start").id;wfUi.selectedConnector=null;wfUi.simulation=null;wfUiExtras.context={};document.querySelector("#modal-root").innerHTML="";wfRender();
}
function wfOpenItem(id){
  const item=wfCatalog.find(row=>row.id===id);if(!item||item.scope==="Standalone")return;
  if(item.status==="Draft"){wfUi.workflow=wfNormalizeWorkflow(item,true);wfUi.step=1;wfUi.view="diagram";wfUi.selectedNode=wfUi.workflow.nodes.find(n=>n.type==="start")?.id||wfUi.workflow.nodes[0]?.id;wfUi.selectedConnector=null;wfUi.simulation=null;wfRender();}
  else wfShowDetails(item);
}
function wfFieldCatalog(beforeNodeId){
  const fields=[];
  fields.push({id:"ctx:projectType",name:"Project type",type:"Selection",options:["Capital project","Operational","Purchase Request"]},{id:"ctx:budgetAmount",name:"Budget amount",type:"Number"},{id:"ctx:department",name:"Department",type:"Selection",options:["Finance","Operations","Human Resources"]},{id:"ctx:requester",name:"Requester",type:"Text"});
  const workflow=wfUi.workflow,allowed=new Set();
  if(beforeNodeId&&workflow){const visited=new Set(),queue=[beforeNodeId];while(queue.length){const id=queue.shift();if(visited.has(id))continue;visited.add(id);workflow.connectors.filter(c=>c.to===id).forEach(c=>{const previous=workflow.nodes.find(n=>n.id===c.from);if(previous?.type==="step")allowed.add(previous.id);queue.push(c.from);});}}
  workflow.nodes.filter(n=>n.type==="step"&&(!beforeNodeId||allowed.has(n.id))).forEach(n=>(n.docs||[]).forEach(d=>{
    ((d.versionSnapshot&&d.versionSnapshot.fields)||[]).forEach(f=>fields.push({id:"doc:"+d.id+":"+String(f.id||f.fieldCode||f.name),name:f.name+" · "+d.documentName,type:f.type||"Text",options:f.options||[]}));
  }));
  return fields;
}
function wfConditionOperatorOptions(field){
  const type=String(field&&field.type||"Text").toLowerCase();
  if(type.includes("date")||type.includes("time"))return ["equals","notEquals","before","onOrBefore","after","onOrAfter","isEmpty","isNotEmpty"];
  if(type.includes("number")||type.includes("percent"))return ["equals","notEquals","greaterThan","greaterOrEqual","lessThan","lessOrEqual","isEmpty","isNotEmpty"];
  if(type.includes("selection")||type.includes("dropdown")||type.includes("radio")||type.includes("checkbox"))return ["equals","notEquals","isEmpty","isNotEmpty"];
  return ["equals","notEquals","contains","isEmpty","isNotEmpty"];
}
function wfConditionEditor(groups,owner,ownerId){
  const connector=owner==="connector"&&wfUi.workflow.connectors.find(c=>c.id===ownerId),fields=wfFieldCatalog(connector?.from||(owner==="start"?ownerId:undefined));
  if(!groups.length)return '<div class="wf-condition-empty">No conditions. This rule always matches.</div>';
  const rendered='<div class="wf-condition-groups">'+groups.map((g,gi)=>{
    const rows=(g.conditions||[]).map(c=>{
      const field=fields.find(f=>f.id===c.field);
      const fieldOptions=fields.map(f=>'<option value="'+wfEscape(f.id)+'" '+(c.field===f.id?"selected":"")+'>'+wfEscape(f.name)+'</option>').join("");
      const ops=wfConditionOperatorOptions(field).map(op=>'<option value="'+op+'" '+(c.operator===op?"selected":"")+'>'+wfEscape(op.replace(/[A-Z]/g,m=>" "+m.toLowerCase()))+'</option>').join("");
      const needsValue=!["isEmpty","isNotEmpty"].includes(c.operator);
      let valueControl='<input type="text" value="'+wfEscape(c.value)+'" data-wf-cond-prop="value" placeholder="Value">';
      const fieldType=String(field&&field.type||"").toLowerCase();
      if(fieldType.includes("number"))valueControl='<input type="number" value="'+wfEscape(c.value)+'" data-wf-cond-prop="value" placeholder="Value">';
      else if(fieldType.includes("datetime"))valueControl='<input type="datetime-local" value="'+wfEscape(c.value)+'" data-wf-cond-prop="value">';
      else if(fieldType.includes("date"))valueControl='<input type="date" value="'+wfEscape(c.value)+'" data-wf-cond-prop="value">';
      else if(field&&field.options&&field.options.length)valueControl='<select data-wf-cond-prop="value"><option value="">Select value</option>'+field.options.map(v=>'<option '+(String(c.value)===String(v)?"selected":"")+'>'+wfEscape(v)+'</option>').join("")+'</select>';
      const missingOption=c.onMissing&&c.onMissing!=="stop"?'<option value="'+wfEscape(c.onMissing)+'" selected disabled>Historical · '+wfEscape(c.onMissing)+'</option>':'';
      return '<div class="wf-condition-edit-row" data-condition-id="'+c.id+'"><select data-wf-cond-prop="field" aria-label="Field"><option value="">Select field</option>'+fieldOptions+'</select><select data-wf-cond-prop="operator" aria-label="Operator">'+ops+'</select>'+ (needsValue?valueControl:'<span class="wf-no-value">No value</span>') +'<select data-wf-cond-prop="onMissing" aria-label="If source is missing">'+missingOption+'<option value="stop" '+((!c.onMissing||c.onMissing==="stop")?"selected":"")+'>Stop and show an error</option></select><button type="button" data-wf-action="remove-condition" data-owner="'+owner+'" data-owner-id="'+ownerId+'" data-group="'+g.id+'" data-condition="'+c.id+'" aria-label="Remove condition">×</button></div>';
    }).join("");
    return '<section class="wf-condition-group-edit" data-group="'+g.id+'"><header><strong>Condition group '+(gi+1)+'</strong><select data-wf-group-prop="join" data-owner="'+owner+'" data-owner-id="'+ownerId+'" data-group="'+g.id+'" aria-label="Conditions in group"><option '+(g.join==="AND"?"selected":"")+'>AND</option><option '+(g.join==="OR"?"selected":"")+'>OR</option></select>'+(owner==="connector"&&groups.length<=1?"":'<button type="button" data-wf-action="remove-group" data-owner="'+owner+'" data-owner-id="'+ownerId+'" data-group="'+g.id+'">Remove group</button>')+'</header>'+rows+'<button type="button" class="wf-add-condition" data-wf-action="add-condition" data-owner="'+owner+'" data-owner-id="'+ownerId+'" data-group="'+g.id+'">＋ Add condition</button></section>';
  }).join('<div class="wf-condition-or">OR</div>')+'</div>';
  return owner==="connector"||owner==="start"?'<div class="wf-condition-editor" data-owner="'+owner+'" data-owner-id="'+ownerId+'">'+rendered+(owner==="connector"?'<p class="wf-small-copy">A missing condition value stops routing with an error and never selects Otherwise.</p>':'')+'</div>':rendered;
}
function wfAddConditionGroup(owner,ownerId){
  const target=wfConditionOwner(owner,ownerId);if(!target)return;
  if(owner==="connector"){target.conditions=target.conditions||[];if(!target.conditions.length)target.conditions.push({id:wfId(),join:"AND",conditions:[{id:wfId(),field:"",operator:"equals",value:"",onMissing:"stop"}]});return;}
  target.conditions=target.conditions||[];target.conditions.push({id:wfId(),join:"AND",conditions:[{id:wfId(),field:"",operator:"equals",value:"",onMissing:"stop"}]});
}
function wfConditionOwner(owner,ownerId){
  if(owner==="start"||owner==="end")return wfUi.workflow.nodes.find(n=>n.id===ownerId);
  if(owner==="step")return wfUi.workflow.nodes.find(n=>n.id===ownerId);
  if(owner==="connector")return wfUi.workflow.connectors.find(c=>c.id===ownerId);
  return null;
}
function wfEnhanceBuilderDOM(){
  const wf=wfUi.workflow;if(!wf)return;
  const h=document.querySelector(".wf-builder-heading h1");
  if(h&&!document.querySelector("#wf-name")){
    const input=document.createElement("input");input.id="wf-name";input.className="wf-builder-name";input.value=wf.name;input.maxLength=100;input.setAttribute("aria-label","Workflow name");h.replaceWith(input);
  }
  const topActions=document.querySelector(".wf-builder-top-actions");
  if(topActions&&!topActions.querySelector('[data-wf-action="entry-rules"]')){const button=document.createElement("button");button.type="button";button.className="button";button.dataset.wfAction="entry-rules";button.textContent="Entry rules";topActions.prepend(button);}
  const inspector=document.querySelector(".wf-inspector-scroll");
  const node=wf.nodes.find(n=>n.id===wfUi.selectedNode);
  if(inspector&&node&&node.type==="start"){
    const base=inspector.querySelector(".wf-inspector-section");
    const section=document.createElement("section");section.className="wf-inspector-section wf-start-settings";
    section.innerHTML='<h3>Workflow start</h3><p class="wf-small-copy">Projects start this Workflow when its Entry Rule matches. Configure the Entry Rule in SCR-202.</p><div class="wf-readonly-row"><span>Workflow type</span><strong>Project-based</strong></div>'+((node.conditions||[]).length||wf.instanceLimit!==""&&wf.instanceLimit!=null?'<p class="wf-small-copy">Saved start rules belong in the Entry Rule configuration.</p><button type="button" class="button" data-wf-action="clear-start-settings" data-node="'+node.id+'">Clear saved start rules</button>':'');
    if(base)base.after(section);else inspector.prepend(section);
  }else if(inspector&&node&&node.type==="step"){
    if((node.conditions||[]).length||node.skipWhen&&node.skipWhen!=="continue"||node.instanceLimit!==""&&node.instanceLimit!=null){
      const section=document.createElement("section");section.className="wf-inspector-section wf-step-conditions";
      section.innerHTML='<h3>Saved step rules</h3><p class="wf-small-copy">This saved step includes rules outside the simplified Workflow scope. Clear them before publishing.</p><button type="button" class="button" data-wf-action="clear-step-settings" data-node="'+node.id+'">Clear saved step rules</button>';
      inspector.append(section);
    }
    const cards=inspector.querySelectorAll(".wf-doc-card");
    cards.forEach((card,index)=>{
      const item=node.docs[index];if(!item)return;
      const status=wfRefStatus(item),valid=status.startsWith("Pinned");
      const title=card.querySelector(".wf-doc-card-head strong");if(title)title.textContent=item.documentName||item.document||"Document item";
      const statusLabel=card.querySelector(".wf-doc-card-head small");if(statusLabel){statusLabel.textContent=status;statusLabel.classList.toggle("invalid",!valid);}
      const selector=document.createElement("label");selector.className="wf-doc-ref-select";selector.innerHTML='Document Core version<select data-wf-node="'+node.id+'" data-prop="documentId" data-index="'+index+'">'+wfDocumentOptions(item.documentId||"")+'</select>';
      card.insertBefore(selector,card.querySelector(".wf-doc-config"));
      const flows=wfAvailableApproverFlows(),historical=item.approverFlowOverride&&!flows.some(entry=>entry.flow.id===item.approverFlowOverride)?'<option value="'+wfEscape(item.approverFlowOverride)+'" selected disabled>Unavailable · '+wfEscape(item.approverFlowOverride)+'</option>':'',override=document.createElement("label");
      override.className="wf-doc-ref-select";override.innerHTML='Approver Flow override<select data-wf-node="'+node.id+'" data-prop="approverFlowOverride" data-index="'+index+'">'+historical+'<option value="" '+(!item.approverFlowOverride?'selected':'')+'>Use Document Core default · '+wfEscape(item.defaultApproverFlow||"No approval required")+'</option>'+flows.map(entry=>'<option value="'+wfEscape(entry.flow.id)+'" '+(item.approverFlowOverride===entry.flow.id?'selected':'')+'>'+wfEscape(entry.flow.name)+' · v'+wfEscape(entry.version.version)+'</option>').join("")+'</select>';
      card.insertBefore(override,card.querySelector(".wf-doc-config"));
      const approvalLabel=card.querySelector(".wf-bound-approval span");if(approvalLabel)approvalLabel.textContent="Effective Approver Flow";
      const approval=card.querySelector(".wf-bound-approval strong");if(approval)approval.textContent=wfApproverFlowLabel(item);
    });
  }else if(inspector&&node&&node.type==="end"&&(node.conditions||[]).length){
    const section=document.createElement("section");section.className="wf-inspector-section wf-end-conditions";
    section.innerHTML='<h3>Saved end rules</h3><p class="wf-small-copy">The simplified workflow ends when all required documents are complete.</p><button type="button" class="button" data-wf-action="clear-end-settings" data-node="'+node.id+'">Use the supported end rule</button>';
    inspector.append(section);
  }
  const currentConnector=wfUi.selectedConnector&&wf.connectors.find(c=>c.id===wfUi.selectedConnector);
  if(inspector&&currentConnector){
    const trigger=inspector.querySelector('[data-wf-connector-prop="trigger"]');
    if(trigger)trigger.closest("label")?.remove();
    const free=inspector.querySelector('[data-wf-connector-prop="condition"]');
    if(free){
      const section=document.createElement("div");section.className="wf-condition-editor wf-connector-condition";
      const otherwise='<label class="wf-check-line"><input type="checkbox" data-wf-connector-prop="isDefault" data-connector="'+currentConnector.id+'" '+(currentConnector.isDefault?'checked':'')+'> Otherwise route</label>';
      section.innerHTML=otherwise+(currentConnector.isDefault?'<p class="wf-small-copy">This route runs when no condition matches.</p>'+((currentConnector.conditions?.length||currentConnector.condition||currentConnector.legacyCondition)?'<button type="button" class="button" data-wf-action="clear-route-condition" data-connector="'+currentConnector.id+'">Clear saved condition</button>':''):'<h3>Route condition</h3>'+(currentConnector.legacyCondition?'<p class="wf-small-copy">Replace the saved free-text rule with structured conditions.</p>':'')+wfConditionEditor(currentConnector.conditions||[],"connector",currentConnector.id));
      free.parentElement.replaceWith(section);
    }
    if(currentConnector.type==="Parallel join"){
      const joinSelect=inspector.querySelector('[data-wf-connector-prop="joinRule"]');
      if(joinSelect){const rule=wfJoinMode(currentConnector.joinRule);joinSelect.innerHTML=(rule!=="ALL"?'<option value="'+rule+'" selected disabled>Historical · '+(rule==="ANY"?"Any branch":"Threshold")+'</option>':'')+'<option value="ALL" '+(rule==="ALL"?'selected':'')+'>All branches</option>';}
    }
  }
  document.querySelectorAll(".wf-inspector-footer [data-wf-action='replace-node']").forEach(el=>el.remove());
  const canvas=document.querySelector(".wf-canvas");
  if(canvas){canvas.style.zoom=String(wfUiExtras.zoom);const label=document.querySelector(".wf-canvas-controls span");if(label)label.textContent=Math.round(wfUiExtras.zoom*100)+"%";}
}
function wfEntryRulePage(){
  document.body.classList.remove("live-demo-view","field-view","layout-view","catalog-view");document.body.classList.add("workflow-view");
  const content=document.querySelector("#app-content"),wf=wfUi.workflow;
  if(!wf){const drafts=wfCatalog.filter(item=>item.status==="Draft"&&item.scope!=="Standalone");const rows=drafts.map(item=>'<article class="wf-entry-choice"><div><strong>'+wfEscape(item.name)+'</strong><span>'+wfEscape(item.scope)+' · Draft · '+(item.nodes||[]).filter(node=>node.type==="step").length+' document steps</span></div><button class="button primary" data-wf-action="entry-open" data-id="'+wfEscape(item.id)+'">Configure entry rule</button></article>').join("");content.innerHTML='<section class="content wf-content wf-entry-rules">'+wfHeader("Workflow Entry Rule","Choose a project-based draft to decide which projects start this workflow.",'<button class="button" data-wf-action="entry-back">Back to workflows</button>')+'<div class="panel wf-entry-panel"><div class="panel-head"><div><h2>Draft workflows</h2><p class="panel-sub">Published workflows stay unchanged. Copy one to a draft before editing.</p></div></div>'+(rows?'<div class="wf-entry-list">'+rows+'</div>':'<div class="wf-entry-empty"><strong>No draft workflows yet</strong><span>Create a workflow draft, then add its entry rule here.</span><button class="button primary" data-wf-action="entry-create">Create workflow</button></div>')+'</div></section>';return;}
  const start=wf.nodes.find(node=>node.type==="start");if(!start){content.innerHTML='<section class="content wf-content wf-entry-rules">'+wfHeader("Workflow Entry Rule","This draft has no start step.",'<button class="button" data-wf-action="entry-back">Back to workflows</button>')+'<div class="panel wf-entry-panel"><p class="wf-entry-error">Add a start step in the Workflow Builder before setting an entry rule.</p></div></section>';return;}
  const savedCount=(start.conditions||[]).reduce((sum,group)=>sum+(group.conditions||[]).length,0),form='<div class="wf-entry-meta"><div><span>Workflow</span><strong>'+wfEscape(wf.name)+'</strong></div><div><span>Start event</span><strong>'+wfEscape(start.name)+'</strong></div></div><div class="wf-entry-rule-copy"><strong>When should a project start this workflow?</strong><p>Conditions use project information. Groups combine with OR; conditions in a group use AND or OR. With no conditions, every project matches.</p></div>'+wfConditionEditor(start.conditions||[],"start",start.id)+'<button type="button" class="button wf-entry-add" data-wf-action="entry-add-group" data-node="'+wfEscape(start.id)+'">＋ Add condition group</button><p class="wf-entry-status">'+(savedCount?savedCount+" condition(s) · Missing values stop with an error.":"No conditions · Any project can start this workflow.")+'</p><div class="wf-entry-actions"><button class="button" data-wf-action="entry-back">Back to workflows</button><button class="button" data-wf-action="entry-builder" data-id="'+wfEscape(wf.id)+'">Open Workflow Builder</button><button class="button primary" data-wf-action="entry-save">Save entry rule</button></div>';
  content.innerHTML='<section class="content wf-content wf-entry-rules">'+wfHeader("Workflow Entry Rule","Set the project conditions that start this draft workflow.",'<span class="wf-entry-draft">DRAFT</span>')+'<div class="panel wf-entry-panel">'+form+'</div></section>';
}
function renderWorkflowEntryRules(id=""){
  wfUi.entryRules=true;wfUi.entryRuleDirty=false;wfUi.step=1;wfUi.simulation=null;
  const item=id&&wfCatalog.find(row=>row.id===id&&row.status==="Draft"&&row.scope!=="Standalone");
  wfUi.workflow=item?wfNormalizeWorkflow(item,true):null;wfRender();
}
function renderWorkflowBuilder(id=""){
  wfUi.entryRules=false;wfUi.entryRuleDirty=false;
  const item=id&&wfCatalog.find(row=>row.id===id&&row.status==="Draft"&&row.scope!=="Standalone");
  if(item)wfOpenItem(item.id);else wfStart();
}
function wfEntryRoute(screen,id=""){
  if(typeof renderLiveScreen==="function"){renderLiveScreen(screen,id);return;}
  const url=new URL(location.href);url.searchParams.set("view","live");url.searchParams.set("screen",screen);if(id)url.searchParams.set("item",id);else url.searchParams.delete("item");history.replaceState(null,"",url);
  if(screen==="SCR-202")renderWorkflowEntryRules(id);else if(screen==="SCR-203")renderWorkflowBuilder(id);else renderWorkflowCatalog();
}
function wfEntryLeave(screen,id=""){
  if(wfUi.entryRuleDirty&&!confirm("Leave without saving this entry rule?"))return;
  wfUi.entryRuleDirty=false;wfEntryRoute(screen,id);
}
function wfEnhancedRender(){
  wfUi.workflow=wfUi.workflow?wfNormalizeWorkflow(wfUi.workflow,true):null;
  if(wfUi.entryRules){wfEntryRulePage();return;}
  wfBaseRender();
  if(wfUi.workflow&&wfUi.step===1)wfEnhanceBuilderDOM();
  else if(wfUi.workflow&&wfUi.step===2){const heading=document.querySelector(".wf-page-heading");if(heading&&!heading.querySelector('[data-wf-action="entry-rules"]')){const button=document.createElement("button");button.type="button";button.className="button";button.dataset.wfAction="entry-rules";button.textContent="Entry rules";heading.append(button);}}
}
wfRender=wfEnhancedRender;
window.addEventListener("beforeunload",event=>{if(wfUi.entryRules&&wfUi.entryRuleDirty){event.preventDefault();event.returnValue="";}});
function wfRenderTable(){
  const wf=wfUi.workflow;
  let rows=wf.nodes.map((n,i)=>{
    const docs=(n.docs||[]).map(d=>d.documentName||d.document||"").join(", ");
    const move='<div class="wf-order-actions"><button data-wf-action="node-up" data-node="'+n.id+'" '+(i===0?"disabled":"")+' aria-label="Move up">↑</button><button data-wf-action="node-down" data-node="'+n.id+'" '+(i===wf.nodes.length-1?"disabled":"")+' aria-label="Move down">↓</button></div>';
    return '<tr class="'+(wfUi.selectedNode===n.id&&!wfUi.selectedConnector?"selected":"")+'" data-wf-node-select="'+n.id+'"><td>'+String(i+1).padStart(2,"0")+move+'</td><td><span class="wf-type-chip '+n.type+'">'+wfEscape(wfNodeKind(n.type))+'</span></td><td><input data-wf-node="'+n.id+'" data-prop="name" value="'+wfEscape(n.name)+'"></td><td>'+wfEscape(docs||"—")+'</td><td><button class="wf-open-row" data-wf-node-select="'+n.id+'" aria-label="Edit '+wfEscape(n.name)+'">›</button></td></tr>';
  }).join("");
  const connectorRows=wf.connectors.map(c=>'<tr class="'+(wfUi.selectedConnector===c.id?"selected":"")+'" data-wf-connector="'+c.id+'"><td><span class="wf-type-chip connector">'+wfEscape(c.type)+'</span></td><td>'+wfEscape(wf.nodes.find(n=>n.id===c.from)?.name||"Missing node")+'</td><td>'+wfEscape(wf.nodes.find(n=>n.id===c.to)?.name||"Missing node")+'</td><td>'+wfEscape(wfConditionSummary(c.conditions)||c.legacyCondition||c.trigger||"No condition")+'</td><td>'+wfEscape(c.label||"—")+'</td><td><button class="wf-open-row" data-wf-connector="'+c.id+'" aria-label="Edit connector">›</button></td></tr>').join("");
  return '<div class="wf-table-builder"><div class="wf-table-intro"><div><h2>Workflow structure</h2><p class="panel-sub">Diagram and table edit one shared workflow.</p></div><button class="button" data-wf-action="add-step">＋ Add document step</button></div><div class="table-wrap"><table class="wf-structure-table"><thead><tr><th>Order</th><th>Element</th><th>Name</th><th>Document item</th><th></th></tr></thead><tbody>'+rows+'</tbody></table></div><div class="wf-table-intro routes"><div><h2>Flow connectors</h2><p class="panel-sub">Configure sequential, conditional, and parallel routes.</p></div><button class="button" data-wf-action="add-connector">＋ Add connector</button></div><div class="table-wrap"><table class="wf-structure-table"><thead><tr><th>Type</th><th>From</th><th>To</th><th>Condition</th><th>Route</th><th></th></tr></thead><tbody>'+connectorRows+'</tbody></table></div></div>';
}
function wfConditionSummary(condition){
  const label=item=>{const field=wfFieldCatalog().find(f=>f.id===item.field);return (field?field.name:"Missing field")+" "+String(item.operator||"equals")+" "+String(item.value??"");};
  if(Array.isArray(condition))return condition.map(group=>(group.conditions||[]).map(label).join(" "+(group.join||"AND")+" ")).join(" OR ");
  return condition?label(condition):"";
}
function wfAddNode(type){
  const wf=wfUi.workflow;if(!wf)return;
  const node={id:wfId(),type:type,name:type==="step"?"New document step":type==="branch"?"New condition":"Workflow end",x:50,y:Math.min(86,22+wf.nodes.length*10)};
  if(type==="step")node.docs=[];
  if(type==="end")node.endCondition="All required documents completed";
  wf.nodes.push(node);
  if(type==="step"){
    const end=wf.nodes.find(n=>n.type==="end");
    const incoming=wf.connectors.find(c=>c.to===end?.id&&c.type==="Sequential");
    if(incoming){const from=incoming.from;incoming.from=node.id;wf.connectors.push({id:wfId(),from:from,to:node.id,type:"Sequential",trigger:"When source completes",label:"Continue"});}
    else {const from=wf.nodes.filter(n=>n.id!==node.id&&n.type!=="end").at(-1);if(from)wf.connectors.push({id:wfId(),from:from.id,to:node.id,type:"Sequential",trigger:"When source completes",label:"Continue"});}
  }else if(type==="end"){
    const from=wf.nodes.filter(n=>n.id!==node.id&&n.type!=="end").at(-1);if(from)wf.connectors.push({id:wfId(),from:from.id,to:node.id,type:"Sequential",trigger:"When source completes",label:"Complete"});
  }
  wfUi.selectedNode=node.id;wfUi.selectedConnector=null;wfRender();
}
function wfConnectorModal(sourceId){
  const wf=wfUi.workflow;
  const fromOptions=wf.nodes.map(n=>'<option value="'+n.id+'" '+(n.id===sourceId?"selected":"")+'>'+wfEscape(n.name)+'</option>').join("");
  const toOptions=wf.nodes.filter(n=>n.type!=="start").map(n=>'<option value="'+n.id+'">'+wfEscape(n.name)+'</option>').join("");
  document.querySelector("#modal-root").innerHTML='<div class="overlay"><div class="modal wf-modal wf-connector-modal" role="dialog" aria-modal="true" aria-labelledby="wf-connector-title"><div class="modal-head"><div><h2 id="wf-connector-title">Add flow connector</h2><p class="panel-sub">Connect two workflow elements.</p></div><button class="icon-button" data-wf-close aria-label="Close">×</button></div><div class="modal-body"><div class="wf-connector-selects"><label class="wf-field"><span>From</span><select id="wf-new-from">'+fromOptions+'</select></label><label class="wf-field"><span>To</span><select id="wf-new-to">'+toOptions+'</select></label></div><label class="wf-field"><span>Connector type</span><select id="wf-new-type"><option>Sequential</option><option>Alternative</option><option>Parallel split</option><option>Parallel join</option></select></label><label class="wf-field"><span>Route name</span><input id="wf-new-label" class="input" placeholder="e.g. Budget approved"></label><div id="wf-new-alternative-controls" hidden><div id="wf-new-condition-editor" class="wf-condition-editor"><h3>Route condition</h3><div class="wf-condition-edit-row"><select id="wf-new-field"><option value="">Select field</option></select><select id="wf-new-operator"><option>equals</option></select><input id="wf-new-value" placeholder="Value"></div></div><label class="wf-check-line"><input type="checkbox" id="wf-new-default"> Otherwise route</label><p class="wf-modal-hint">Use fields from the Project or earlier completed Documents. A missing value stops routing with an error.</p></div></div><div class="modal-actions"><button class="button" data-wf-close>Cancel</button><button class="button primary" data-wf-action="create-connector">Add connector</button></div></div></div>';
  const type=document.querySelector("#wf-new-type");type.onchange=()=>{
    const conditional=type.value==="Alternative";
    document.querySelector("#wf-new-alternative-controls").hidden=!conditional;
    document.querySelector("#wf-new-condition-editor").hidden=!conditional||document.querySelector("#wf-new-default").checked;
  };
  const source=document.querySelector("#wf-new-from"),fieldSelect=document.querySelector("#wf-new-field"),operatorSelect=document.querySelector("#wf-new-operator"),valueInput=document.querySelector("#wf-new-value");
  const updateConditionFields=()=>{const fields=wfFieldCatalog(source.value),priorField=fieldSelect.value,priorOperator=operatorSelect.value;fieldSelect.innerHTML='<option value="">Select field</option>'+fields.map(f=>'<option value="'+wfEscape(f.id)+'">'+wfEscape(f.name)+'</option>').join("");fieldSelect.value=fields.some(f=>f.id===priorField)?priorField:"";const selected=fields.find(f=>f.id===fieldSelect.value),operators=wfConditionOperatorOptions(selected);operatorSelect.innerHTML=operators.map(op=>'<option value="'+op+'">'+wfEscape(op.replace(/[A-Z]/g,m=>" "+m.toLowerCase()))+'</option>').join("");operatorSelect.value=operators.includes(priorOperator)?priorOperator:operators[0];valueInput.type=selected&&String(selected.type).toLowerCase().includes("number")?"number":"text";};
  source.onchange=updateConditionFields;fieldSelect.onchange=updateConditionFields;updateConditionFields();
  document.querySelector("#wf-new-default").onchange=e=>document.querySelector("#wf-new-condition-editor").hidden=e.target.checked;
}
function wfRefStatus(item){
  if(!item.documentId)return "Missing reference";
  const doc=wfReadDocuments().find(d=>d.id===item.documentId);if(!doc||doc.coreStatus==="Inactive")return "Unavailable · source missing or inactive";
  const version=(doc.versions||[]).find(v=>String(v.number)===String(item.versionNumber));
  if(!version||version.status!=="Published"||version.fieldsSaved===false)return "Unavailable · pinned version is not published and validated";
  return "Pinned · v"+item.versionNumber+" · "+(doc.name||item.documentName);
}
function wfDocumentOptions(selected){
  return '<option value="">Select active validated document</option>'+wfAvailableDocuments().map(entry=>'<option value="'+entry.doc.id+'" '+(entry.doc.id===selected?"selected":"")+'>'+wfEscape(wfDocLabel(entry.doc,entry.version))+'</option>').join("");
}
function wfSelectDocument(nodeId,index,docId){
  const node=wfUi.workflow.nodes.find(n=>n.id===nodeId);if(!node)return;
  const existing=node.docs[index];
  if(!docId){
    if(existing)Object.assign(existing,{documentId:"",documentName:"Unselected document",shortName:"",versionNumber:"Missing",document:"Unselected document",approval:"Missing reference",versionSnapshot:null,committeeSource:"",renewal:"None",renewalNoticeDays:""});
    wfRender();return;
  }
  const entry=wfAvailableDocuments().find(x=>x.doc.id===docId);if(!entry)return;
  const pinned=wfPinnedDocument(entry.doc,entry.version);
  if(existing)pinned.id=existing.id;node.docs[index]=pinned;wfRender();
}
function wfConditionValue(condition,field,context){
  if(!field)return null;let value;
  if(field.id.startsWith("ctx:"))value=context[field.id];
  else {const bits=field.id.split(":");value=context[field.id];}
  const missing=value===undefined||value===null;
  if(missing)return null;
  const left=String(value),right=String(condition.value??"");
  if(field.type==="Date"||field.type==="DateTime"){
    const a=Date.parse(left),b=Date.parse(right);
    if(!Number.isFinite(a)||!Number.isFinite(b))return null;
    switch(condition.operator){
      case "before":return a<b;
      case "onOrBefore":return a<=b;
      case "after":return a>b;
      case "onOrAfter":return a>=b;
    }
  }
  switch(condition.operator){
    case "equals":return left.toLowerCase()===right.toLowerCase();
    case "notEquals":return left.toLowerCase()!==right.toLowerCase();
    case "contains":return left.toLowerCase().includes(right.toLowerCase());
    case "greaterThan":return Number(value)>Number(condition.value);
    case "greaterOrEqual":return Number(value)>=Number(condition.value);
    case "lessThan":return Number(value)<Number(condition.value);
    case "lessOrEqual":return Number(value)<=Number(condition.value);
    case "before":return left<right;
    case "onOrBefore":return left<=right;
    case "after":return left>right;
    case "onOrAfter":return left>=right;
    case "isEmpty":return !left;
    case "isNotEmpty":return !!left;
    default:return false;
  }
}
function wfEvalGroups(groups,context,beforeNodeId){
  if(!groups||!groups.length)return {matched:true,pending:false};
  const fields=wfFieldCatalog(beforeNodeId);
  const evaluated=groups.map(g=>{
    const results=(g.conditions||[]).map(c=>wfConditionValue(c,fields.find(f=>f.id===c.field),context));
    return {join:g.join,results};
  });
  if(evaluated.some(g=>g.results.includes(null)))return {matched:false,pending:true};
  const groupResults=evaluated.map(g=>g.join==="OR"?g.results.includes(true):!g.results.includes(false));
  if(groupResults.includes(true))return {matched:true,pending:false};
  return {matched:false,pending:false};
}
function wfConditionInvalid(condition,fields=wfFieldCatalog()){
  if(!condition)return "Add a structured condition.";
  const field=fields.find(f=>f.id===condition.field);
  if(!field)return "Select an available condition field.";
  if(!condition.operator)return "Choose an operator.";
  if(!["isEmpty","isNotEmpty"].includes(condition.operator)&&String(condition.value??"")==="")return "Enter a condition value.";
  if(condition.onMissing!=="stop")return "Set missing source behavior to stop and show an error.";
  return "";
}
function wfNumericInterval(condition){
  if(!condition||!["greaterThan","greaterOrEqual","lessThan","lessOrEqual","equals"].includes(condition.operator))return null;
  const n=Number(condition.value);if(!Number.isFinite(n))return null;
  if(condition.operator==="equals")return {low:n,high:n,lowInc:true,highInc:true};
  if(condition.operator==="greaterThan"||condition.operator==="greaterOrEqual")return {low:n,high:Infinity,lowInc:condition.operator==="greaterOrEqual",highInc:false};
  return {low:-Infinity,high:n,lowInc:false,highInc:condition.operator==="lessOrEqual"};
}
function wfConditionsOverlap(a,b){
  if(!a||!b)return true;
  if(a.field!==b.field)return true;
  const x=wfNumericInterval(a),y=wfNumericInterval(b);
  if(x&&y)return !(x.high<y.low||y.high<x.low||(x.high===y.low&&!(x.highInc&&y.lowInc))||(y.high===x.low&&!(y.highInc&&x.lowInc)));
  const av=String(a.value??"").toLowerCase(),bv=String(b.value??"").toLowerCase();
  if(a.operator==="equals"&&b.operator==="equals")return av===bv;
  if(a.operator==="equals"&&b.operator==="notEquals"||a.operator==="notEquals"&&b.operator==="equals")return av!==bv;
  if(a.operator==="contains"&&b.operator==="equals")return bv.includes(av);
  if(a.operator==="equals"&&b.operator==="contains")return av.includes(bv);
  return true;
}
function wfRouteConditionsOverlap(a,b){
  if(!a?.length||!b?.length)return true;
  const variants=groups=>groups.flatMap(group=>group.join==="OR"?(group.conditions||[]).map(condition=>[condition]):[(group.conditions||[])]);
  return variants(a).some(left=>variants(b).some(right=>!left.some(x=>right.some(y=>x.field===y.field&&!wfConditionsOverlap(x,y)))));
}
function wfValidate(){
  const wf=wfUi.workflow,errors=[],warnings=[];if(!wf)return {errors:["No workflow is open."],warnings:[]};
  if(!String(wf.name||"").trim())errors.push("Add a workflow name.");
  const nodes=wf.nodes,connectors=wf.connectors,starts=nodes.filter(n=>n.type==="start"),steps=nodes.filter(n=>n.type==="step"),ends=nodes.filter(n=>n.type==="end");
  if(starts.length!==1)errors.push("A workflow must have exactly one start node.");
  if(!steps.length)errors.push("Add at least one document step.");
  if(!ends.length)errors.push("Add at least one end condition.");
  if(wf.scope!=="Project-based")errors.push("Only Project-based workflows are supported.");
  if(wf.instanceLimit!==""&&wf.instanceLimit!=null)errors.push("Clear the saved workflow instance limit; it is outside the simplified scope.");
  const ids=nodes.map(n=>n.id);if(new Set(ids).size!==ids.length)errors.push("Workflow element IDs must be unique.");
  const allIds=[...ids,...connectors.map(c=>c.id)];nodes.forEach(n=>{(n.docs||[]).forEach(d=>allIds.push(d.id));(n.conditions||[]).forEach(g=>{allIds.push(g.id);(g.conditions||[]).forEach(c=>allIds.push(c.id));});});connectors.forEach(c=>(c.conditions||[]).forEach(g=>{allIds.push(g.id);(g.conditions||[]).forEach(condition=>allIds.push(condition.id));}));
  if(new Set(allIds).size!==allIds.length)errors.push("Workflow node, connector, document item, and condition IDs must be unique.");
  starts.forEach(n=>(n.conditions||[]).forEach(group=>(group.conditions||[]).forEach(condition=>{const fields=wfFieldCatalog(n.id),issue=wfConditionInvalid(condition,fields);if(issue)errors.push(n.name+": "+issue);const field=fields.find(item=>item.id===condition.field);if(field&&!wfConditionOperatorOptions(field).includes(condition.operator))errors.push(n.name+": operator is not valid for the selected entry field.");})));
  ends.forEach(n=>{if(n.endCondition&&n.endCondition!=="All required documents completed")errors.push(n.name+": select All required documents completed.");if((n.conditions||[]).length)errors.push(n.name+": clear saved custom end rules.");});
  nodes.forEach(n=>{if(n.type==="step"){
    if((n.conditions||[]).length||n.skipWhen&&n.skipWhen!=="continue"||n.instanceLimit!==""&&n.instanceLimit!=null)errors.push(n.name+": clear saved step rules before publishing.");
    if(!n.docs||n.docs.length!==1)errors.push(n.name+": add exactly one active, validated required Document Item.");
    (n.docs||[]).forEach(d=>{
      if(!d.documentId){errors.push(n.name+": "+(d.documentName||d.document||"Document item")+" has no Document Core reference.");return;}
      const status=wfRefStatus(d);if(!status.startsWith("Pinned"))errors.push(n.name+": "+status+".");
      if(d.approverFlowOverride&&!wfAvailableApproverFlows().some(entry=>entry.flow.id===d.approverFlowOverride))errors.push(n.name+": selected Approver Flow override is not active and published.");
      if(d.required===false||Number(d.min)!==1||Number(d.max)!==1)errors.push(n.name+": replace historical quantity settings with one required document.");
    });
  }});
  const seen=new Set(),out=new Map(),incoming=new Map();
  connectors.forEach(c=>{
    if(!ids.includes(c.from)||!ids.includes(c.to))errors.push("A connector points to a missing workflow element.");
    if(c.from===c.to)errors.push("A connector cannot point to itself.");
    if(nodes.find(n=>n.id===c.from)?.type==="end"||nodes.find(n=>n.id===c.to)?.type==="start")errors.push("Connectors cannot leave an end node or enter the start node.");
    const key=[c.from,c.to,c.type].join("|");if(seen.has(key))errors.push("Duplicate "+c.type.toLowerCase()+" connector between the same elements.");seen.add(key);
    if(!out.has(c.from))out.set(c.from,[]);out.get(c.from).push(c);if(!incoming.has(c.to))incoming.set(c.to,[]);incoming.get(c.to).push(c);
    if(c.type==="Alternative"&&!c.isDefault){
      if(!c.conditions?.length)errors.push((c.label||"Alternative route")+": add at least one route condition.");
      const fields=wfFieldCatalog(c.from);c.conditions?.forEach(group=>{if(!group.conditions?.length)errors.push((c.label||"Alternative route")+": add a condition to each group.");(group.conditions||[]).forEach(condition=>{const issue=wfConditionInvalid(condition,fields);if(issue)errors.push((c.label||"Alternative route")+": "+issue);const field=fields.find(f=>f.id===condition.field);if(field&&!wfConditionOperatorOptions(field).includes(condition.operator))errors.push((c.label||"Alternative route")+": operator is not valid for the selected field.");});});
    }
  });
  nodes.forEach(n=>{
    const allRoutes=out.get(n.id)||[],routes=allRoutes.filter(c=>c.type==="Alternative"),types=new Set(allRoutes.map(c=>c.type));
    if(allRoutes.filter(c=>c.type==="Sequential").length>1)errors.push(n.name+": use one sequential route or configure an alternative or parallel split.");
    if(types.has("Alternative")&&(types.has("Sequential")||types.has("Parallel split")))errors.push(n.name+": choose one route type for this decision point.");
    if(types.has("Parallel split")&&(types.has("Sequential")||types.has("Alternative")))errors.push(n.name+": a parallel split cannot be mixed with sequential or alternative routes.");
    if(types.has("Parallel split")&&allRoutes.filter(c=>c.type==="Parallel split").length<2)errors.push(n.name+": a parallel split needs at least two outgoing branches.");
    if(!routes.length)return;
    const defaults=routes.filter(c=>c.isDefault);
    if(routes.length<2)errors.push(n.name+": add at least two alternative routes.");
    if(defaults.length!==1)errors.push(n.name+": add exactly one Otherwise route.");
    if(defaults.some(c=>c.conditions?.some(g=>g.conditions?.length)||c.condition||String(c.legacyCondition||"").trim()))errors.push(n.name+": the Otherwise route must not have a condition.");
    for(let i=0;i<routes.length;i++)for(let j=i+1;j<routes.length;j++)if(!routes[i].isDefault&&!routes[j].isDefault&&wfRouteConditionsOverlap(routes[i].conditions,routes[j].conditions))errors.push(n.name+": alternative conditions overlap.");
  });
  nodes.forEach(n=>{
    if(n.type==="junction"&&n.junctionType==="Parallel join"&&String(n.joinRule||"ALL").toUpperCase()!=="ALL")errors.push(n.name+": set the parallel join rule to All branches.");
    const joins=(incoming.get(n.id)||[]).filter(c=>c.type==="Parallel join");if(joins.length){
      const rule=String(joins[0].joinRule||"ALL").toUpperCase();
      if(joins.length<2)errors.push(n.name+": a parallel join needs at least two incoming branches.");
      if(rule!=="ALL"||joins.some(c=>String(c.joinRule||"ALL").toUpperCase()!=="ALL"))errors.push(n.name+": all incoming parallel branches must use All branches.");
    }
  });
  const startsReach=new Set(),queue=starts.map(n=>n.id);while(queue.length){const id=queue.shift();if(startsReach.has(id))continue;startsReach.add(id);(out.get(id)||[]).forEach(c=>queue.push(c.to));}
  if(nodes.some(n=>!startsReach.has(n.id)))errors.push("Every workflow element must be reachable from the start.");
  const canEnd=new Set(),rev=ends.map(n=>n.id);while(rev.length){const id=rev.shift();if(canEnd.has(id))continue;canEnd.add(id);(incoming.get(id)||[]).forEach(c=>rev.push(c.from));}
  if(nodes.some(n=>!canEnd.has(n.id)))errors.push("Every workflow path must reach a reachable end condition.");
  const visiting=new Set(),visited=new Set();function cycle(id){if(visiting.has(id))return true;if(visited.has(id))return false;visiting.add(id);for(const c of out.get(id)||[])if(cycle(c.to))return true;visiting.delete(id);visited.add(id);return false;}
  if(starts.some(n=>cycle(n.id)))errors.push("Workflow routes contain a cycle.");
  if(connectors.some(c=>!c.trigger))errors.push("Every connector needs a trigger.");
  return {errors:[...new Set(errors)],warnings:warnings};
}
function wfRunSimulation(){
  const wf=wfUi.workflow,context={};document.querySelectorAll("[data-wf-sim-key]").forEach(input=>{
    const key=input.dataset.wfSimKey;if(input.type==="checkbox"&&input.dataset.missing==="true"){if(input.checked)delete context[key];return;}
    if(input.dataset.missing==="toggle")return;
    context[key]=input.value;
  });
  document.querySelectorAll("[data-wf-sim-missing]").forEach(box=>{wfUiExtras.missing[box.dataset.wfSimMissing]=box.checked;if(box.checked)delete context[box.dataset.wfSimMissing];});
  wfUiExtras.context=context;
  const start=wf.nodes.find(n=>n.type==="start");if(!start){wfUi.simulation={status:"pending",route:"Start node missing",path:[]};wfRender();return;}
  const outgoing=new Map(),incoming=new Map();wf.connectors.forEach(c=>{if(!outgoing.has(c.from))outgoing.set(c.from,[]);outgoing.get(c.from).push(c);if(!incoming.has(c.to))incoming.set(c.to,[]);incoming.get(c.to).push(c);});
  const queue=[{node:start,via:null}],arrivals=new Map(),processed=new Set(),path=[],reachedEnds=new Set(),pendingReasons=[];let stoppedReason="",notMatched=false;
  while(queue.length&&processed.size<wf.nodes.length*3){
    const item=queue.shift(),node=item.node;if(!node)continue;
    if(item.via){if(!arrivals.has(node.id))arrivals.set(node.id,new Set());arrivals.get(node.id).add(item.via.id);}
    const joins=(incoming.get(node.id)||[]).filter(c=>c.type==="Parallel join");
    if(joins.length){
      const count=(arrivals.get(node.id)||new Set()).size,needed=joins.length;
      if(count<needed){const message=node.name+": waiting for "+needed+" of "+joins.length+" parallel branches.";if(!pendingReasons.includes(message))pendingReasons.push(message);continue;}
      for(let i=pendingReasons.length-1;i>=0;i--)if(pendingReasons[i].startsWith(node.name+": waiting for "))pendingReasons.splice(i,1);
    }
    if(processed.has(node.id))continue;processed.add(node.id);
    let state="Completed",detail=node.type==="step"?(node.docs||[]).map(d=>d.documentName+" v"+d.versionNumber+" · required").join(", ")||"No document item selected":node.type==="end"?"All required documents completed":node.type==="start"?"Workflow started":wfNodeKind(node.type);
    path.push({name:node.name,detail:detail,status:state});if(node.type==="start"&&(node.conditions||[]).length){const entry=wfEvalGroups(node.conditions,context,node.id);if(entry.pending){const missing=(node.conditions||[]).flatMap(group=>group.conditions||[]).find(condition=>context[condition.field]===undefined||context[condition.field]===null),field=wfFieldCatalog(node.id).find(item=>item.id===missing?.field);stoppedReason="Entry rule needs a value for "+(field?.name||"a project field")+"; workflow did not start.";path[path.length-1].detail=stoppedReason;path[path.length-1].status="Stopped";break;}if(!entry.matched){notMatched=true;stoppedReason="Entry rule did not match; workflow did not start.";path[path.length-1].detail=stoppedReason;path[path.length-1].status="Not matched";break;}}if(node.type==="end"){reachedEnds.add(node.id);continue;}
    const routes=outgoing.get(node.id)||[];let selected=[];
    if(routes.some(c=>c.type==="Alternative")){
      const alternatives=routes.filter(c=>c.type==="Alternative"),evaluated=alternatives.filter(c=>!c.isDefault).map(c=>({connector:c,result:wfEvalGroups(c.conditions||[],context,c.from)})),matches=evaluated.filter(x=>x.result.matched).map(x=>x.connector),routePending=evaluated.some(x=>x.result.pending);
      if(matches.length>1){stoppedReason=node.name+": multiple alternative routes matched; routing stopped.";path[path.length-1].detail=stoppedReason;path[path.length-1].status="Stopped";break;}
      if(routePending){const route=evaluated.find(x=>x.result.pending)?.connector,missing=(route?.conditions||[]).flatMap(g=>g.conditions||[]).find(c=>context[c.field]===undefined||context[c.field]===null),field=wfFieldCatalog(route?.from).find(f=>f.id===missing?.field);stoppedReason=node.name+": missing value for "+(field?.name||"a route condition")+"; routing stopped with an error.";path[path.length-1].detail=stoppedReason;path[path.length-1].status="Stopped";break;}
      selected=matches.length?matches:alternatives.filter(c=>c.isDefault).slice(0,1);
      if(!selected.length&&routes.some(c=>c.type==="Alternative")){stoppedReason=node.name+": no condition matched and no Otherwise route is configured; routing stopped.";path[path.length-1].detail=stoppedReason;path[path.length-1].status="Stopped";break;}
    }else if(routes.some(c=>c.type==="Parallel split"))selected=routes.filter(c=>c.type==="Parallel split");
    else selected=routes.filter(c=>c.type==="Sequential").slice(0,1);
    if(!selected.length&&routes.length){selected=routes.slice(0,1);}
    selected.forEach(c=>{const target=wf.nodes.find(n=>n.id===c.to);if(target)queue.push({node:target,via:c});});
  }
  const completed=reachedEnds.size>0&&pendingReasons.length===0&&!stoppedReason;
  wfUi.simulation={status:completed?"completed":notMatched?"not-matched":stoppedReason?"stopped":"pending",route:completed?"Configured routes resolved":stoppedReason||pendingReasons[0]||"No end condition was reached",path:path};
  wfRender();
}
function wfSimulatorPage(){
  const wf=wfUi.workflow,result=wfUi.simulation,fields=wfFieldCatalog();
  const controls=fields.map((f,i)=>{
    const type=String(f.type).toLowerCase();
    const value=wfUiExtras.context[f.id]??(type.includes("number")?(f.name.toLowerCase().includes("budget")||f.name.toLowerCase().includes("amount")?"150000":"0"):type==="date"?(f.id==="ctx:documentEndDate"?"2027-12-03":"2026-12-03"):type==="datetime"?"2026-12-03T09:00":f.id==="ctx:requester"?"Sample requester":(f.options&&f.options[0]||""));
    let input;if(type.includes("number"))input='<input type="number" data-wf-sim-key="'+wfEscape(f.id)+'" value="'+wfEscape(value)+'">';
    else if(type==="date")input='<input type="date" data-wf-sim-key="'+wfEscape(f.id)+'" value="'+wfEscape(value)+'">';
    else if(type==="datetime")input='<input type="datetime-local" data-wf-sim-key="'+wfEscape(f.id)+'" value="'+wfEscape(value)+'">';
    else if(f.options&&f.options.length)input='<select data-wf-sim-key="'+wfEscape(f.id)+'">'+f.options.map(v=>'<option '+(String(value)===String(v)?"selected":"")+'>'+wfEscape(v)+'</option>').join("")+'</select>';
    else input='<input type="text" data-wf-sim-key="'+wfEscape(f.id)+'" value="'+wfEscape(value)+'">';
    return '<div class="wf-sim-context-row"><label class="wf-field"><span>'+wfEscape(f.name)+'</span>'+input+'</label><label class="wf-sim-missing"><input type="checkbox" data-wf-sim-missing="'+wfEscape(f.id)+'" '+(wfUiExtras.missing[f.id]?"checked":"")+'><span>Missing</span></label></div>';
  }).join("");
  let output='<div class="wf-sim-empty"><span>◎</span><strong>Ready to simulate</strong><p>Enter sample values to evaluate conditions and routes.</p></div>';
  if(result)output='<div class="wf-sim-summary"><div><small>Matched workflow</small><strong>'+wfEscape(wf.name)+'</strong></div><div><small>Resolution</small><strong class="'+(result.status==="completed"?"wf-result-success":result.status==="stopped"||result.status==="not-matched"?"wf-result-stopped":"wf-result-pending")+'">'+wfEscape(result.status==="completed"?"Completed":result.status==="not-matched"?"Entry rule not matched":result.status==="stopped"?"Stopped · routing error":"Pending resolution")+'</strong></div><div><small>Route result</small><strong>'+wfEscape(result.route)+'</strong></div></div><div class="wf-sim-path">'+result.path.map((step,i)=>'<div class="wf-sim-path-item"><span class="wf-sim-path-number">'+(i+1)+'</span><div><strong>'+wfEscape(step.name)+'</strong><small>'+wfEscape(step.detail)+'</small></div></div>').join("")+'</div>'+(result.status==="completed"?'<div class="wf-info-callout"><span>ⓘ</span><p>Preview only. No Document Instances or workflow records were created.</p></div>':result.status==="stopped"?'<div class="wf-sim-stopped">'+wfEscape(result.route)+'</div>':result.status==="not-matched"?'<div class="wf-entry-not-matched">'+wfEscape(result.route)+'</div>':'<div class="wf-sim-pending">Simulation is pending until all required parallel branches resolve.</div>');
  return '<section class="content wf-content wf-simulator-content">'+wfStepper()+wfHeader("Workflow Simulator","Evaluate configured rules with sample context. No workflow instances are created.")+'<div class="wf-simulator-grid"><section class="panel wf-sim-input"><div class="panel-head"><div><h2>Sample context</h2><p class="panel-sub">'+wfEscape(wf.scope)+' workflow · test data only</p></div><span class="wf-sim-badge">TEST</span></div><div class="wf-sim-form">'+(controls||'<p class="wf-empty-small">No condition fields are available in this workflow.</p>')+'<button class="button primary" data-wf-action="run-simulation">▶ Run simulation</button></div><div class="wf-sim-footnote">Sample values stay in this browser and are never saved as workflow instances.</div></section><section class="panel wf-sim-result"><div class="panel-head"><div><h2>Simulation result</h2><p class="panel-sub">Follow the evaluated route from start to end.</p></div></div>'+output+'</section></div><div class="wf-wizard-footer"><button class="button" data-wf-action="back-builder">← Back to builder</button><div><button class="button" data-wf-action="save-draft">Save draft</button><button class="button primary" data-wf-action="publish" '+(result&&result.status==="completed"?"":"disabled")+'>Publish workflow</button></div></div></section>';
}
function wfValidationModal(){
  const result=wfValidate(),errors=result.errors,warnings=result.warnings||[],items=errors.map(x=>({text:x,error:true})).concat(warnings.map(x=>({text:x,error:false})));
  if(!items.length)items.push({text:"Workflow configuration is valid and ready to simulate.",error:false});
  document.querySelector("#modal-root").innerHTML='<div class="overlay"><div class="modal wf-modal" role="dialog" aria-modal="true" aria-labelledby="wf-validation-title"><div class="modal-head"><div><h2 id="wf-validation-title">'+(errors.length?"Validation needs attention":"Workflow validation")+'</h2><p class="panel-sub">Review issues against their workflow elements.</p></div><button class="icon-button" data-wf-close aria-label="Close">×</button></div><div class="modal-body"><div class="wf-validation-list">'+items.map(x=>'<div class="wf-validation-item '+(x.error?"error":"success")+'"><span>'+(x.error?"!":"✓")+'</span><p>'+wfEscape(x.text)+'</p></div>').join("")+'</div><div class="wf-validation-summary"><strong>'+(errors.length?errors.length+" blocking issue(s)":"No blocking issues")+'</strong></div></div><div class="modal-actions"><button class="button" data-wf-close>Close</button>'+(!errors.length?'<button class="button primary" data-wf-action="validation-to-sim">Continue to simulation</button>':"")+'</div></div></div>';
}
function wfSaveDraft(){
  const name=document.querySelector("#wf-name");if(name)wfUi.workflow.name=name.value.trim();
  wfUpsertCatalog("Draft");wfUi.step=1;wfUi.workflow=null;renderWorkflowCatalog();wfNotify("Workflow draft saved.");
}
function wfCopyWorkflow(item){
  const draft=wfMakeDraftCopy(item);wfCatalog.unshift(Object.assign({},draft,{documents:draft.nodes.filter(n=>n.type==="step").reduce((s,n)=>s+(n.docs||[]).length,0),updated:"Not saved yet",by:"Admin User",isDefault:false}));
  wfPersist();document.querySelector("#modal-root").innerHTML="";wfUi.openMenu=null;wfUi.workflow=wfNormalizeWorkflow(draft,true);wfUi.step=1;wfUi.view="diagram";wfUi.selectedNode=wfUi.workflow.nodes[0]?.id||null;wfUi.selectedConnector=null;wfRender();wfNotify("Draft copy created.");
}
function wfHandleEnhancedAction(action,target){
  const id=target.dataset.id,nodeId=target.dataset.node,connectorId=target.dataset.connector;
  switch(action){
    case "entry-rules-list":wfEntryLeave("SCR-202");return true;
    case "entry-open":wfEntryLeave("SCR-202",id);return true;
    case "entry-create":wfEntryLeave("SCR-203");return true;
    case "entry-rules":{const name=document.querySelector("#wf-name");if(name)wfUi.workflow.name=name.value.trim();const workflowId=wfUi.workflow.id;wfUpsertCatalog("Draft");wfEntryRoute("SCR-202",workflowId);return true;}
    case "entry-add-group":wfAddConditionGroup("start",nodeId);wfUi.entryRuleDirty=true;wfRender();return true;
    case "entry-save":{const start=wfUi.workflow?.nodes.find(node=>node.type==="start");if(!start){wfNotify("Add a start step before saving entry rules.");return true;}wfUi.workflow.rootConditions=wfClone(start.conditions||[]);wfUpsertCatalog("Draft");wfUi.entryRuleDirty=false;wfNotify("Entry rule saved in this browser.");wfRender();return true;}
    case "entry-builder":wfEntryLeave("SCR-203",id||wfUi.workflow?.id||"");return true;
    case "entry-back":wfEntryLeave("SCR-201");return true;
    case "create":wfStart();return true;
    case "open":wfUi.openMenu=null;wfOpenItem(id);return true;
    case "copy":{const item=wfCatalog.find(x=>x.id===id);if(item&&item.scope!=="Standalone")wfCopyWorkflow(item);return true;}
    case "save-draft":wfSaveDraft();return true;
    case "continue-simulate":{const input=document.querySelector("#wf-name");if(input)wfUi.workflow.name=input.value.trim();const check=wfValidate();if(check.errors.length){wfValidationModal();return true;}wfUi.step=2;wfUi.simulation=null;wfRender();return true;}
    case "validate":wfValidationModal();return true;
    case "publish":{const check=wfValidate();if(check.errors.length){wfValidationModal();return true;}const wf=wfUi.workflow;const base=wf.version&&wf.version.startsWith("v")?Number(wf.version.slice(1).split(".")[0]):0;wf.version="v"+(base+1)+".0";wfUpsertCatalog("Active");wfUi.workflow=null;renderWorkflowCatalog();wfNotify("Workflow published as "+wf.version+".");return true;}
    case "run-simulation":wfRunSimulation();return true;
    case "add-step":wfAddNode("step");return true;
    case "add-branch":wfAddNode("branch");return true;
    case "add-end":wfAddNode("end");return true;
    case "add-connector":wfConnectorModal(target.dataset.source||wfUi.selectedNode||"");return true;
    case "create-connector":{
      const modal=document.querySelector("#modal-root"),from=modal.querySelector("#wf-new-from").value,to=modal.querySelector("#wf-new-to").value,type=modal.querySelector("#wf-new-type").value;
      if(from===to){wfNotify("Choose two different workflow elements.");return true;}
      const isDefault=type==="Alternative"&&modal.querySelector("#wf-new-default").checked;
      const condition=type==="Alternative"&&!isDefault?{id:wfId(),field:modal.querySelector("#wf-new-field").value,operator:modal.querySelector("#wf-new-operator").value,value:modal.querySelector("#wf-new-value").value,onMissing:"stop"}:null;
      const conditions=condition?[{id:wfId(),join:"AND",conditions:[condition]}]:[];
      const connector={id:wfId(),from:from,to:to,type:type,trigger:type==="Alternative"?"When condition matches":"When source completes",label:modal.querySelector("#wf-new-label").value.trim()||(isDefault?"Otherwise":type),condition:null,conditions:conditions,isDefault:isDefault,joinRule:"ALL",joinThreshold:1};
      wfUi.workflow.connectors.push(connector);modal.innerHTML="";wfUi.selectedConnector=connector.id;wfUi.selectedNode=null;wfRender();return true;
    }
    case "add-doc":{
      const node=wfUi.workflow.nodes.find(n=>n.id===nodeId);if(!node)return true;
      const choices=wfAvailableDocuments();const modal=document.querySelector("#modal-root");
      modal.innerHTML='<div class="overlay"><div class="modal wf-modal" role="dialog" aria-modal="true" aria-labelledby="wf-add-document-title"><div class="modal-head"><div><h2 id="wf-add-document-title">Add document item</h2><p class="panel-sub">Select an active, validated version. The workflow pins this version.</p></div><button class="icon-button" data-wf-close aria-label="Close">×</button></div><div class="modal-body"><label class="wf-field"><span>Document version</span><select id="wf-add-document-select">'+wfDocumentOptions("")+'</select></label>'+(!choices.length?'<p class="wf-sim-pending">No active validated published documents are available.</p>':"")+'</div><div class="modal-actions"><button class="button" data-wf-close>Cancel</button><button class="button primary" data-wf-action="confirm-add-doc" data-node="'+nodeId+'" disabled>Add item</button></div></div></div>';return true;
    }
    case "confirm-add-doc":{
      const node=wfUi.workflow.nodes.find(n=>n.id===nodeId),docId=document.querySelector("#wf-add-document-select").value,entry=wfAvailableDocuments().find(x=>x.doc.id===docId);
      if(node&&node.docs.length===0&&entry){node.docs.push(wfPinnedDocument(entry.doc,entry.version));document.querySelector("#modal-root").innerHTML="";wfRender();}return true;
    }
    case "remove-doc":{const node=wfUi.workflow.nodes.find(n=>n.id===nodeId);if(node)node.docs.splice(Number(target.dataset.index),1);wfRender();return true;}
    case "delete-node":if(nodeId){wfUi.workflow.nodes=wfUi.workflow.nodes.filter(n=>n.id!==nodeId);wfUi.workflow.connectors=wfUi.workflow.connectors.filter(c=>c.from!==nodeId&&c.to!==nodeId);wfUi.selectedNode=null;wfRender();}return true;
    case "delete-connector":wfUi.workflow.connectors=wfUi.workflow.connectors.filter(c=>c.id!==connectorId);wfUi.selectedConnector=null;wfRender();return true;
    case "clear-start-settings":{const node=wfUi.workflow.nodes.find(n=>n.id===nodeId);if(node){node.conditions=[];wfUi.workflow.instanceLimit="";wfRender();}return true;}
    case "clear-step-settings":{const node=wfUi.workflow.nodes.find(n=>n.id===nodeId);if(node){node.conditions=[];node.skipWhen="continue";node.instanceLimit="";wfRender();}return true;}
    case "clear-end-settings":{const node=wfUi.workflow.nodes.find(n=>n.id===nodeId);if(node){node.conditions=[];node.endCondition="All required documents completed";wfRender();}return true;}
    case "clear-route-condition":{const connector=wfUi.workflow.connectors.find(c=>c.id===connectorId);if(connector){connector.condition=null;connector.conditions=[];connector.legacyCondition="";wfRender();}return true;}
    case "clear-selection":wfUi.selectedNode=null;wfUi.selectedConnector=null;wfRender();return true;
    case "zoom-in":wfUiExtras.zoom=Math.min(1.5,wfUiExtras.zoom+0.1);wfRender();return true;
    case "zoom-out":wfUiExtras.zoom=Math.max(.5,wfUiExtras.zoom-.1);wfRender();return true;
    case "fit":wfUiExtras.zoom=1;wfRender();document.querySelector(".wf-canvas-scroll")?.scrollTo({top:0,left:0,behavior:"smooth"});return true;
    case "node-up":case "node-down":{
      const index=wfUi.workflow.nodes.findIndex(n=>n.id===nodeId),next=index+(action==="node-up"?-1:1);
      if(index>=0&&next>=0&&next<wfUi.workflow.nodes.length){const list=wfUi.workflow.nodes;[list[index],list[next]]=[list[next],list[index]];list.forEach((n,i)=>n.y=Math.max(8,Math.min(90,10+i*15)));wfUi.selectedNode=nodeId;wfRender();}return true;
    }
    case "remove-condition":case "remove-group":{
      const owner=wfConditionOwner(target.dataset.owner,target.dataset.ownerId);if(owner){if(action==="remove-group")owner.conditions=(owner.conditions||[]).filter(g=>g.id!==target.dataset.group);else {const group=(owner.conditions||[]).find(g=>g.id===target.dataset.group);if(group){if(target.dataset.owner==="connector"&&group.conditions.length===1)group.conditions[0]={id:wfId(),field:"",operator:"equals",value:"",onMissing:"stop"};else group.conditions=group.conditions.filter(c=>c.id!==target.dataset.condition);if(!group.conditions.length)owner.conditions=owner.conditions.filter(g=>g.id!==group.id);}}if(wfUi.entryRules)wfUi.entryRuleDirty=true;wfRender();}return true;
    }
    case "add-condition":{
      const owner=wfConditionOwner(target.dataset.owner,target.dataset.ownerId),group=owner&&(owner.conditions||[]).find(g=>g.id===target.dataset.group);if(group){group.conditions.push({id:wfId(),field:"",operator:"equals",value:"",onMissing:"stop"});if(wfUi.entryRules)wfUi.entryRuleDirty=true;wfRender();}return true;
    }
    case "add-group":wfAddConditionGroup(target.dataset.owner,target.dataset.ownerId);if(wfUi.entryRules)wfUi.entryRuleDirty=true;wfRender();return true;
    case "back-catalog":wfUi.workflow=null;renderWorkflowCatalog();return true;
    case "back-builder":wfUi.step=1;wfRender();return true;
    case "validation-to-sim":document.querySelector("#modal-root").innerHTML="";wfUi.step=2;wfRender();return true;
    default:return false;
  }
}
function wfEnhancedClick(event){
  const target=event.target.closest("[data-wf-action],[data-wf-node-select],[data-wf-connector],[data-wf-menu]");
  if(!target)return;
  if(target.hasAttribute("data-wf-menu")){event.preventDefault();event.stopImmediatePropagation();wfUi.openMenu=wfUi.openMenu===target.dataset.wfMenu?null:target.dataset.wfMenu;renderWorkflowCatalog();return;}
  if(event.target.closest("input,select,textarea")&&target.hasAttribute("data-wf-node-select")){event.stopImmediatePropagation();return;}
  if(target.hasAttribute("data-wf-node-select")){event.preventDefault();event.stopImmediatePropagation();wfUi.selectedNode=target.dataset.wfNodeSelect;wfUi.selectedConnector=null;wfRender();if(wfUi.view==="diagram")requestAnimationFrame(()=>[...document.querySelectorAll(".wf-canvas .wf-node")].find(node=>node.dataset.wfNodeSelect===wfUi.selectedNode)?.focus({preventScroll:true}));return;}
  if(target.hasAttribute("data-wf-connector")&&!target.dataset.wfAction){event.preventDefault();event.stopImmediatePropagation();wfUi.selectedConnector=target.dataset.wfConnector;wfUi.selectedNode=null;wfRender();return;}
  if(wfHandleEnhancedAction(target.dataset.wfAction,target)){event.preventDefault();event.stopImmediatePropagation();}
}
function wfChangeControl(target){
  if(target.matches("[data-wf-scope]")){wfUi.workflow.scope=target.value;const start=wfUi.workflow.nodes.find(n=>n.type==="start");if(start)start.scope=target.value;wfUiExtras.context={};wfRender();return true;}
  if(target.matches("[data-wf-instance-limit]")){wfUi.workflow.instanceLimit=target.value;return true;}
  if(target.matches("[data-wf-node][data-prop]")){
    const node=wfUi.workflow.nodes.find(n=>n.id===target.dataset.wfNode);if(!node)return true;
    if(["committeeSource","renewal"].includes(target.dataset.prop)){const item=node.docs?.[Number(target.dataset.index)];if(item)item[target.dataset.prop]=target.value;return true;}
    if(target.dataset.prop==="documentId"){wfSelectDocument(node.id,Number(target.dataset.index),target.value);return true;}
    if(target.dataset.prop==="approverFlowOverride"){const item=node.docs?.[Number(target.dataset.index)];if(item)item.approverFlowOverride=target.value;return true;}
    const prop=target.dataset.prop;if(["min","max","required"].includes(prop)){const doc=node.docs[Number(target.dataset.index)];if(doc){if(prop==="required"){doc.required=target.value==="true";if(doc.required&&doc.min<1)doc.min=1;if(!doc.required&&doc.min<0)doc.min=0;}else if(prop==="max")doc.max=target.value===""?null:Number(target.value);else doc.min=Number(target.value||0);}}
    else node[prop]=target.type==="number"&&target.value!==""?Number(target.value):target.value;
    if(prop==="endCondition"&&node.endCondition==="All required documents completed")node.conditions=[];
    if(prop==="name")document.querySelectorAll("[data-wf-node-select='"+node.id+"'] .wf-node-copy strong").forEach(e=>e.textContent=node.name);
    return true;
  }
  if(target.matches("[data-wf-connector-prop]")){
    const c=wfUi.workflow.connectors.find(x=>x.id===target.dataset.connector);if(!c)return true;
    const prop=target.dataset.wfConnectorProp;c[prop]=target.type==="checkbox"?target.checked:(target.type==="number"?Number(target.value):target.value);
    if(prop==="type"){c.trigger=c.type==="Alternative"?"When condition matches":"When source completes";if(c.type!=="Alternative"){c.condition=null;c.conditions=[];c.legacyCondition="";c.isDefault=false;}}
    return true;
  }
  if(target.matches("[data-wf-cond-prop]")){
    const row=target.closest("[data-condition-id]"),group=row&&target.closest("[data-group]"),ownerEl=target.closest(".wf-condition-editor"),ownerType=ownerEl?.dataset.owner||ownerEl?.querySelector("[data-owner]")?.dataset.owner,ownerId=ownerEl?.dataset.ownerId||ownerEl?.querySelector("[data-owner-id]")?.dataset.ownerId;
    const id=row?.dataset.conditionId;if(!id)return true;
    let condition=null;
    if(ownerType==="connector"){const c=wfUi.workflow.connectors.find(x=>x.id===ownerId);condition=c?.conditions?.flatMap(g=>g.conditions||[]).find(item=>item.id===id);}
    else {const owner=wfUi.workflow.nodes.find(n=>n.id===ownerId);condition=owner?.conditions?.flatMap(g=>g.conditions||[]).find(c=>c.id===id);}
    if(condition){const prop=target.dataset.wfCondProp;condition[prop]=target.value;if(prop==="field"){const fields=ownerType==="start"?wfFieldCatalog(ownerId):wfFieldCatalog();const field=fields.find(f=>f.id===target.value);condition.operator=wfConditionOperatorOptions(field)[0];condition.value="";}if(prop==="operator"&&["isEmpty","isNotEmpty"].includes(target.value))condition.value="";if(prop==="operator"&&!["isEmpty","isNotEmpty"].includes(target.value)&&!condition.value)condition.value="";if(wfUi.entryRules)wfUi.entryRuleDirty=true;}
    return true;
  }
  if(target.matches("[data-wf-group-prop]")){
    const owner=wfConditionOwner(target.dataset.owner,target.dataset.ownerId),group=owner?.conditions?.find(g=>g.id===target.dataset.group);if(group)group.join=target.value;if(wfUi.entryRules)wfUi.entryRuleDirty=true;return true;
  }
  if(target.id==="wf-add-document-select"){const confirm=document.querySelector("[data-wf-action='confirm-add-doc']");if(confirm)confirm.disabled=!target.value;return true;}
  if(target.matches("[data-wf-sim-key]")||target.matches("[data-wf-sim-missing]"))return false;
  return false;
}
document.querySelector("#app-content").addEventListener("click",wfEnhancedClick,true);
document.querySelector("#modal-root").addEventListener("click",wfEnhancedClick,true);
document.querySelector("#app-content").addEventListener("change",event=>{
  const target=event.target;if(!wfUi.workflow)return;
  if(target.matches("[data-wf-sim-key]")){wfUiExtras.context[target.dataset.wfSimKey]=target.value;return;}
  if(target.matches("[data-wf-sim-missing]")){wfUiExtras.missing[target.dataset.wfSimMissing]=target.checked;if(target.checked)delete wfUiExtras.context[target.dataset.wfSimMissing];return;}
  if(target.id==="wf-add-document-select"){const button=document.querySelector("[data-wf-action='confirm-add-doc']");if(button)button.disabled=!target.value;event.stopImmediatePropagation();return;}
  const isCondition=target.matches("[data-wf-cond-prop],[data-wf-group-prop]");
  if(isCondition){wfChangeControl(target);event.stopImmediatePropagation();if(["field","operator","onMissing"].includes(target.dataset.wfCondProp))wfRender();return;}
  if(target.matches("[data-wf-node][data-prop='documentId']")){wfSelectDocument(target.dataset.wfNode,Number(target.dataset.index),target.value);event.stopImmediatePropagation();return;}
  if(wfChangeControl(target)){event.stopImmediatePropagation();if(target.matches("[data-wf-connector-prop]")||target.matches("[data-wf-node][data-prop='endCondition']")||target.matches("[data-wf-node][data-prop='approverFlowOverride']"))wfRender();}
},true);
document.querySelector("#modal-root").addEventListener("change",event=>{
  const target=event.target;if(target.id==="wf-add-document-select"){const button=document.querySelector("[data-wf-action='confirm-add-doc']");if(button)button.disabled=!target.value;event.stopImmediatePropagation();}
},true);
document.querySelector("#app-content").addEventListener("change",event=>{if(wfUi.workflow&&wfChangeControl(event.target)){event.stopImmediatePropagation();}});
document.querySelector("#app-content").addEventListener("input",event=>{
  if(!wfUi.workflow)return;const target=event.target;
  if(target.id==="wf-name"){wfUi.workflow.name=target.value;return;}
  if(target.matches("[data-wf-node][data-prop='name']")){const node=wfUi.workflow.nodes.find(n=>n.id===target.dataset.wfNode);if(node)node.name=target.value;return;}
  if(target.matches("[data-wf-node][data-prop='due']")){const node=wfUi.workflow.nodes.find(n=>n.id===target.dataset.wfNode);if(node)node.due=target.value;return;}
  if(target.matches("[data-wf-cond-prop]")){wfChangeControl(target);return;}
  if(target.matches("[data-wf-connector-prop]")){const c=wfUi.workflow.connectors.find(x=>x.id===target.dataset.connector);if(c)c[target.dataset.wfConnectorProp]=target.value;return;}
});
document.querySelector("#app-content").addEventListener("change",event=>{
  const target=event.target;if(!wfUi.workflow)return;
  if(target.matches("[data-wf-sim-key]")||target.matches("[data-wf-sim-missing]")){
        if(target.matches("[data-wf-sim-missing]")){wfUiExtras.missing[target.dataset.wfSimMissing]=target.checked;if(target.checked)delete wfUiExtras.context[target.dataset.wfSimMissing];else {const f=wfFieldCatalog().find(x=>x.id===target.dataset.wfSimMissing),type=String(f?.type||"").toLowerCase();wfUiExtras.context[target.dataset.wfSimMissing]=f&&f.options&&f.options[0]||(type==="date"?"2026-12-03":type==="datetime"?"2026-12-03T09:00":"0");}}
    else wfUiExtras.context[target.dataset.wfSimKey]=target.value;
    return;
  }
  const conditionTarget=target.matches("[data-wf-cond-prop]")||target.matches("[data-wf-group-prop]");
  if(conditionTarget){wfChangeControl(target);if(target.dataset.wfCondProp==="field"||target.dataset.wfCondProp==="operator"){const pos=target.getBoundingClientRect();const editor=target.closest(".wf-condition-editor");const old=editor?.innerHTML;wfRender();}event.stopImmediatePropagation();return;}
  if(wfChangeControl(target)){event.stopImmediatePropagation();if(target.matches("[data-wf-scope]"))return;}
});
document.querySelector("#app-content").addEventListener("change",event=>{
  const target=event.target;if(target.matches("[data-wf-node][data-prop='documentId']"))wfSelectDocument(target.dataset.wfNode,Number(target.dataset.index),target.value);
});
document.querySelector("#app-content").addEventListener("dragstart",event=>{
  const node=event.target.closest("[data-wf-node-select]");if(node){event.dataTransfer.setData("text/plain",node.dataset.wfNodeSelect);event.dataTransfer.effectAllowed="move";}
});
