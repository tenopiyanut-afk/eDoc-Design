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
function wfDocLabel(doc,version){
  return (doc.name||doc.id)+(doc.short?" · "+doc.short:"")+" · v"+version.number;
}
function wfPinnedDocument(doc,version){
  const approval=version.approvalFlow||version.approverFlow||"No approval required";
  return {id:wfId(),documentId:doc.id,documentName:doc.name||doc.id,shortName:doc.short||"",versionNumber:version.number,document:wfDocLabel(doc,version),required:true,min:1,max:1,approval:approval,versionSnapshot:wfClone(version),committeeSource:version.committeeSource||"",renewal:version.renewal||"None",renewalNoticeDays:version.renewalNoticeDays||""};
}
function wfJoinMode(value){
  const mode=String(value||"ALL").toUpperCase();
  return mode.includes("ANY")?"ANY":mode.includes("THRESH")?"THRESHOLD":"ALL";
}
function wfGroups(groups){
  if(!Array.isArray(groups))return [];
  return groups.map(group=>{
    const raw=group.conditions||group.rows||[];
    return {id:group.id||wfId(),join:(group.join==="OR"||group.operator==="OR")?"OR":"AND",conditions:raw.map(c=>({id:c.id||wfId(),field:c.field||c.sourceField||c.fieldId||"",operator:c.operator||"equals",value:c.value??"",onMissing:c.onMissing||c.missingBehavior||"pending",defaultValue:c.defaultValue??""}))};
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
        item.approval=item.approval||"No approval required";item.versionSnapshot=item.versionSnapshot||null;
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
    c.joinRule=wfJoinMode(c.joinRule);c.joinThreshold=Number(c.joinThreshold)||1;
  });
  if(start)wf.rootConditions=wfClone(start.conditions||[]);
  return wf;
}
function wfFreshGraph(scope,name){
  const start=wfId(),step=wfId(),end=wfId(),available=wfAvailableDocuments()[0];
  const docs=available?[wfPinnedDocument(available.doc,available.version)]:[];
  const nodes=[
    {id:start,type:"start",name:scope==="Standalone"?"Standalone request received":"Project submitted",scope:scope,conditions:[],x:50,y:12},
    {id:step,type:"step",name:"Review request",docs:docs,executionScope:"Project members",departmentSource:"Project department",due:"5 business days",conditions:[],skipWhen:"continue",instanceLimit:"",x:50,y:48},
    {id:end,type:"end",name:"Workflow complete",endCondition:"All required documents completed",x:50,y:83}
  ];
  return {nodes:nodes,connectors:[{id:wfId(),from:start,to:step,type:"Sequential",trigger:"Start",label:"Start"},{id:wfId(),from:step,to:end,type:"Sequential",trigger:"When source completes",label:"Complete"}]};
}
function wfNewWorkflow(scope,source){
  if(source){return wfMakeDraftCopy(source);}
  const graph=wfFreshGraph(scope,"");
  return {id:wfId(),name:"New workflow",scope:scope,status:"Draft",version:"Draft",nodes:graph.nodes,connectors:graph.connectors,updated:"Not saved yet",by:"Admin User",instances:0,publishedVersions:[]};
}
function wfRegenerateIds(wf){
  const map=new Map(),docMap=new Map();
  wf.nodes.forEach(n=>{const old=n.id;n.id=wfId();map.set(old,n.id);(n.docs||[]).forEach(d=>{const oldDoc=d.id;d.id=wfId();docMap.set(oldDoc,d.id);});(n.conditions||[]).forEach(g=>{g.id=wfId();(g.conditions||[]).forEach(c=>c.id=wfId());});});
  wf.nodes.forEach(n=>(n.conditions||[]).forEach(g=>(g.conditions||[]).forEach(c=>{if(c.field&&c.field.startsWith("doc:")){const parts=c.field.split(":");if(docMap.has(parts[1]))c.field="doc:"+docMap.get(parts[1])+":"+parts.slice(2).join(":");}})));
  wf.connectors.forEach(c=>{c.id=wfId();c.from=map.get(c.from)||c.from;c.to=map.get(c.to)||c.to;if(c.condition&&c.condition.id)c.condition.id=wfId();if(c.condition&&c.condition.field&&c.condition.field.startsWith("doc:")){const parts=c.condition.field.split(":");if(docMap.has(parts[1]))c.condition.field="doc:"+docMap.get(parts[1])+":"+parts.slice(2).join(":");}});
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
  const item=wfCatalog.find(row=>row.id===id);if(!item)return;
  if(item.status==="Draft"){wfUi.workflow=wfNormalizeWorkflow(item,true);wfUi.step=1;wfUi.view="diagram";wfUi.selectedNode=wfUi.workflow.nodes.find(n=>n.type==="start")?.id||wfUi.workflow.nodes[0]?.id;wfUi.selectedConnector=null;wfUi.simulation=null;wfRender();}
  else wfShowDetails(item);
}
function wfFieldCatalog(){
  const fields=[];
  if(wfUi.workflow.scope==="Project-based"){
    fields.push({id:"ctx:projectType",name:"Project type",type:"Selection",options:["Capital project","Operational","Purchase Request"]},{id:"ctx:budgetAmount",name:"Budget amount",type:"Number"},{id:"ctx:department",name:"Department",type:"Selection",options:["Finance","Operations","Human Resources"]},{id:"ctx:requester",name:"Requester",type:"Text"});
  }else{
    fields.push({id:"ctx:documentType",name:"Document type",type:"Selection",options:["Purchase Request","Invoice","Vendor Assessment"]},{id:"ctx:requestAmount",name:"Request amount",type:"Number"},{id:"ctx:department",name:"Department",type:"Selection",options:["Finance","Operations","Human Resources"]},{id:"ctx:requester",name:"Requester",type:"Text"});
  }
  fields.push(
    {id:"ctx:currentDate",name:"Current date",type:"Date"},
    {id:"ctx:currentDateTime",name:"Current date and time",type:"DateTime"},
    {id:"ctx:documentStartDate",name:"Document start date",type:"Date"},
    {id:"ctx:documentEndDate",name:"Document end date",type:"Date"},
    {id:"ctx:effectivityStatus",name:"Document effectivity status",type:"Selection",options:["Effective","Not yet effective","Expired","No expiry"]},
    {id:"ctx:renewalInfo",name:"Renewal information",type:"Text"}
  );
  wfUi.workflow.nodes.filter(n=>n.type==="step").forEach(n=>(n.docs||[]).forEach(d=>{
    ((d.versionSnapshot&&d.versionSnapshot.fields)||[]).forEach(f=>fields.push({id:"doc:"+d.id+":"+String(f.id||f.fieldCode||f.name),name:f.name+" · "+d.documentName,type:f.type||"Text",options:f.options||[]}));
  }));
  wfUi.workflow.nodes.filter(n=>n.type==="step").forEach(n=>{
    fields.push({id:"status:step:"+n.id,name:"Step status · "+n.name,type:"Selection",options:["Completed","In progress","Not started","Skipped"]});
    (n.docs||[]).forEach(d=>fields.push({id:"status:document:"+d.id,name:"Document item status · "+(d.documentName||"Document"),type:"Selection",options:["Completed","In progress","Pending","Skipped"]}));
  });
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
  const fields=wfFieldCatalog();
  if(owner==="connector"){
    const connector=wfUi.workflow.connectors.find(c=>c.id===ownerId);
    const c=connector&&connector.condition||{id:wfId(),field:"",operator:"equals",value:"",onMissing:"pending"};
    const field=fields.find(f=>f.id===c.field);
    const fieldOptions=fields.map(f=>'<option value="'+wfEscape(f.id)+'" '+(c.field===f.id?"selected":"")+'>'+wfEscape(f.name)+'</option>').join("");
    const ops=wfConditionOperatorOptions(field).map(op=>'<option value="'+op+'" '+(c.operator===op?"selected":"")+'>'+wfEscape(op.replace(/[A-Z]/g,m=>" "+m.toLowerCase()))+'</option>').join("");
    const fieldType=String(field&&field.type||"").toLowerCase();
    let valueControl=fieldType.includes("number")?'<input type="number" value="'+wfEscape(c.value)+'" data-wf-cond-prop="value" placeholder="Value">':fieldType.includes("datetime")?'<input type="datetime-local" value="'+wfEscape(c.value)+'" data-wf-cond-prop="value">':fieldType.includes("date")?'<input type="date" value="'+wfEscape(c.value)+'" data-wf-cond-prop="value">':'<input type="text" value="'+wfEscape(c.value)+'" data-wf-cond-prop="value" placeholder="Value">';
    if(field&&field.options&&field.options.length)valueControl='<select data-wf-cond-prop="value"><option value="">Select value</option>'+field.options.map(v=>'<option '+(String(c.value)===String(v)?"selected":"")+'>'+wfEscape(v)+'</option>').join("")+'</select>';
    const fallback=c.onMissing==="default"?'<input type="text" data-wf-cond-prop="defaultValue" value="'+wfEscape(c.defaultValue||"")+'" placeholder="Fallback value">':'<span></span>';
    return '<div class="wf-condition-editor" data-owner="connector" data-owner-id="'+ownerId+'"><div class="wf-condition-edit-row" data-condition-id="'+c.id+'"><select data-wf-cond-prop="field" aria-label="Field"><option value="">Select field</option>'+fieldOptions+'</select><select data-wf-cond-prop="operator" aria-label="Operator">'+ops+'</select>'+valueControl+'<select data-wf-cond-prop="onMissing" aria-label="If source is missing"><option value="pending" '+(c.onMissing==="pending"?"selected":"")+'>Mark pending</option><option value="noMatch" '+(c.onMissing==="noMatch"?"selected":"")+'>Treat as no match</option><option value="default" '+(c.onMissing==="default"?"selected":"")+'>Use default value</option></select>'+fallback+'</div></div>';
  }
  if(!groups.length)return '<div class="wf-condition-empty">No conditions. This rule always matches.</div>';
  return '<div class="wf-condition-groups">'+groups.map((g,gi)=>{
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
      const fallback=c.onMissing==="default"?'<input type="text" value="'+wfEscape(c.defaultValue||"")+'" data-wf-cond-prop="defaultValue" placeholder="Fallback value">':'<span></span>';
      return '<div class="wf-condition-edit-row" data-condition-id="'+c.id+'"><select data-wf-cond-prop="field" aria-label="Field"><option value="">Select field</option>'+fieldOptions+'</select><select data-wf-cond-prop="operator" aria-label="Operator">'+ops+'</select>'+ (needsValue?valueControl:'<span class="wf-no-value">No value</span>') +'<select data-wf-cond-prop="onMissing" aria-label="If source is missing"><option value="pending" '+(c.onMissing==="pending"?"selected":"")+'>Mark pending</option><option value="noMatch" '+(c.onMissing==="noMatch"?"selected":"")+'>Treat as no match</option><option value="default" '+(c.onMissing==="default"?"selected":"")+'>Use default value</option></select>'+fallback+'<button type="button" data-wf-action="remove-condition" data-owner="'+owner+'" data-owner-id="'+ownerId+'" data-group="'+g.id+'" data-condition="'+c.id+'" aria-label="Remove condition">×</button></div>';
    }).join("");
    return '<section class="wf-condition-group-edit"><header><strong>Condition group '+(gi+1)+'</strong><select data-wf-group-prop="join" data-owner="'+owner+'" data-owner-id="'+ownerId+'" data-group="'+g.id+'" aria-label="Conditions in group"><option '+(g.join==="AND"?"selected":"")+'>AND</option><option '+(g.join==="OR"?"selected":"")+'>OR</option></select><button type="button" data-wf-action="remove-group" data-owner="'+owner+'" data-owner-id="'+ownerId+'" data-group="'+g.id+'">Remove group</button></header>'+rows+'<button type="button" class="wf-add-condition" data-wf-action="add-condition" data-owner="'+owner+'" data-owner-id="'+ownerId+'" data-group="'+g.id+'">＋ Add condition</button></section>';
  }).join('<div class="wf-condition-or">OR</div>')+'</div>';
}
function wfAddConditionGroup(owner,ownerId){
  const target=wfConditionOwner(owner,ownerId);if(!target)return;
  if(owner==="connector"){target.condition={id:wfId(),field:"",operator:"equals",value:"",onMissing:"pending"};return;}
  target.conditions=target.conditions||[];target.conditions.push({id:wfId(),join:"AND",conditions:[{id:wfId(),field:"",operator:"equals",value:"",onMissing:"pending"}]});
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
  const inspector=document.querySelector(".wf-inspector-scroll");
  const node=wf.nodes.find(n=>n.id===wfUi.selectedNode);
  if(inspector&&node&&node.type==="start"){
    const base=inspector.querySelector(".wf-inspector-section");
    const section=document.createElement("section");section.className="wf-inspector-section wf-start-settings";
    section.innerHTML='<h3>Start scope and conditions</h3><label class="wf-side-field">Workflow scope<select data-wf-scope><option '+(wf.scope==="Project-based"?"selected":"")+'>Project-based</option><option '+(wf.scope==="Standalone"?"selected":"")+'>Standalone</option></select></label><label class="wf-side-field">Maximum active instances<input type="number" min="1" data-wf-instance-limit value="'+wfEscape(wf.instanceLimit||"")+'" placeholder="No limit"></label><div class="wf-condition-editor"><h4>Start conditions</h4>'+wfConditionEditor(node.conditions||[],"start",node.id)+'</div><button type="button" class="wf-add-condition" data-wf-action="add-group" data-owner="start" data-owner-id="'+node.id+'">＋ Add condition group</button>';
    if(base)base.after(section);else inspector.prepend(section);
  }else if(inspector&&node&&node.type==="step"){
    const section=document.createElement("section");section.className="wf-inspector-section wf-step-conditions";
    section.innerHTML='<h3>Step conditions</h3><p class="wf-small-copy">Conditions use workflow context or fields from pinned document versions.</p><label class="wf-side-field">When condition is not met<select data-wf-node="'+node.id+'" data-prop="skipWhen"><option value="continue" '+(node.skipWhen==="continue"?"selected":"")+'>Keep step pending</option><option value="skip" '+(node.skipWhen==="skip"?"selected":"")+'>Skip this step</option></select></label><div class="wf-condition-editor">'+wfConditionEditor(node.conditions||[],"step",node.id)+'</div><button type="button" class="wf-add-condition" data-wf-action="add-group" data-owner="step" data-owner-id="'+node.id+'">＋ Add condition group</button><label class="wf-side-field">Maximum instances<input type="number" min="1" data-wf-node="'+node.id+'" data-prop="instanceLimit" value="'+wfEscape(node.instanceLimit||"")+'" placeholder="No limit"></label>';
    inspector.append(section);
    const cards=inspector.querySelectorAll(".wf-doc-card");
    cards.forEach((card,index)=>{
      const item=node.docs[index];if(!item)return;
      const status=wfRefStatus(item),valid=status.startsWith("Pinned");
      const title=card.querySelector(".wf-doc-card-head strong");if(title)title.textContent=item.documentName||item.document||"Document item";
      const statusLabel=card.querySelector(".wf-doc-card-head small");if(statusLabel){statusLabel.textContent=status;statusLabel.classList.toggle("invalid",!valid);}
      const participation=card.querySelector('[data-prop="required"]');if(participation)participation.value=item.required?"true":"false";
      const minimum=card.querySelector('[data-prop="min"]');if(minimum){minimum.min=item.required?"1":"0";minimum.value=String(item.min);}
      const maximum=card.querySelector('[data-prop="max"]');if(maximum){maximum.min=String(item.min);maximum.value=item.max==null?"":String(item.max);maximum.placeholder="Unlimited";}
      const selector=document.createElement("label");selector.className="wf-doc-ref-select";selector.innerHTML='Document Core version<select data-wf-node="'+node.id+'" data-prop="documentId" data-index="'+index+'">'+wfDocumentOptions(item.documentId||"")+'</select>';
      card.insertBefore(selector,card.querySelector(".wf-doc-config"));
      const approval=card.querySelector(".wf-bound-approval strong");if(approval)approval.textContent=item.approval||"No approval required";
      const snapshot=item.versionSnapshot||{};let html="";
      if(snapshot.committeeSourceRequired||/committee/i.test(String(snapshot.approvalFlow||snapshot.approverFlow||item.approval||"")))html+='<label class="wf-side-field">Committee source<select data-wf-node="'+node.id+'" data-prop="committeeSource" data-index="'+index+'"><option value="">Select a committee source</option>'+["Project committee","Department committee","Source document committee"].map(x=>'<option '+(item.committeeSource===x?"selected":"")+'>'+x+'</option>').join("")+'</select></label>';
      if(snapshot.renewalRequired||snapshot.expiryRequired)html+='<label class="wf-side-field">Renewal handling<select data-wf-node="'+node.id+'" data-prop="renewal" data-index="'+index+'"><option '+(!item.renewal||item.renewal==="None"?"selected":"")+'>None</option><option '+(item.renewal==="Renew on expiry"?"selected":"")+'>Renew on expiry</option><option '+(item.renewal==="Manual review"?"selected":"")+'>Manual review</option></select></label>';
      if(html){const extra=document.createElement("div");extra.className="wf-doc-extra";extra.innerHTML=html;card.append(extra);}
    });
  }else if(inspector&&node&&node.type==="end"){
    const section=document.createElement("section");section.className="wf-inspector-section wf-end-conditions";
    section.innerHTML='<h3>Custom end conditions</h3>'+(node.endCondition==="Custom condition"?'<p class="wf-small-copy">Every condition must resolve before this end is accepted.</p><div class="wf-condition-editor"><h4>End conditions</h4>'+wfConditionEditor(node.conditions||[],"end",node.id)+'</div><button type="button" class="wf-add-condition" data-wf-action="add-group" data-owner="end" data-owner-id="'+node.id+'">＋ Add condition group</button>':'<p class="wf-small-copy">Select “Custom condition” above to require structured field rules at this end.</p>');
    inspector.append(section);
  }
  const currentConnector=wfUi.selectedConnector&&wf.connectors.find(c=>c.id===wfUi.selectedConnector);
  if(inspector&&currentConnector){
    const free=inspector.querySelector('[data-wf-connector-prop="condition"]');
    if(free){
      const section=document.createElement("div");section.className="wf-condition-editor wf-connector-condition";
      section.innerHTML='<h3>Route condition</h3>'+wfConditionEditor([],"connector",currentConnector.id);
      free.parentElement.replaceWith(section);
    }
    if(currentConnector.type==="Parallel join"){
      const joinSelect=inspector.querySelector('[data-wf-connector-prop="joinRule"]');
      if(joinSelect){joinSelect.innerHTML='<option value="ALL">All required paths</option><option value="ANY">Any path</option><option value="THRESHOLD">Threshold</option>';joinSelect.value=wfJoinMode(currentConnector.joinRule);}
    }
  }
  document.querySelectorAll(".wf-inspector-footer [data-wf-action='replace-node']").forEach(el=>el.remove());
  const canvas=document.querySelector(".wf-canvas");
  if(canvas){canvas.style.zoom=String(wfUiExtras.zoom);const label=document.querySelector(".wf-canvas-controls span");if(label)label.textContent=Math.round(wfUiExtras.zoom*100)+"%";}
}
function wfEnhancedRender(){
  wfUi.workflow=wfUi.workflow?wfNormalizeWorkflow(wfUi.workflow,true):null;
  wfBaseRender();
  if(wfUi.workflow&&wfUi.step===1)wfEnhanceBuilderDOM();
}
wfRender=wfEnhancedRender;
function wfRenderTable(){
  const wf=wfUi.workflow;
  let rows=wf.nodes.map((n,i)=>{
    const docs=(n.docs||[]).map(d=>d.documentName||d.document||"").join(", ");
    const move='<div class="wf-order-actions"><button data-wf-action="node-up" data-node="'+n.id+'" '+(i===0?"disabled":"")+' aria-label="Move up">↑</button><button data-wf-action="node-down" data-node="'+n.id+'" '+(i===wf.nodes.length-1?"disabled":"")+' aria-label="Move down">↓</button></div>';
    return '<tr class="'+(wfUi.selectedNode===n.id&&!wfUi.selectedConnector?"selected":"")+'" data-wf-node-select="'+n.id+'"><td>'+String(i+1).padStart(2,"0")+move+'</td><td><span class="wf-type-chip '+n.type+'">'+wfEscape(wfNodeKind(n.type))+'</span></td><td><input data-wf-node="'+n.id+'" data-prop="name" value="'+wfEscape(n.name)+'"></td><td>'+wfEscape(docs||"—")+'</td><td>'+wfEscape(n.executionScope||"—")+'</td><td><button class="wf-open-row" data-wf-node-select="'+n.id+'" aria-label="Edit '+wfEscape(n.name)+'">›</button></td></tr>';
  }).join("");
  const connectorRows=wf.connectors.map(c=>'<tr class="'+(wfUi.selectedConnector===c.id?"selected":"")+'" data-wf-connector="'+c.id+'"><td><span class="wf-type-chip connector">'+wfEscape(c.type)+'</span></td><td>'+wfEscape(wf.nodes.find(n=>n.id===c.from)?.name||"Missing node")+'</td><td>'+wfEscape(wf.nodes.find(n=>n.id===c.to)?.name||"Missing node")+'</td><td>'+wfEscape(wfConditionSummary(c.condition)||c.trigger||c.legacyCondition||"No condition")+'</td><td>'+wfEscape(c.label||"—")+'</td><td><button class="wf-open-row" data-wf-connector="'+c.id+'" aria-label="Edit connector">›</button></td></tr>').join("");
  return '<div class="wf-table-builder"><div class="wf-table-intro"><div><h2>Workflow structure</h2><p class="panel-sub">Diagram and table edit one shared workflow.</p></div><button class="button" data-wf-action="add-step">＋ Add document step</button></div><div class="table-wrap"><table class="wf-structure-table"><thead><tr><th>Order</th><th>Element</th><th>Name</th><th>Document items</th><th>Execution scope</th><th></th></tr></thead><tbody>'+rows+'</tbody></table></div><div class="wf-table-intro routes"><div><h2>Flow connectors</h2><p class="panel-sub">Configure sequential, alternative, split, and join paths.</p></div><button class="button" data-wf-action="add-connector">＋ Add connector</button></div><div class="table-wrap"><table class="wf-structure-table"><thead><tr><th>Type</th><th>From</th><th>To</th><th>Condition / trigger</th><th>Route</th><th></th></tr></thead><tbody>'+connectorRows+'</tbody></table></div></div>';
}
function wfConditionSummary(condition){
  if(!condition)return "";const field=wfFieldCatalog().find(f=>f.id===condition.field);return (field?field.name:"Missing field")+" "+String(condition.operator||"equals")+" "+String(condition.value??"");
}
function wfAddNode(type){
  const wf=wfUi.workflow;if(!wf)return;
  const node={id:wfId(),type:type,name:type==="step"?"New document step":type==="branch"?"New condition":"Workflow end",x:50,y:Math.min(86,22+wf.nodes.length*10)};
  if(type==="step"){node.docs=[];node.executionScope="Project members";node.departmentSource="Project department";node.due="";node.conditions=[];node.skipWhen="continue";node.instanceLimit="";}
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
  const wf=wfUi.workflow;const fields=wfFieldCatalog();
  const fromOptions=wf.nodes.map(n=>'<option value="'+n.id+'" '+(n.id===sourceId?"selected":"")+'>'+wfEscape(n.name)+'</option>').join("");
  const toOptions=wf.nodes.filter(n=>n.type!=="start").map(n=>'<option value="'+n.id+'">'+wfEscape(n.name)+'</option>').join("");
  document.querySelector("#modal-root").innerHTML='<div class="overlay"><div class="modal wf-modal wf-connector-modal" role="dialog" aria-modal="true" aria-labelledby="wf-connector-title"><div class="modal-head"><div><h2 id="wf-connector-title">Add flow connector</h2><p class="panel-sub">Connect workflow elements and configure how the route is chosen.</p></div><button class="icon-button" data-wf-close aria-label="Close">×</button></div><div class="modal-body"><div class="wf-connector-selects"><label class="wf-field"><span>From</span><select id="wf-new-from">'+fromOptions+'</select></label><label class="wf-field"><span>To</span><select id="wf-new-to">'+toOptions+'</select></label></div><label class="wf-field"><span>Connector type</span><select id="wf-new-type"><option>Sequential</option><option>Alternative</option><option>Parallel split</option><option>Parallel join</option></select></label><label class="wf-field"><span>Trigger</span><select id="wf-new-trigger"><option>When source completes</option><option>When condition matches</option><option>When prerequisite is met</option></select></label><label class="wf-field"><span>Route name</span><input id="wf-new-label" class="input" placeholder="e.g. Budget approved"></label><div id="wf-new-condition-editor" class="wf-condition-editor" hidden><h3>Route condition</h3><div class="wf-condition-edit-row"><select id="wf-new-field"><option value="">Select field</option>'+fields.map(f=>'<option value="'+wfEscape(f.id)+'">'+wfEscape(f.name)+'</option>').join("")+'</select><select id="wf-new-operator"><option>equals</option><option>notEquals</option><option>greaterThan</option><option>greaterOrEqual</option><option>lessThan</option><option>lessOrEqual</option><option>contains</option></select><input id="wf-new-value" placeholder="Value"><select id="wf-new-missing"><option value="pending">Mark pending if missing</option><option value="noMatch">Treat as no match</option><option value="default">Use a default value</option></select></div></div><label class="wf-check-line"><input type="checkbox" id="wf-new-default"> Use as the default route</label><label class="wf-side-field">Join rule <select id="wf-new-join"><option>ALL</option><option>ANY</option><option>THRESHOLD</option></select></label><label class="wf-side-field" id="wf-new-threshold-wrap" hidden>Required branches <input type="number" min="1" id="wf-new-threshold" value="1"></label><p class="wf-modal-hint">A route condition must use fields available in this workflow scope or a pinned Document Core version.</p></div><div class="modal-actions"><button class="button" data-wf-close>Cancel</button><button class="button primary" data-wf-action="create-connector">Add connector</button></div></div></div>';
  const type=document.querySelector("#wf-new-type");type.onchange=()=>{
    const conditional=["Alternative"].includes(type.value);
    document.querySelector("#wf-new-condition-editor").hidden=!conditional;
    document.querySelector("#wf-new-trigger").value=conditional?"When condition matches":"When source completes";
    document.querySelector("#wf-new-threshold-wrap").hidden=type.value!=="Parallel join";
  };
  document.querySelector("#wf-new-field").onchange=e=>{const field=wfFieldCatalog().find(f=>f.id===e.target.value),operator=document.querySelector("#wf-new-operator"),value=document.querySelector("#wf-new-value");operator.innerHTML=wfConditionOperatorOptions(field).map(op=>'<option value="'+op+'">'+wfEscape(op.replace(/[A-Z]/g,m=>" "+m.toLowerCase()))+'</option>').join("");value.type=field&&String(field.type).toLowerCase().includes("number")?"number":"text";};
  document.querySelector("#wf-new-join").onchange=e=>document.querySelector("#wf-new-threshold-wrap").hidden=e.target.value!=="THRESHOLD";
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
  if(existing)pinned.id=existing.id;node.docs[index]=Object.assign({},pinned,existing?{required:existing.required,min:existing.min,max:existing.max}:{});wfRender();
}
function wfConditionValue(condition,field,context){
  if(!field)return null;let value;
  if(field.id.startsWith("ctx:"))value=context[field.id];
  else {const bits=field.id.split(":");value=context[field.id];}
  const missing=value===undefined||value===null||value==="";
  if(missing&&condition.operator==="isEmpty")return true;
  if(missing&&condition.operator==="isNotEmpty")return false;
  if(missing){
    if(condition.onMissing==="noMatch")return false;
    if(condition.onMissing==="default")value=condition.defaultValue;
    else return null;
  }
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
function wfEvalGroups(groups,context){
  if(!groups||!groups.length)return {matched:true,pending:false};
  const groupResults=groups.map(g=>{
    const results=(g.conditions||[]).map(c=>wfConditionValue(c,wfFieldCatalog().find(f=>f.id===c.field),context));
    if(g.join==="OR")return results.includes(true)?true:results.includes(null)?null:false;
    return results.includes(false)?false:results.includes(null)?null:true;
  });
  if(groupResults.includes(true))return {matched:true,pending:false};
  return {matched:false,pending:groupResults.includes(null)};
}
function wfConditionInvalid(condition){
  if(!condition)return "Add a structured condition.";
  const field=wfFieldCatalog().find(f=>f.id===condition.field);
  if(!field)return "Select an available condition field.";
  if(!condition.operator)return "Choose an operator.";
  if(!["isEmpty","isNotEmpty"].includes(condition.operator)&&String(condition.value??"")==="")return "Enter a condition value.";
  if(condition.onMissing==="default"&&!String(condition.defaultValue||""))return "Set a default value when this source is missing.";
  return "";
}
function wfNumericInterval(condition){
  if(!condition||!["greaterThan","greaterOrEqual","lessThan","lessOrEqual","equals"].includes(condition.operator))return null;
  const n=Number(condition.value);if(!Number.isFinite(n))return null;
  if(condition.operator==="equals")return {low:n,high:n,lowInc:true,highInc:true};
  if(condition.operator==="greaterThan"||condition.operator==="greaterOrEqual")return {low:n,high:Infinity,lowInc:condition.operator==="greaterOrEqual",highInc:false};
  return {low:-Infinity,high:n,lowInc:false,highInc:condition.operator==="lessOrEqual"};
}
function wfAlternativesCover(routes){
  if(routes.some(c=>c.isDefault))return true;
  const conditions=routes.map(c=>c.condition);
  if(conditions.some(c=>!c||!c.field||!wfFieldCatalog().find(f=>f.id===c.field)||!String(wfFieldCatalog().find(f=>f.id===c.field).type).toLowerCase().includes("number")))return false;
  if(conditions.some(c=>c.field!==conditions[0].field))return false;
  const intervals=conditions.map(wfNumericInterval);if(intervals.some(x=>!x))return false;
  intervals.sort((a,b)=>a.low-b.low);
  if(intervals[0].low!==-Infinity)return false;
  let high=intervals[0].high,inc=intervals[0].highInc;
  for(let i=1;i<intervals.length;i++){const next=intervals[i];if(next.low>high||next.low===high&&!inc&&!next.lowInc)return false;if(next.high>high){high=next.high;inc=next.highInc;}else if(next.high===high)inc=inc||next.highInc;}
  return high===Infinity;
}
function wfConditionsOverlap(a,b){
  if(!a||!b||a.field!==b.field)return false;
  const x=wfNumericInterval(a),y=wfNumericInterval(b);
  if(x&&y)return !(x.high<y.low||y.high<x.low||(x.high===y.low&&!(x.highInc&&y.lowInc))||(y.high===x.low&&!(y.highInc&&x.lowInc)));
  const av=String(a.value??"").toLowerCase(),bv=String(b.value??"").toLowerCase();
  if(a.operator==="equals"&&b.operator==="equals")return av===bv;
  if(a.operator==="equals"&&b.operator==="notEquals"||a.operator==="notEquals"&&b.operator==="equals")return av!==bv;
  if(a.operator==="contains"&&b.operator==="equals")return bv.includes(av);
  if(a.operator==="equals"&&b.operator==="contains")return av.includes(bv);
  return a.operator==="notEquals"&&b.operator==="notEquals"||a.operator==="contains"&&b.operator==="contains";
}
function wfValidate(){
  const wf=wfUi.workflow,errors=[],warnings=[];if(!wf)return {errors:["No workflow is open."],warnings:[]};
  if(!String(wf.name||"").trim())errors.push("Add a workflow name.");
  const nodes=wf.nodes,connectors=wf.connectors,starts=nodes.filter(n=>n.type==="start"),steps=nodes.filter(n=>n.type==="step"),ends=nodes.filter(n=>n.type==="end");
  if(starts.length!==1)errors.push("A workflow must have exactly one start node.");
  if(!steps.length)errors.push("Add at least one document step.");
  if(!ends.length)errors.push("Add at least one end condition.");
  if(wf.instanceLimit!==""&&wf.instanceLimit!=null&&(!Number.isInteger(Number(wf.instanceLimit))||Number(wf.instanceLimit)<1))errors.push("Maximum active instances must be a positive whole number.");
  const ids=nodes.map(n=>n.id);if(new Set(ids).size!==ids.length)errors.push("Workflow element IDs must be unique.");
  const allIds=[...ids,...connectors.map(c=>c.id)];nodes.forEach(n=>{(n.docs||[]).forEach(d=>allIds.push(d.id));(n.conditions||[]).forEach(g=>{allIds.push(g.id);(g.conditions||[]).forEach(c=>allIds.push(c.id));});});connectors.forEach(c=>{if(c.condition?.id)allIds.push(c.condition.id);});
  if(new Set(allIds).size!==allIds.length)errors.push("Workflow node, connector, document item, and condition IDs must be unique.");
  const checkGroups=(groups,label)=>{(groups||[]).forEach(g=>(g.conditions||[]).forEach(c=>{const issue=wfConditionInvalid(c);if(issue)errors.push(label+": "+issue);const field=wfFieldCatalog().find(f=>f.id===c.field);if(field&&!wfConditionOperatorOptions(field).includes(c.operator))errors.push(label+": operator is not valid for the selected field.");}));};
  starts.forEach(n=>checkGroups(n.conditions,"Start conditions"));
  ends.forEach(n=>{if(n.endCondition==="Custom condition")checkGroups(n.conditions,n.name+" end conditions");});
  nodes.forEach(n=>{if(n.type==="step"){
    checkGroups(n.conditions,n.name+" conditions");
    if(!n.docs||!n.docs.length)errors.push(n.name+": add at least one active, validated Document Item.");
    (n.docs||[]).forEach(d=>{
      if(!d.documentId){errors.push(n.name+": "+(d.documentName||d.document||"Document item")+" has no Document Core reference.");return;}
      const status=wfRefStatus(d);if(!status.startsWith("Pinned"))errors.push(n.name+": "+status+".");
      const minimum=Number(d.min),unlimited=d.max===null||d.max===""||d.max==="Unlimited",maximum=Number(d.max);
      if(!Number.isInteger(minimum)||minimum<(d.required?1:0)||(!unlimited&&(!Number.isInteger(maximum)||maximum<minimum)))errors.push(n.name+": document minimum and maximum are invalid.");
      const version=d.versionSnapshot||{};const approver=version.approvalFlow||version.approverFlow||d.approval||"No approval required";
      if((version.committeeSourceRequired||/committee/i.test(String(approver)))&&!d.committeeSource)errors.push(n.name+": choose a committee source for "+d.documentName+".");
      if((version.renewalRequired||version.expiryRequired)&&(!d.renewal||d.renewal==="None"))errors.push(n.name+": configure renewal or expiry handling for "+d.documentName+".");
    });
    if(n.instanceLimit!==""&&n.instanceLimit!=null&&(!Number.isInteger(Number(n.instanceLimit))||Number(n.instanceLimit)<1))errors.push(n.name+": maximum instances must be a positive whole number.");
  }});
  const seen=new Set(),out=new Map(),incoming=new Map();
  connectors.forEach(c=>{
    if(!ids.includes(c.from)||!ids.includes(c.to))errors.push("A connector points to a missing workflow element.");
    if(c.from===c.to)errors.push("A connector cannot point to itself.");
    if(nodes.find(n=>n.id===c.from)?.type==="end"||nodes.find(n=>n.id===c.to)?.type==="start")errors.push("Connectors cannot leave an end node or enter the start node.");
    const key=[c.from,c.to,c.type].join("|");if(seen.has(key))errors.push("Duplicate "+c.type.toLowerCase()+" connector between the same elements.");seen.add(key);
    if(!out.has(c.from))out.set(c.from,[]);out.get(c.from).push(c);if(!incoming.has(c.to))incoming.set(c.to,[]);incoming.get(c.to).push(c);
    if(c.type==="Alternative"){const issue=wfConditionInvalid(c.condition);if(issue&&!c.isDefault)errors.push((c.label||"Alternative route")+": "+issue);}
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
    if(defaults.length>1)errors.push(n.name+": only one default route is allowed.");
    for(let i=0;i<routes.length;i++)for(let j=i+1;j<routes.length;j++)if(!routes[i].isDefault&&!routes[j].isDefault&&wfConditionsOverlap(routes[i].condition,routes[j].condition))errors.push(n.name+": alternative conditions overlap.");
    if(routes.length&& !wfAlternativesCover(routes))errors.push(n.name+": add a default route or conditions that establish full route coverage.");
  });
  nodes.forEach(n=>{
    const joins=(incoming.get(n.id)||[]).filter(c=>c.type==="Parallel join");if(joins.length){
      const rule=String(joins[0].joinRule||"ALL").toUpperCase(),threshold=Number(joins[0].joinThreshold||1);
      if(joins.length<2)errors.push(n.name+": a parallel join needs at least two incoming branches.");
      if(rule==="THRESHOLD"&&(!Number.isInteger(threshold)||threshold<1||threshold>joins.length))errors.push(n.name+": join threshold must be within the incoming branch count.");
      if(joins.some(c=>String(c.joinRule||"ALL").toUpperCase()!==rule||Number(c.joinThreshold||1)!==threshold))errors.push(n.name+": all incoming parallel join connectors must use the same join rule and threshold.");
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
  const root=wfEvalGroups(start.conditions||[],context);if(!root.matched){wfUi.simulation={status:root.pending?"pending":"stopped",route:root.pending?"A start condition source is missing":"Start conditions did not match",path:[{name:start.name,detail:root.pending?"Pending · required condition source is missing":"Start conditions not met"}]};wfRender();return;}
  const outgoing=new Map(),incoming=new Map();wf.connectors.forEach(c=>{if(!outgoing.has(c.from))outgoing.set(c.from,[]);outgoing.get(c.from).push(c);if(!incoming.has(c.to))incoming.set(c.to,[]);incoming.get(c.to).push(c);});
  const queue=[{node:start,via:null}],arrivals=new Map(),processed=new Set(),path=[],reachedEnds=new Set(),pendingReasons=[];
  while(queue.length&&processed.size<wf.nodes.length*3){
    const item=queue.shift(),node=item.node;if(!node)continue;
    if(item.via){if(!arrivals.has(node.id))arrivals.set(node.id,new Set());arrivals.get(node.id).add(item.via.id);}
    const joins=(incoming.get(node.id)||[]).filter(c=>c.type==="Parallel join");
    if(joins.length){
      const rule=String(joins[0].joinRule||"ALL").toUpperCase(),count=(arrivals.get(node.id)||new Set()).size,needed=rule==="ANY"?1:rule==="THRESHOLD"?Number(joins[0].joinThreshold||1):joins.length;
      if(count<needed){const message=node.name+": waiting for "+needed+" of "+joins.length+" parallel branches.";if(!pendingReasons.includes(message))pendingReasons.push(message);continue;}
      for(let i=pendingReasons.length-1;i>=0;i--)if(pendingReasons[i].startsWith(node.name+": waiting for "))pendingReasons.splice(i,1);
    }
    if(processed.has(node.id))continue;processed.add(node.id);
    let state="Completed",detail=node.type==="step"?(node.docs||[]).map(d=>d.documentName+" v"+d.versionNumber+(d.required?"":" (optional"+(d.max===null?"; unlimited repeats":"")+ ")")).join(", ")||"No document item selected":node.type==="end"?"End condition reached":node.type==="start"?"Workflow started":wfNodeKind(node.type);
    if(node.type!=="start"&&node.conditions&&node.conditions.length){
      const result=wfEvalGroups(node.conditions,context);
      if(result.pending){state="Pending";detail="A condition source is missing.";pendingReasons.push(detail);path.push({name:node.name,detail:detail,status:state});continue;}
      if(!result.matched&&node.type==="step"&&node.skipWhen==="skip"){state="Skipped";detail="Step conditions did not match; configured skip applied.";}
      else if(!result.matched){state="Pending";detail=node.type==="end"?"Custom end conditions did not match.":"Step conditions did not match.";pendingReasons.push(detail);path.push({name:node.name,detail:detail,status:state});continue;}
    }
    path.push({name:node.name,detail:detail,status:state});if(node.type==="end"){reachedEnds.add(node.id);continue;}
    const routes=outgoing.get(node.id)||[];let selected=[];
    if(routes.some(c=>c.type==="Alternative")){
      const alternatives=routes.filter(c=>c.type==="Alternative"),evaluated=alternatives.filter(c=>!c.isDefault).map(c=>({connector:c,result:wfEvalGroups(c.condition?[{id:"route",join:"AND",conditions:[c.condition]}]:[],context)})),matches=evaluated.filter(x=>x.result.matched).map(x=>x.connector),routePending=evaluated.some(x=>x.result.pending);
      if(matches.length>1){pendingReasons.push(node.name+": multiple alternative routes matched.");continue;}
      if(routePending){pendingReasons.push(node.name+": an alternative route condition is waiting for a source value.");continue;}
      selected=matches.length?matches:alternatives.filter(c=>c.isDefault).slice(0,1);
      if(!selected.length&&routes.some(c=>c.type==="Alternative")){pendingReasons.push(node.name+": no alternative route matched and no default route is configured.");continue;}
    }else if(routes.some(c=>c.type==="Parallel split"))selected=routes.filter(c=>c.type==="Parallel split");
    else selected=routes.filter(c=>c.type==="Sequential").slice(0,1);
    if(!selected.length&&routes.length){selected=routes.slice(0,1);}
    selected.forEach(c=>{const target=wf.nodes.find(n=>n.id===c.to);if(target)queue.push({node:target,via:c});});
  }
  const completed=reachedEnds.size>0&&pendingReasons.length===0;
  wfUi.simulation={status:completed?"completed":reachedEnds.size?"pending":"pending",route:completed?"Configured routes resolved":pendingReasons[0]||"No end condition was reached",path:path};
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
  if(result)output='<div class="wf-sim-summary"><div><small>Matched workflow</small><strong>'+wfEscape(wf.name)+'</strong></div><div><small>Resolution</small><strong class="'+(result.status==="completed"?"wf-result-success":result.status==="stopped"?"wf-result-stopped":"wf-result-pending")+'">'+wfEscape(result.status==="completed"?"Completed":result.status==="stopped"?"Stopped · conditions did not match":"Pending resolution")+'</strong></div><div><small>Route result</small><strong>'+wfEscape(result.route)+'</strong></div></div><div class="wf-sim-path">'+result.path.map((step,i)=>'<div class="wf-sim-path-item"><span class="wf-sim-path-number">'+(i+1)+'</span><div><strong>'+wfEscape(step.name)+'</strong><small>'+wfEscape(step.detail)+'</small></div></div>').join("")+'</div>'+(result.status==="completed"?'<div class="wf-info-callout"><span>ⓘ</span><p>Preview only. No Document Instances or workflow records were created.</p></div>':result.status==="stopped"?'<div class="wf-sim-stopped">The start conditions did not match; no workflow path was started.</div>':'<div class="wf-sim-pending">Simulation is pending until all required conditions and parallel joins resolve.</div>');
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
    case "create":wfStart();return true;
    case "open":wfUi.openMenu=null;wfOpenItem(id);return true;
    case "copy":{const item=wfCatalog.find(x=>x.id===id);if(item)wfCopyWorkflow(item);return true;}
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
      const condition=type==="Alternative"?{id:wfId(),field:modal.querySelector("#wf-new-field").value,operator:modal.querySelector("#wf-new-operator").value,value:modal.querySelector("#wf-new-value").value,onMissing:modal.querySelector("#wf-new-missing").value}:null;
      const connector={id:wfId(),from:from,to:to,type:type,trigger:modal.querySelector("#wf-new-trigger").value,label:modal.querySelector("#wf-new-label").value.trim()||type,condition:condition,isDefault:modal.querySelector("#wf-new-default").checked,joinRule:modal.querySelector("#wf-new-join").value,joinThreshold:Number(modal.querySelector("#wf-new-threshold").value)||1};
      wfUi.workflow.connectors.push(connector);modal.innerHTML="";wfUi.selectedConnector=connector.id;wfUi.selectedNode=null;wfRender();return true;
    }
    case "add-doc":{
      const node=wfUi.workflow.nodes.find(n=>n.id===nodeId);if(!node)return true;
      const choices=wfAvailableDocuments();const modal=document.querySelector("#modal-root");
      modal.innerHTML='<div class="overlay"><div class="modal wf-modal" role="dialog" aria-modal="true" aria-labelledby="wf-add-document-title"><div class="modal-head"><div><h2 id="wf-add-document-title">Add document item</h2><p class="panel-sub">Select an active, validated version. The workflow pins this version.</p></div><button class="icon-button" data-wf-close aria-label="Close">×</button></div><div class="modal-body"><label class="wf-field"><span>Document version</span><select id="wf-add-document-select">'+wfDocumentOptions("")+'</select></label>'+(!choices.length?'<p class="wf-sim-pending">No active validated published documents are available.</p>':"")+'</div><div class="modal-actions"><button class="button" data-wf-close>Cancel</button><button class="button primary" data-wf-action="confirm-add-doc" data-node="'+nodeId+'" disabled>Add item</button></div></div></div>';return true;
    }
    case "confirm-add-doc":{
      const node=wfUi.workflow.nodes.find(n=>n.id===nodeId),docId=document.querySelector("#wf-add-document-select").value,entry=wfAvailableDocuments().find(x=>x.doc.id===docId);
      if(node&&entry){node.docs.push(wfPinnedDocument(entry.doc,entry.version));document.querySelector("#modal-root").innerHTML="";wfRender();}return true;
    }
    case "remove-doc":{const node=wfUi.workflow.nodes.find(n=>n.id===nodeId);if(node)node.docs.splice(Number(target.dataset.index),1);wfRender();return true;}
    case "delete-node":if(nodeId){wfUi.workflow.nodes=wfUi.workflow.nodes.filter(n=>n.id!==nodeId);wfUi.workflow.connectors=wfUi.workflow.connectors.filter(c=>c.from!==nodeId&&c.to!==nodeId);wfUi.selectedNode=null;wfRender();}return true;
    case "delete-connector":wfUi.workflow.connectors=wfUi.workflow.connectors.filter(c=>c.id!==connectorId);wfUi.selectedConnector=null;wfRender();return true;
    case "clear-selection":wfUi.selectedNode=null;wfUi.selectedConnector=null;wfRender();return true;
    case "zoom-in":wfUiExtras.zoom=Math.min(1.5,wfUiExtras.zoom+0.1);wfRender();return true;
    case "zoom-out":wfUiExtras.zoom=Math.max(.5,wfUiExtras.zoom-.1);wfRender();return true;
    case "fit":wfUiExtras.zoom=1;wfRender();document.querySelector(".wf-canvas-scroll")?.scrollTo({top:0,left:0,behavior:"smooth"});return true;
    case "node-up":case "node-down":{
      const index=wfUi.workflow.nodes.findIndex(n=>n.id===nodeId),next=index+(action==="node-up"?-1:1);
      if(index>=0&&next>=0&&next<wfUi.workflow.nodes.length){const list=wfUi.workflow.nodes;[list[index],list[next]]=[list[next],list[index]];list.forEach((n,i)=>n.y=Math.max(8,Math.min(90,10+i*15)));wfUi.selectedNode=nodeId;wfRender();}return true;
    }
    case "remove-condition":case "remove-group":{
      const owner=wfConditionOwner(target.dataset.owner,target.dataset.ownerId);if(owner){if(action==="remove-group")owner.conditions=(owner.conditions||[]).filter(g=>g.id!==target.dataset.group);else {const group=(owner.conditions||[]).find(g=>g.id===target.dataset.group);if(group){group.conditions=group.conditions.filter(c=>c.id!==target.dataset.condition);if(!group.conditions.length)owner.conditions=owner.conditions.filter(g=>g.id!==group.id);}}wfRender();}return true;
    }
    case "add-condition":{
      const owner=wfConditionOwner(target.dataset.owner,target.dataset.ownerId),group=owner&&(owner.conditions||[]).find(g=>g.id===target.dataset.group);if(group){group.conditions.push({id:wfId(),field:"",operator:"equals",value:"",onMissing:"pending"});wfRender();}return true;
    }
    case "add-group":wfAddConditionGroup(target.dataset.owner,target.dataset.ownerId);wfRender();return true;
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
    const prop=target.dataset.prop;if(["min","max","required"].includes(prop)){const doc=node.docs[Number(target.dataset.index)];if(doc){if(prop==="required"){doc.required=target.value==="true";if(doc.required&&doc.min<1)doc.min=1;if(!doc.required&&doc.min<0)doc.min=0;}else if(prop==="max")doc.max=target.value===""?null:Number(target.value);else doc.min=Number(target.value||0);}}
    else node[prop]=target.type==="number"&&target.value!==""?Number(target.value):target.value;
    if(prop==="name")document.querySelectorAll("[data-wf-node-select='"+node.id+"'] .wf-node-copy strong").forEach(e=>e.textContent=node.name);
    return true;
  }
  if(target.matches("[data-wf-connector-prop]")){
    const c=wfUi.workflow.connectors.find(x=>x.id===target.dataset.connector);if(!c)return true;
    const prop=target.dataset.wfConnectorProp;c[prop]=target.type==="checkbox"?target.checked:(target.type==="number"?Number(target.value):target.value);
    if(prop==="type"&&c.type!=="Alternative"){c.condition=null;c.legacyCondition="";}
    return true;
  }
  if(target.matches("[data-wf-cond-prop]")){
    const row=target.closest("[data-condition-id]"),group=row&&target.closest("[data-group]"),ownerEl=target.closest(".wf-condition-editor"),ownerType=ownerEl?.querySelector("[data-owner]")?.dataset.owner;
    const id=row?.dataset.conditionId;if(!id)return true;
    let condition=null;
    if(ownerType==="connector"){const c=wfUi.workflow.connectors.find(x=>x.id===ownerEl.querySelector("[data-owner-id]")?.dataset.ownerId);if(c){if(!c.condition)c.condition={id:wfId(),field:"",operator:"equals",value:"",onMissing:"pending"};condition=c.condition;}}
    else {const owner=wfUi.workflow.nodes.find(n=>n.id===ownerEl.querySelector("[data-owner-id]")?.dataset.ownerId);condition=owner?.conditions?.flatMap(g=>g.conditions||[]).find(c=>c.id===id);}
    if(condition){const prop=target.dataset.wfCondProp;condition[prop]=target.value;if(prop==="field"){const field=wfFieldCatalog().find(f=>f.id===target.value);condition.operator=wfConditionOperatorOptions(field)[0];condition.value="";}if(prop==="operator"&&["isEmpty","isNotEmpty"].includes(target.value))condition.value="";if(prop==="operator"&&!["isEmpty","isNotEmpty"].includes(target.value)&&!condition.value)condition.value="";}
    return true;
  }
  if(target.matches("[data-wf-group-prop]")){
    const owner=wfConditionOwner(target.dataset.owner,target.dataset.ownerId),group=owner?.conditions?.find(g=>g.id===target.dataset.group);if(group)group.join=target.value;return true;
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
  if(wfChangeControl(target)){event.stopImmediatePropagation();if(target.matches("[data-wf-connector-prop]")||target.matches("[data-wf-node][data-prop='endCondition']"))wfRender();}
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

const WF_CONDITION_EXAMPLE_SEED_KEY="edoc-workflow-prd-condition-examples-v2";
function wfBuildConditionExamples(){
  const available=wfAvailableDocuments();
  const tor=available.find(entry=>entry.doc.name==="Terms of Reference")||available[0];
  const po=available.find(entry=>entry.doc.name==="Purchase Order")||available.find(entry=>entry!==tor)||tor;
  const definitions=[
    {slug:"project-type",name:"Start · Project type is Capital project",description:"Start rule · project context",scope:"Project-based",owner:"start",field:"ctx:projectType",operator:"equals",value:"Capital project",onMissing:"default",defaultValue:"Capital project"},
    {slug:"budget",name:"Start · Budget is at least ฿100,000",description:"Start rule · project context",scope:"Project-based",owner:"start",field:"ctx:budgetAmount",operator:"greaterOrEqual",value:"100000",onMissing:"pending"},
    {slug:"department",name:"Start · Department is Finance",description:"Start rule · project context",scope:"Project-based",owner:"start",field:"ctx:department",operator:"equals",value:"Finance",onMissing:"pending"},
    {slug:"requester",name:"Start · Requester is provided",description:"Start rule · requester must not be empty",scope:"Project-based",owner:"start",field:"ctx:requester",operator:"isNotEmpty",value:"",onMissing:"pending"},
    {slug:"document-type",name:"Start · Document type is Purchase Request",description:"Start rule · standalone document context",scope:"Standalone",owner:"start",field:"ctx:documentType",operator:"equals",value:"Purchase Request",onMissing:"pending"},
    {slug:"request-amount",name:"Start · Request amount is below ฿250,000",description:"Start rule · standalone document context",scope:"Standalone",owner:"start",field:"ctx:requestAmount",operator:"lessThan",value:"250000",onMissing:"noMatch"},
    {slug:"current-date",name:"Start · Current date is after 1 Jan 2026",description:"Start rule · current date",scope:"Project-based",owner:"start",field:"ctx:currentDate",operator:"after",value:"2026-01-01",onMissing:"pending"},
    {slug:"current-date-time",name:"Start · Current date and time is after 1 Jan 2026",description:"Start rule · current date and time",scope:"Project-based",owner:"start",field:"ctx:currentDateTime",operator:"after",value:"2026-01-01T00:00",onMissing:"pending"},
    {slug:"document-start-date",name:"Start · Document start date is reached",description:"Start rule · document start date",scope:"Project-based",owner:"start",field:"ctx:documentStartDate",operator:"onOrBefore",value:"2026-12-03",onMissing:"pending"},
    {slug:"document-end-date",name:"Start · Document end date is after 3 Dec 2026",description:"Start rule · document end date",scope:"Project-based",owner:"start",field:"ctx:documentEndDate",operator:"after",value:"2026-12-03",onMissing:"pending"},
    {slug:"effectivity",name:"End · Document effectivity is Effective",description:"Custom end rule · document lifecycle",scope:"Project-based",owner:"end",field:"ctx:effectivityStatus",operator:"equals",value:"Effective",onMissing:"pending"},
    {slug:"document-field",name:"Step · TOR project type is Capital project",description:"Step rule · pinned Document Core field",scope:"Project-based",owner:"step",document:tor,documentField:"Project type",operator:"equals",value:"Capital project",onMissing:"pending"},
    {slug:"alternative-route",name:"Route · Budget is below ฿250,000",description:"Alternative route rule · default route handles other values",scope:"Project-based",owner:"route",field:"ctx:budgetAmount",operator:"lessThan",value:"250000",onMissing:"noMatch"},
    {slug:"step-status",name:"End · Review step is Completed",description:"Custom end rule · workflow step status",scope:"Project-based",owner:"endStep",fieldSource:"stepStatus",operator:"equals",value:"Completed",onMissing:"pending"},
    {slug:"document-status",name:"End · TOR item is Completed",description:"Custom end rule · pinned document item status",scope:"Project-based",owner:"endDocument",document:tor,operator:"equals",value:"Completed",onMissing:"pending"}
  ];
  const makeCondition=(definition,field)=>({id:wfId(),field:field,operator:definition.operator,value:definition.value,onMissing:definition.onMissing,defaultValue:definition.defaultValue||""});
  const makeGroup=condition=>[{id:wfId(),join:"AND",conditions:[condition]}];
  const pin=(entry)=>entry?wfPinnedDocument(entry.doc,entry.version):null;
  return definitions.map(definition=>{
    const id="wf-prd-condition-"+definition.slug,startId=wfId(),stepId=wfId(),endId=wfId();
    const selectedDocument=definition.document||((definition.scope==="Standalone"?po:tor)||available[0]);
    const documentItem=pin(selectedDocument),documentId=documentItem?.id||"";
    const documentFields=documentItem?.versionSnapshot?.fields||[];
    let field=definition.field||"",conditionValue=definition.value,conditionOperator=definition.operator,exampleName=definition.name;
    if(definition.documentField){
      const source=documentFields.find(item=>item.name===definition.documentField)||documentFields.find(item=>String(item.type||"").toLowerCase().includes("number"))||documentFields.find(item=>item.options?.length)||documentFields[0];
      if(source){
        field="doc:"+documentId+":"+String(source.id||source.fieldCode||source.name);
        if(String(source.type||"").toLowerCase().includes("number")){conditionOperator="greaterOrEqual";conditionValue="100000";exampleName="Step · "+(selectedDocument.doc.short||selectedDocument.doc.name)+" "+source.name+" is at least 100,000";}
        else if(source.options?.length){conditionOperator="equals";conditionValue=source.options[0];exampleName="Step · "+(selectedDocument.doc.short||selectedDocument.doc.name)+" "+source.name+" is "+conditionValue;}
        else {conditionOperator="isNotEmpty";conditionValue="";exampleName="Step · "+(selectedDocument.doc.short||selectedDocument.doc.name)+" "+source.name+" is provided";}
      }
    }else if(definition.fieldSource==="stepStatus")field="status:step:"+stepId;
    else if(definition.slug==="document-status"){field="status:document:"+documentId;exampleName="End · "+(selectedDocument?.doc.short||selectedDocument?.doc.name||"Document")+" item is Completed";}
    const condition=makeCondition({...definition,operator:conditionOperator,value:conditionValue},field);
    const conditionGroups=makeGroup(condition);
    const start={id:startId,type:"start",name:definition.scope==="Standalone"?"Document received":"Project submitted",scope:definition.scope,conditions:definition.owner==="start"?conditionGroups:[],x:50,y:10};
    const step={id:stepId,type:"step",name:definition.owner==="step"?"Review request":"Process request",docs:documentItem?[documentItem]:[],executionScope:"Project members",departmentSource:definition.scope==="Standalone"?"Document department":"Project department",due:"5 business days",conditions:definition.owner==="step"?conditionGroups:[],skipWhen:"continue",instanceLimit:"",x:50,y:42};
    if(definition.owner==="endStep"||definition.owner==="endDocument")step.name="Review request";
    const end={id:endId,type:"end",name:"Condition satisfied",endCondition:definition.owner.startsWith("end")?"Custom condition":"All required documents completed",conditions:definition.owner.startsWith("end")?conditionGroups:[],x:50,y:82};
    let nodes=[start,step,end],connectors=[
      {id:wfId(),from:startId,to:stepId,type:"Sequential",trigger:"When workflow starts",label:"Start"},
      {id:wfId(),from:stepId,to:endId,type:"Sequential",trigger:"When source completes",label:"Complete"}
    ];
    if(definition.owner==="route"){
      const routeId=wfId(),matchedStepId=wfId(),fallbackStepId=wfId(),matchedEndId=wfId(),fallbackEndId=wfId();
      const matchedDoc=pin(selectedDocument),fallbackDoc=pin(selectedDocument);
      nodes=[start,step,{id:routeId,type:"branch",name:"Budget threshold",x:50,y:58},
        {id:matchedStepId,type:"step",name:"Under threshold",docs:matchedDoc?[matchedDoc]:[],executionScope:"Project members",departmentSource:"Project department",due:"2 business days",conditions:[],skipWhen:"continue",instanceLimit:"",x:28,y:72},
        {id:fallbackStepId,type:"step",name:"Default review",docs:fallbackDoc?[fallbackDoc]:[],executionScope:"Project members",departmentSource:"Project department",due:"2 business days",conditions:[],skipWhen:"continue",instanceLimit:"",x:72,y:72},
        {id:matchedEndId,type:"end",name:"Under-threshold path complete",endCondition:"All required documents completed",conditions:[],x:28,y:88},
        {id:fallbackEndId,type:"end",name:"Default path complete",endCondition:"All required documents completed",conditions:[],x:72,y:88}];
      connectors=[
        {id:wfId(),from:startId,to:stepId,type:"Sequential",trigger:"When workflow starts",label:"Start"},
        {id:wfId(),from:stepId,to:routeId,type:"Sequential",trigger:"When source completes",label:"Check budget"},
        {id:wfId(),from:routeId,to:matchedStepId,type:"Alternative",trigger:"When condition matches",condition:condition,label:"Under ฿250,000"},
        {id:wfId(),from:routeId,to:fallbackStepId,type:"Alternative",trigger:"When condition matches",condition:null,isDefault:true,label:"Default route"},
        {id:wfId(),from:matchedStepId,to:matchedEndId,type:"Sequential",trigger:"When source completes",label:"Complete"},
        {id:wfId(),from:fallbackStepId,to:fallbackEndId,type:"Sequential",trigger:"When source completes",label:"Complete"}
      ];
    }
    if(definition.owner==="endStep"||definition.owner==="endDocument")step.conditions=[];
    if(definition.owner==="endStep"||definition.owner==="endDocument")end.conditions=conditionGroups;
    const documentCount=nodes.filter(node=>node.type==="step").reduce((sum,node)=>sum+(node.docs||[]).length,0);
    return {id:id,name:exampleName,description:definition.description,scope:definition.scope,status:"Draft",version:"Draft",documents:documentCount,updated:"Not saved yet",by:"Admin User",instances:0,published:false,nodes:nodes,connectors:connectors};
  });
}
function wfSeedConditionExample(){
  try{
    if(localStorage.getItem(WF_CONDITION_EXAMPLE_SEED_KEY)==="done")return;
    wfCatalog=wfBuildConditionExamples();wfPersist();localStorage.setItem(WF_CONDITION_EXAMPLE_SEED_KEY,"done");
  }catch(error){console.warn("Could not seed the PRD workflow condition examples.",error);}
}
wfSeedConditionExample();

const WF_PATTERN_SEED_KEY="edoc-workflow-pattern-examples-v3";
function wfPatternPin(documentId,options={}){
  const doc=wfReadDocuments().find(item=>item.id===documentId),version=doc&&wfLatestPublished(doc);
  const item=doc&&version?wfPinnedDocument(doc,version):{id:wfId(),documentId:documentId,documentName:documentId,shortName:"",versionNumber:"Missing",document:documentId,required:true,min:1,max:1,approval:"Missing reference",versionSnapshot:null};
  return Object.assign(item,options);
}
function wfPatternStep(name,documentIds,x,y,executionScope,options={}){
  return Object.assign({id:wfId(),type:"step",name:name,docs:documentIds.map(id=>typeof id==="string"?wfPatternPin(id):wfPatternPin(id.documentId,id)),executionScope:executionScope||"Project members",departmentSource:"Project department",due:"5 business days",conditions:[],skipWhen:"continue",instanceLimit:"",x:x,y:y},options);
}
function wfPatternNode(type,name,x,y,options={}){
  return Object.assign({id:wfId(),type:type,name:name,conditions:[],x:x,y:y},options);
}
function wfPatternLink(from,to,type,label,options={}){
  return Object.assign({id:wfId(),from:from,to:to,type:type,trigger:type==="Alternative"?"When condition matches":"When source completes",label:label},type==="Parallel join"?{joinRule:"ALL",joinThreshold:1}:{},options);
}
function wfPatternCondition(field,operator,value,onMissing="pending"){
  return {id:wfId(),field:field,operator:operator,value:value,onMissing:onMissing,defaultValue:""};
}
function wfPatternWorkflow(name,description,scope,nodes,connectors){
  return {id:wfId(),name:name,description:description,scope:scope,status:"Draft",version:"Draft",documents:nodes.filter(node=>node.type==="step").reduce((count,node)=>count+(node.docs||[]).length,0),updated:"Not saved yet",by:"Admin User",instances:0,published:false,isDefault:false,nodes:nodes,connectors:connectors};
}
function wfBuildPatternExamples(){
  const examples=[];
  {
    const start=wfPatternNode("start","Student work submitted",50,7,{scope:"Standalone"});
    const exercise=wfPatternStep("Student completes exercise",["DOC-WF-EXERCISE"],50,28,"Student");
    const homework=wfPatternStep("Student submits homework",["DOC-WF-HOMEWORK"],50,52,"Student");
    const review=wfPatternStep("Teacher reviews work",["DOC-WF-TEACHER-REVIEW"],50,76,"Teacher");
    const end=wfPatternNode("end","Student workflow complete",50,94,{endCondition:"All required documents completed"});
    examples.push(wfPatternWorkflow("Sequential · Student","Exercise → Homework → Teacher review","Standalone",[start,exercise,homework,review,end],[
      wfPatternLink(start.id,exercise.id,"Sequential","Start"),wfPatternLink(exercise.id,homework.id,"Sequential","Exercise complete"),wfPatternLink(homework.id,review.id,"Sequential","Homework submitted"),wfPatternLink(review.id,end.id,"Sequential","Review complete")
    ]));
  }
  {
    const start=wfPatternNode("start","Accounting request received",50,6,{scope:"Standalone"});
    const quotation=wfPatternStep("Prepare quotation",["DOC-WF-QUOTATION"],50,23,"Requester");
    const contract=wfPatternStep("Sign procurement contract",["DOC-WF-CONTRACT"],50,41,"Contract owner");
    const invoice=wfPatternStep("Submit supplier invoice",["DOC-WF-INVOICE"],50,59,"Accounts payable");
    const receipt=wfPatternStep("Record payment receipt",["DOC-WF-RECEIPT"],50,77,"Accounts payable");
    const end=wfPatternNode("end","Accounting workflow complete",50,94,{endCondition:"All required documents completed"});
    examples.push(wfPatternWorkflow("Sequential · Accounting","Quotation → Contract → Invoice → Receipt","Standalone",[start,quotation,contract,invoice,receipt,end],[
      wfPatternLink(start.id,quotation.id,"Sequential","Start"),wfPatternLink(quotation.id,contract.id,"Sequential","Quotation approved"),wfPatternLink(contract.id,invoice.id,"Sequential","Contract signed"),wfPatternLink(invoice.id,receipt.id,"Sequential","Invoice paid"),wfPatternLink(receipt.id,end.id,"Sequential","Receipt recorded")
    ]));
  }
  {
    const start=wfPatternNode("start","Procurement project submitted",50,5,{scope:"Project-based"});
    const budget=wfPatternStep("Capture project budget and type",["DOC-WF-BUDGET"],50,20,"Project requester");
    const budgetDecision=wfPatternNode("branch","Budget threshold · sample ฿100,000",50,36);
    const low=wfPatternStep("Route A · lower budget PR",["DOC-WF-PR"],24,54,"Procurement");
    const high=wfPatternStep("Route B · higher budget PR",["DOC-WF-PR"],76,54,"Procurement");
    const typeDecision=wfPatternNode("branch","Purchase characteristic?",76,69);
    const capital=wfPatternStep("Capital purchase follow-up",["DOC-WF-QUOTATION"],59,84,"Procurement");
    const standard=wfPatternStep("Other purchase follow-up",["DOC-WF-CONTRACT"],91,84,"Procurement");
    const endLow=wfPatternNode("end","Lower-budget route complete",24,96,{endCondition:"All required documents completed"});
    const endCapital=wfPatternNode("end","Capital purchase route complete",59,98,{endCondition:"All required documents completed"});
    const endStandard=wfPatternNode("end","Other purchase route complete",91,98,{endCondition:"All required documents completed"});
    const under=wfPatternCondition("ctx:budgetAmount","lessThan","100000","pending");
    const isCapital=wfPatternCondition("ctx:projectType","equals","Capital project","pending");
    examples.push(wfPatternWorkflow("Alternative · Procurement budget","Sample rules: below ฿100,000 follows Route A; the default route follows Route B. Route B checks purchase characteristic.","Project-based",[start,budget,budgetDecision,low,high,typeDecision,capital,standard,endLow,endCapital,endStandard],[
      wfPatternLink(start.id,budget.id,"Sequential","Start"),wfPatternLink(budget.id,budgetDecision.id,"Sequential","Check budget"),
      wfPatternLink(budgetDecision.id,low.id,"Alternative","Below ฿100,000",{condition:under}),wfPatternLink(budgetDecision.id,high.id,"Alternative","Default · ฿100,000 or more",{condition:null,isDefault:true}),
      wfPatternLink(low.id,endLow.id,"Sequential","Complete"),wfPatternLink(high.id,typeDecision.id,"Sequential","Check purchase characteristic"),
      wfPatternLink(typeDecision.id,capital.id,"Alternative","Capital project",{condition:isCapital}),wfPatternLink(typeDecision.id,standard.id,"Alternative","Default route",{condition:null,isDefault:true}),
      wfPatternLink(capital.id,endCapital.id,"Sequential","Complete"),wfPatternLink(standard.id,endStandard.id,"Sequential","Complete")
    ]));
  }
  {
    const start=wfPatternNode("start","Procurement project submitted",50,5,{scope:"Project-based"});
    const appointment=wfPatternStep("Appoint procurement committee",["DOC-WF-COMMITTEE"],50,20,"Project committee");
    const split=wfPatternNode("branch","Parallel split · procurement work",50,38);
    const tor=wfPatternStep("Prepare TOR and collect prices",["DOC-WF-TOR",{documentId:"DOC-WF-PRICE",required:false,min:0,max:null}],28,57,"Procurement committee");
    const coi=wfPatternStep("Submit conflict declaration",["DOC-WF-COI"],72,57,"Committee members");
    const join=wfPatternNode("branch","Join · ALL required paths (sample)",50,75);
    const pr=wfPatternStep("Prepare purchase requisition",["DOC-WF-PR"],50,88,"Procurement");
    const end=wfPatternNode("end","Procurement workflow complete",50,98,{endCondition:"All required documents completed"});
    examples.push(wfPatternWorkflow("Parallel join · Procurement","Sample join rule: ALL required paths. Price records are optional and may repeat without a maximum.","Project-based",[start,appointment,split,tor,coi,join,pr,end],[
      wfPatternLink(start.id,appointment.id,"Sequential","Start"),wfPatternLink(appointment.id,split.id,"Sequential","Committee appointed"),
      wfPatternLink(split.id,tor.id,"Parallel split","TOR + optional price records"),wfPatternLink(split.id,coi.id,"Parallel split","Conflict declaration"),
      wfPatternLink(tor.id,join.id,"Parallel join","ALL required paths · sample"),wfPatternLink(coi.id,join.id,"Parallel join","ALL required paths · sample"),
      wfPatternLink(join.id,pr.id,"Sequential","Required paths complete"),wfPatternLink(pr.id,end.id,"Sequential","PR submitted")
    ]));
  }
  {
    const start=wfPatternNode("start","Procurement project submitted",50,4,{scope:"Project-based"});
    const appointment=wfPatternStep("Check committee appointment",["DOC-WF-COMMITTEE"],50,18,"Project committee");
    const expiry=wfPatternNode("branch","Has the appointment expired?",50,33);
    const renewal=wfPatternStep("Renew committee appointment",["DOC-WF-RENEWAL"],24,50,"Project owner",{conditions:[{id:wfId(),join:"AND",conditions:[wfPatternCondition("ctx:renewalInfo","equals","Approved","pending")]}],skipWhen:"continue"});
    const split=wfPatternNode("branch","Parallel procurement work",73,50);
    const tor=wfPatternStep("Prepare TOR and price records",["DOC-WF-TOR",{documentId:"DOC-WF-PRICE",required:false,min:0,max:null}],57,68,"Procurement committee");
    const coi=wfPatternStep("Submit conflict declaration",["DOC-WF-COI"],89,68,"Committee members");
    const join=wfPatternNode("branch","Join · ALL required paths (sample)",73,82);
    const pr=wfPatternStep("Prepare purchase requisition",["DOC-WF-PR"],73,93,"Procurement");
    const end=wfPatternNode("end","Renewed procurement workflow complete",73,101,{endCondition:"All required documents completed"});
    const expired=wfPatternCondition("ctx:effectivityStatus","equals","Expired","pending");
    examples.push(wfPatternWorkflow("Exception · Expiring appointment","An expired appointment goes to renewal first. Missing renewal information leaves the simulation pending; otherwise procurement work runs in parallel.","Project-based",[start,appointment,expiry,renewal,split,tor,coi,join,pr,end],[
      wfPatternLink(start.id,appointment.id,"Sequential","Start"),wfPatternLink(appointment.id,expiry.id,"Sequential","Check appointment"),
      wfPatternLink(expiry.id,renewal.id,"Alternative","Expired",{condition:expired}),wfPatternLink(expiry.id,split.id,"Alternative","Default · appointment current",{condition:null,isDefault:true}),
      wfPatternLink(renewal.id,split.id,"Sequential","Renewal information approved"),
      wfPatternLink(split.id,tor.id,"Parallel split","TOR + optional price records"),wfPatternLink(split.id,coi.id,"Parallel split","Conflict declaration"),
      wfPatternLink(tor.id,join.id,"Parallel join","ALL required paths · sample"),wfPatternLink(coi.id,join.id,"Parallel join","ALL required paths · sample"),
      wfPatternLink(join.id,pr.id,"Sequential","Required paths complete"),wfPatternLink(pr.id,end.id,"Sequential","PR submitted")
    ]));
  }
  return examples;
}
function wfSeedPatternExamples(){
  try{
    if(localStorage.getItem(WF_PATTERN_SEED_KEY)==="done")return;
    wfCatalog=wfBuildPatternExamples();wfPersist();localStorage.setItem(WF_PATTERN_SEED_KEY,"done");
  }catch(error){console.warn("Could not seed the workflow pattern examples.",error);}
}
wfSeedPatternExamples();
