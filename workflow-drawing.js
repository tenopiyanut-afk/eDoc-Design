/* Board placement and connector drawing for the Workflow Builder. */
const wfDrawingBaseEnhance = wfEnhanceBuilderDOM;
const wfDrawingBaseAction = wfHandleEnhancedAction;
const wfDrawingBaseConnectorMarkup = wfConnectorMarkup;
const wfDrawingBaseValidate = wfValidate;
wfUiExtras.drawing = {tool:null,connection:null,nodeMove:null,keyboardFrom:null,keyboardDraw:null,paletteSearch:"",deleteUndo:[]};

const wfJunctionTypes = ["Sequential","Alternative","Parallel split","Parallel join"];
const wfJunctionInspectorTypes = ["Sequential","Parallel split","Parallel join"];
const wfDocumentIconMarkup = '<svg viewBox="0 0 24 24" aria-hidden="true" focusable="false"><path d="M6 3.5h8l4 4V20H6z"></path><path d="M14 3.5V8h4M9 12h6M9 15h6"></path></svg>';

wfNodeIcon = function(type){
  if(type==="junction") return "◇";
  if(type==="step") return wfDocumentIconMarkup;
  return type==="start"?"▶":type==="branch"?"◇":type==="end"?"■":"▤";
};
wfNodeKind = function(type){
  if(type==="junction") return "JUNCTION";
  return ({start:"START",step:"DOCUMENT STEP",branch:"CONDITION",end:"END CONDITION"})[type]||String(type||"WORKFLOW ITEM").toUpperCase();
};

function wfDrawingDocumentItemsMarkup(searchTerm){
  const query=String(searchTerm||"").trim().toLocaleLowerCase();
  if(!query)return '<p class="wf-palette-empty">Search for a document to add it to the board.</p>';
  const matches=wfAvailableDocuments().filter(({doc,version})=>{
    const name=doc.name||String(doc.id),label=wfDocLabel(doc,version);
    return (name+" "+label).toLocaleLowerCase().includes(query);
  });
  if(!matches.length)return '<p class="wf-palette-empty">No documents match this search.</p>';
  return matches.map(({doc,version})=>{
    const id=String(doc.id),name=doc.name||id,label=wfDocLabel(doc,version);
    return '<article class="wf-palette-document" draggable="true" data-wf-palette-doc="'+wfEscape(id)+'" data-doc-text="'+wfEscape((name+" "+label).toLocaleLowerCase())+'"><div class="wf-palette-doc-icon">'+wfNodeIcon("step")+'</div><div class="wf-palette-doc-copy"><strong>'+wfEscape(name)+'</strong><small>Published · v'+wfEscape(version.number)+'</small></div><button type="button" class="wf-palette-place" data-wf-action="arm-doc" data-document="'+wfEscape(id)+'" aria-label="Place '+wfEscape(name)+' on board">＋</button></article>';
  }).join("");
}

function wfDrawingPaletteMarkup(){
  const query=wfUiExtras.drawing.paletteSearch||"";
  const documents=wfDrawingDocumentItemsMarkup(query);
  const junctions='<div class="wf-palette-tools"><button type="button" class="wf-palette-icon" draggable="true" data-wf-palette-kind="junction" data-wf-action="arm-junction" data-junction-type="Sequential" aria-label="Add junction" title="Junction"><span aria-hidden="true">◇</span></button><button type="button" class="wf-palette-icon wf-branch-icon" draggable="true" data-wf-palette-kind="branch" data-wf-action="arm-branch" aria-label="Add condition branch" title="Condition branch"><svg viewBox="0 0 24 24" aria-hidden="true"><path d="M6 4v5a4 4 0 0 0 4 4h4a4 4 0 0 1 4 4v3M6 9a4 4 0 0 0 4 4m8 0v7M6 9a4 4 0 0 1 4-4h2"/></svg></button><button type="button" class="wf-palette-icon wf-end-icon" draggable="true" data-wf-palette-kind="end" data-wf-action="arm-end" aria-label="Add end condition" title="End condition"><svg viewBox="0 0 24 24" aria-hidden="true"><path d="M6 4h12l3 3v10l-3 3H6l-3-3V7z"/><path d="M8 12h8"/></svg></button></div>';
  const keyboardDraw=wfUiExtras.drawing.keyboardDraw;
  const prompt=wfUiExtras.drawing.tool?'<div class="wf-board-prompt" role="status" aria-live="polite">'+(wfUiExtras.drawing.tool.kind==="document"?"Click the board to place the document.":wfUiExtras.drawing.tool.kind==="end"?"Click the board to place the end condition.":wfUiExtras.drawing.tool.kind==="branch"?"Click the board to place the condition branch.":"Click the board to place the "+wfEscape(wfUiExtras.drawing.tool.type)+" junction.")+' <button type="button" data-wf-action="cancel-board-tool">Cancel</button></div>':wfUiExtras.drawing.keyboardFrom?'<div class="wf-board-prompt" role="status" aria-live="polite">Choose a destination node on the board. <button type="button" data-wf-action="cancel-board-tool">Cancel</button></div>':keyboardDraw?'<div class="wf-board-prompt wf-keyboard-draw-prompt" role="status" aria-live="polite">'+wfEscape(keyboardDraw.message)+' <button type="button" data-wf-action="cancel-board-tool">Cancel</button></div>':'';
  return '<aside class="wf-board-palette" aria-label="Board elements"><div class="wf-palette-section"><h3>Document Core</h3><label class="wf-palette-search"><span aria-hidden="true">⌕</span><input id="wf-document-palette-search" type="search" value="'+wfEscape(query)+'" placeholder="Search documents" aria-label="Search Document Core documents"></label><div class="wf-palette-documents">'+documents+'</div></div><div class="wf-palette-section wf-junction-section"><h3>Flow elements</h3>'+junctions+'</div>'+prompt+'</aside>';
}

function wfDrawingAddPalette(){
  const grid=document.querySelector(".wf-builder-grid:not(.table-mode)"),panel=grid?.querySelector(".wf-canvas-panel");
  if(!grid||!panel)return;
  let layout=grid.querySelector(".wf-board-layout");
  if(!layout){
    layout=document.createElement("div");layout.className="wf-board-layout";
    grid.insertBefore(layout,panel);layout.append(panel);
  }
  const prior=layout.querySelector(".wf-board-palette");if(prior)prior.remove();
  layout.insertAdjacentHTML("afterbegin",wfDrawingPaletteMarkup());
  const canvas=layout.querySelector(".wf-canvas");if(canvas){canvas.tabIndex=0;canvas.setAttribute("role","application");canvas.setAttribute("aria-label","Workflow board. Press Enter to place the selected item.");canvas.setAttribute("aria-keyshortcuts","X L Shift+L Escape V Delete Backspace Control+Z");}
  const addJunction=document.querySelector(".wf-builder-tools [data-wf-action='add-junction']");
  if(addJunction){addJunction.setAttribute("aria-label","Add junction");addJunction.title="Add junction";}
  const legend=document.querySelector(".wf-canvas-legend");
  if(legend&&!legend.querySelector(".wf-legend-junction"))legend.insertAdjacentHTML("beforeend",'<span class="wf-legend-junction"><i></i>Junction</span>');
}

function wfDrawingAddPorts(){
  const canvas=document.querySelector(".wf-canvas");
  canvas?.querySelectorAll(".wf-reconnect-handle").forEach(handle=>handle.remove());
  document.querySelectorAll(".wf-canvas .wf-node").forEach(node=>{
    node.draggable=false;
    const id=node.dataset.wfNodeSelect;
    const model=wfUi.workflow.nodes.find(item=>item.id===id),small=node.querySelector(".wf-node-copy small");
    if(small&&model?.type==="step"&&model.docs?.length===1)small.textContent="Published · v"+(model.docs[0].versionNumber||"?");
    if(small&&model?.type==="junction")small.textContent=model.junctionType||"Sequential";
    if(node.querySelector(".wf-port"))return;
    node.insertAdjacentHTML("beforeend",'<span class="wf-port wf-port-left" data-wf-port="'+wfEscape(id)+'" aria-hidden="true"></span><span class="wf-port wf-port-right" data-wf-port="'+wfEscape(id)+'" aria-hidden="true"></span>');
  });
  const selected=wfUi.workflow.connectors.find(connector=>connector.id===wfUi.selectedConnector),from=selected&&wfUi.workflow.nodes.find(node=>node.id===selected.from),to=selected&&wfUi.workflow.nodes.find(node=>node.id===selected.to);
  if(canvas&&from&&to){
    [["from",from,to,"Reconnect source endpoint"],["to",to,from,"Reconnect destination endpoint"]].forEach(([endpoint,node,other,label])=>{
      const point=wfDrawingAnchor(node,other),handle=document.createElement("button");handle.type="button";handle.className="wf-reconnect-handle";handle.dataset.wfConnector=selected.id;handle.dataset.wfReconnectEndpoint=endpoint;handle.style.left=point.x/10+"%";handle.style.top=point.y/9+"%";handle.setAttribute("aria-label",label);handle.title=label;canvas.append(handle);
    });
  }
  const keyboardDraw=wfUiExtras.drawing.keyboardDraw;
  canvas?.querySelectorAll(".wf-node").forEach(node=>{
    node.classList.toggle("wf-keyboard-focus",!!keyboardDraw&&node.dataset.wfNodeSelect===keyboardDraw.focusId);
    node.classList.toggle("wf-keyboard-source",!!keyboardDraw&&node.dataset.wfNodeSelect===keyboardDraw.fromId);
  });
  const preview=canvas?.querySelector(".wf-connector-layer"),fromNode=keyboardDraw?.fromId&&wfUi.workflow.nodes.find(node=>node.id===keyboardDraw.fromId),toNode=keyboardDraw?.focusId&&wfUi.workflow.nodes.find(node=>node.id===keyboardDraw.focusId);
  if(preview&&fromNode&&toNode&&fromNode.id!==toNode.id){
    const start=wfDrawingAnchor(fromNode,toNode),finish=wfDrawingAnchor(toNode,fromNode),path=document.createElementNS("http://www.w3.org/2000/svg","path");
    path.classList.add("wf-connection-preview","wf-keyboard-connection-preview");path.setAttribute("d",wfDrawingPathD(start,finish,keyboardDraw.pathStyle));path.setAttribute("marker-end","url(#wf-arrow)");preview.append(path);
  }
}

wfEnhanceBuilderDOM = function(){
  wfDrawingBaseEnhance();
  wfDrawingAddPalette();
  wfDrawingAddPorts();
  const wf=wfUi.workflow,inspector=document.querySelector(".wf-inspector-scroll"),node=wf?.nodes.find(item=>item.id===wfUi.selectedNode);
  const deleteNodeButton=document.querySelector(".wf-inspector-footer [data-wf-action='delete-node']");
  if(deleteNodeButton){deleteNodeButton.textContent="Delete";deleteNodeButton.disabled=!node||node.type==="start";deleteNodeButton.setAttribute("aria-label","Delete selected workflow item");deleteNodeButton.setAttribute("aria-keyshortcuts","Delete Backspace");deleteNodeButton.title="Delete or Backspace";}
  const deleteConnectorButton=document.querySelector(".wf-inspector-scroll [data-wf-action='delete-connector']");
  if(deleteConnectorButton){deleteConnectorButton.textContent="Delete connector";deleteConnectorButton.setAttribute("aria-keyshortcuts","Delete Backspace");deleteConnectorButton.title="Delete or Backspace";}
  const deleteToolbarButton=document.querySelector(".wf-builder-tools [data-wf-action='delete-selection']"),connector=wf?.connectors.find(item=>item.id===wfUi.selectedConnector);
  if(deleteToolbarButton){deleteToolbarButton.disabled=(!node&&!connector)||node?.type==="start";deleteToolbarButton.title=node?.type==="start"?"Start cannot be deleted":(!node&&!connector?"Select an item to delete":"Delete selected workflow item");}
  if(inspector&&connector){
    const typeSelect=inspector.querySelector('[data-wf-connector-prop="type"]'),conditional=typeSelect&&[...typeSelect.options].find(option=>option.value==="Alternative");
    if(conditional){conditional.value="Alternative";conditional.textContent="Conditional";}
    const title=document.querySelector(".wf-inspector-head h2");if(title)title.textContent=(connector.type==="Alternative"?"Conditional":connector.type)+" transition";
  }
  if(!inspector||!node)return;
  if(node.type==="junction"){
    const type=node.junctionType||"Sequential";
    const title=document.querySelector(".wf-inspector-head h2");if(title)title.textContent="Junction";
    const legacyAlternative=type==="Alternative"?'<option value="Alternative" selected disabled>Conditional (existing junction)</option>':'';
    let controls='<label class="wf-side-field">Junction type<select data-wf-junction-prop="junctionType" data-node="'+node.id+'">'+legacyAlternative+wfJunctionInspectorTypes.map(option=>'<option value="'+option+'" '+(option===type?'selected':'')+'>'+wfEscape(option)+'</option>').join('')+'</select></label><p class="wf-small-copy">Draw arrows into and out of this junction. The selected type controls its routes.</p>';
    if(type==="Alternative")controls+='<p class="wf-small-copy">Select each outgoing arrow to define its condition and default behavior.</p>';
    if(type==="Parallel join"){const rule=wfJoinMode(node.joinRule),legacy=rule!=="ALL"?'<option value="'+rule+'" selected disabled>Historical · '+(rule==="ANY"?"Any branch":"Threshold")+'</option>':'';controls+='<label class="wf-side-field">Join rule<select data-wf-junction-prop="joinRule" data-node="'+node.id+'">'+legacy+'<option value="ALL" '+(rule==="ALL"?"selected":"")+'>All branches</option></select></label>';}
    const section=document.createElement("section");section.className="wf-inspector-section wf-junction-settings";section.innerHTML='<h3>'+wfEscape(type)+" junction"+'</h3>'+controls;inspector.append(section);
  }
  const footer=document.querySelector(".wf-inspector-footer");
  if(footer&&node.type!=="start"){
    const connect=document.createElement("button");connect.type="button";connect.className="button wf-connect-keyboard";connect.dataset.wfAction="connect-from-here";connect.dataset.node=node.id;connect.textContent="Connect from here";connect.setAttribute("aria-label","Start a connection from "+node.name);footer.insertBefore(connect,footer.firstChild);
  }
  if(wfUiExtras.drawing.keyboardFrom){const prompt=document.createElement("div");prompt.className="wf-board-prompt wf-keyboard-connect-prompt";prompt.setAttribute("role","status");prompt.setAttribute("aria-live","polite");prompt.innerHTML='Choose a destination node on the board. <button type="button" data-wf-action="cancel-board-tool">Cancel</button>';inspector.prepend(prompt);}
};

function wfDrawingPathD(start,finish,style){
  const x1=start.x,y1=start.y,x2=finish.x,y2=finish.y;
  if(style==="straight")return "M "+x1+" "+y1+" L "+x2+" "+y2;
  if(style==="bent"){
    if(Math.abs(x2-x1)>=Math.abs(y2-y1)){const middle=(x1+x2)/2;return "M "+x1+" "+y1+" L "+middle+" "+y1+" L "+middle+" "+y2+" L "+x2+" "+y2;}
    const middle=(y1+y2)/2;return "M "+x1+" "+y1+" L "+x1+" "+middle+" L "+x2+" "+middle+" L "+x2+" "+y2;
  }
  const middle=(y1+y2)/2;return "M "+x1+" "+y1+" C "+x1+" "+middle+", "+x2+" "+middle+", "+x2+" "+y2;
}

wfConnectorMarkup = function(){
  const wf=wfUi.workflow,byId=new Map(wf.nodes.map(node=>[node.id,node]));
  const paths=wf.connectors.map(connector=>{
    const from=byId.get(connector.from),to=byId.get(connector.to);if(!from||!to)return "";
    const start=wfDrawingAnchor(from,to),finish=wfDrawingAnchor(to,from),d=wfDrawingPathD(start,finish,connector.pathStyle||"curve");
    const selected=wfUi.selectedConnector===connector.id;
    return '<path class="wf-connector-line '+(selected?"selected":"")+'" data-wf-connector="'+wfEscape(connector.id)+'" tabindex="0" role="button" aria-label="Select '+wfEscape(connector.label||connector.type)+' connection" d="'+d+'" marker-end="url(#wf-arrow)"></path>';
  }).join("");
  const labels=wf.connectors.map(connector=>{const from=byId.get(connector.from),to=byId.get(connector.to);if(!from||!to||!connector.label)return "";return '<button class="wf-edge-label '+(wfUi.selectedConnector===connector.id?"selected":"")+'" style="--label-x:'+((from.x+to.x)/2)+'%;--label-y:'+((from.y+to.y)/2)+'%" data-wf-connector="'+wfEscape(connector.id)+'">'+wfEscape(connector.label)+'</button>';}).join("");
  return '<svg class="wf-connector-layer" viewBox="0 0 1000 900" preserveAspectRatio="none"><defs><marker id="wf-arrow" viewBox="0 0 10 10" refX="8" refY="5" markerWidth="7" markerHeight="7" orient="auto"><path d="M 0 0 L 10 5 L 0 10 z" fill="#8b98a9"></path></marker></defs>'+paths+'</svg>'+labels;
};

function wfDrawingPosition(canvas,clientX,clientY){
  const rect=canvas.getBoundingClientRect();
  return {x:Math.max(4,Math.min(96,((clientX-rect.left)/rect.width)*100)),y:Math.max(4,Math.min(96,((clientY-rect.top)/rect.height)*100))};
}
function wfDrawingAnchor(node,other){
  const dx=other.x-node.x,dy=other.y-node.y;
  const canvas=document.querySelector(".wf-canvas"),rect=canvas?.getBoundingClientRect(),zoom=Number(wfUiExtras.zoom)||1;
  const width=rect?.width||850*zoom,height=rect?.height||820*zoom;
  const junctionRadius=72/Math.SQRT2,branchRadius=(185/2+90/2)/Math.SQRT2;
  const halfWidth=node.type==="junction"?junctionRadius:node.type==="branch"?branchRadius:node.type==="start"||node.type==="end"?95:112.5;
  const halfHeight=node.type==="junction"?junctionRadius:node.type==="branch"?branchRadius:node.type==="start"||node.type==="end"?24:32;
  if(Math.abs(dx)>Math.abs(dy)){
    const gap=node.type==="step"||node.type==="junction"?24:0;
    return {x:node.x*10+Math.sign(dx)*(halfWidth+gap)*zoom/width*1000,y:node.y*9};
  }
  return {x:node.x*10,y:node.y*9+Math.sign(dy)*(halfHeight+6)*zoom/height*900};
}
function wfDrawingUpdateGeometry(){
  const canvas=document.querySelector(".wf-canvas"),wf=wfUi.workflow;if(!canvas||!wf)return;
  const byId=new Map(wf.nodes.map(node=>[node.id,node]));
  canvas.querySelectorAll(".wf-connector-line[data-wf-connector]").forEach(path=>{
    const connector=wf.connectors.find(item=>item.id===path.dataset.wfConnector),from=byId.get(connector?.from),to=byId.get(connector?.to);
    if(from&&to)path.setAttribute("d",wfDrawingPathD(wfDrawingAnchor(from,to),wfDrawingAnchor(to,from),connector.pathStyle||"curve"));
  });
  canvas.querySelectorAll(".wf-edge-label[data-wf-connector]").forEach(label=>{
    const connector=wf.connectors.find(item=>item.id===label.dataset.wfConnector),from=byId.get(connector?.from),to=byId.get(connector?.to);
    if(from&&to){label.style.setProperty("--label-x",((from.x+to.x)/2)+"%");label.style.setProperty("--label-y",((from.y+to.y)/2)+"%");}
  });
  const selected=wf.connectors.find(connector=>connector.id===wfUi.selectedConnector),from=selected&&byId.get(selected.from),to=selected&&byId.get(selected.to);
  if(selected&&from&&to)canvas.querySelectorAll(".wf-reconnect-handle[data-wf-reconnect-endpoint]").forEach(handle=>{
    const endpoint=handle.dataset.wfReconnectEndpoint,node=endpoint==="from"?from:to,other=endpoint==="from"?to:from,point=wfDrawingAnchor(node,other);
    handle.style.left=point.x/10+"%";handle.style.top=point.y/9+"%";
  });
}
function wfDrawingMoveNode(event){
  const move=wfUiExtras.drawing.nodeMove,canvas=document.querySelector(".wf-canvas");if(!move||event.pointerId!==move.pointerId||!canvas)return;
  if(!move.moved&&Math.hypot(event.clientX-move.startX,event.clientY-move.startY)<3)return;
  event.preventDefault();move.moved=true;
  const rect=canvas.getBoundingClientRect(),node=wfUi.workflow?.nodes.find(item=>item.id===move.id);if(!node||!rect.width||!rect.height)return;
  node.x=Math.max(8,Math.min(92,((event.clientX-rect.left)/rect.width)*100));
  node.y=Math.max(7,Math.min(92,((event.clientY-rect.top)/rect.height)*100));
  move.element.style.setProperty("--node-x",node.x+"%");move.element.style.setProperty("--node-y",node.y+"%");
  wfDrawingUpdateGeometry();
}
function wfDrawingFinishNodeMove(event){
  const move=wfUiExtras.drawing.nodeMove;if(!move||event.pointerId!==move.pointerId)return false;
  wfUiExtras.drawing.nodeMove=null;
  try{move.element.releasePointerCapture(event.pointerId);}catch{}
  if(move.moved){wfUi.selectedNode=move.id;wfUi.selectedConnector=null;wfRender();}
  return true;
}
function wfDrawingAvoidOverlap(wf,point){
  const offsets=[[0,0],[0,14],[18,0],[-18,0],[0,-14],[18,14],[-18,14],[18,-14],[-18,-14],[0,26],[26,0],[-26,0]];
  for(const [dx,dy] of offsets){
    const x=Math.max(6,Math.min(94,point.x+dx)),y=Math.max(6,Math.min(94,point.y+dy));
    if(!wf.nodes.some(node=>Math.abs(node.x-x)<20&&Math.abs(node.y-y)<10))return {x,y};
  }
  return {x:Math.max(6,Math.min(94,point.x)),y:Math.max(6,Math.min(94,point.y))};
}
function wfDrawingPlaceTool(canvas,x,y){
  const tool=wfUiExtras.drawing.tool,wf=wfUi.workflow;if(!tool||!wf)return false;
  const pos=wfDrawingAvoidOverlap(wf,wfDrawingPosition(canvas,x,y));let node;
  if(tool.kind==="document"){
    const entry=wfAvailableDocuments().find(item=>String(item.doc.id)===String(tool.id));
    if(!entry){wfNotify("This Document Core version is no longer available.");wfUiExtras.drawing.tool=null;wfRender();return true;}
    const pinned=wfPinnedDocument(entry.doc,entry.version);
    node={id:wfId(),type:"step",name:entry.doc.name||entry.doc.id,docs:[pinned],x:pos.x,y:pos.y};
  }else if(tool.kind==="branch"){
    node={id:wfId(),type:"branch",name:"Condition",condition:"",x:pos.x,y:pos.y};
  }else if(tool.kind==="end"){
    node={id:wfId(),type:"end",name:"Workflow complete",endCondition:"All required documents completed",x:pos.x,y:pos.y};
  }else{
    const type=tool.type;
    node={id:wfId(),type:"junction",junctionType:type,name:"Junction",joinRule:"ALL",joinThreshold:1,x:pos.x,y:pos.y};
  }
  wf.nodes.push(node);wfUi.selectedNode=node.id;wfUi.selectedConnector=null;wfUiExtras.drawing.tool=null;wfUiExtras.drawing.keyboardFrom=null;wfRender();return true;
}
function wfDrawingSetTool(tool){
  wfUiExtras.drawing.tool=tool;wfUiExtras.drawing.keyboardFrom=null;wfUiExtras.drawing.keyboardDraw=null;
  wfRender();document.querySelector(".wf-canvas")?.focus();
}
function wfDrawingCancel(){
  wfUiExtras.drawing.tool=null;wfUiExtras.drawing.connection=null;wfUiExtras.drawing.keyboardFrom=null;wfUiExtras.drawing.keyboardDraw=null;
  document.querySelector(".wf-connection-preview")?.remove();
  if(wfUi.workflow&&wfUi.step===1){wfRender();document.querySelector(".wf-canvas")?.focus();}
}
function wfDrawingConnectorType(from,to){
  if(from?.type==="branch"||from?.junctionType==="Alternative")return "Alternative";
  if(from?.junctionType==="Parallel split")return "Parallel split";
  if(to?.junctionType==="Parallel join")return "Parallel join";
  return "Sequential";
}
function wfDrawingCreateConnection(fromId,toId,connectorId,endpoint,pathStyle){
  const wf=wfUi.workflow,fromNode=wf.nodes.find(node=>node.id===fromId),toNode=wf.nodes.find(node=>node.id===toId);
  if(!fromNode||!toNode||fromId===toId)return false;
  if(connectorId){
    const connector=wf.connectors.find(item=>item.id===connectorId);if(!connector)return false;
    const oldFrom=connector.from,oldTo=connector.to;connector.from=fromId;connector.to=toId;
    const newFrom=wf.nodes.find(node=>node.id===connector.from),newTo=wf.nodes.find(node=>node.id===connector.to);
    if(newFrom?.type==="end"||newTo?.type==="start"){connector.from=oldFrom;connector.to=oldTo;wfNotify("Connections cannot leave an end or enter the start.");return false;}
    wfUi.selectedConnector=connector.id;wfUi.selectedNode=null;
  }else{
    const type=wfDrawingConnectorType(fromNode,toNode),connector={id:wfId(),from:fromId,to:toId,type,trigger:type==="Alternative"?"When condition matches":"When source completes",label:type,condition:null,isDefault:false,pathStyle:pathStyle||"curve"};
    if(type==="Parallel join"){connector.joinRule=toNode.joinRule||"ALL";connector.joinThreshold=Number(toNode.joinThreshold)||1;}
    wf.connectors.push(connector);wfUi.selectedConnector=connector.id;wfUi.selectedNode=null;
  }
  wfUiExtras.drawing.keyboardFrom=null;
  wfRender();return true;
}
function wfDrawingPreview(event){
  const draft=wfUiExtras.drawing.connection,canvas=document.querySelector(".wf-canvas"),svg=document.querySelector(".wf-connector-layer");if(!draft||!canvas||!svg)return;
  const rect=canvas.getBoundingClientRect(),x=(event.clientX-rect.left)/rect.width*1000,y=(event.clientY-rect.top)/rect.height*900;
  let sx,sy,tx=x,ty=y,pathStyle=draft.pathStyle||"curve";
  if(draft.connectorId){
    const connector=wfUi.workflow.connectors.find(item=>item.id===draft.connectorId),fixedId=connector?.[draft.endpoint==="from"?"to":"from"],fixed=wfUi.workflow.nodes.find(item=>item.id===fixedId),moving=wfUi.workflow.nodes.find(item=>item.id===connector?.[draft.endpoint]);
    if(!fixed||!moving)return;
    pathStyle=connector.pathStyle||pathStyle;
    const point=wfDrawingAnchor(fixed,moving);
    if(draft.endpoint==="from"){sx=x;sy=y;tx=point.x;ty=point.y;}else{sx=point.x;sy=point.y;}
  }else{
    const node=wfUi.workflow.nodes.find(item=>item.id===draft.from);if(!node)return;
    const other={x:x/10,y:y/9},point=wfDrawingAnchor(node,other);sx=point.x;sy=point.y;
  }
  let path=svg.querySelector(".wf-connection-preview");if(!path){path=document.createElementNS("http://www.w3.org/2000/svg","path");path.classList.add("wf-connection-preview");path.setAttribute("marker-end","url(#wf-arrow)");svg.append(path);}
  path.setAttribute("d",wfDrawingPathD({x:sx,y:sy},{x:tx,y:ty},pathStyle));
}
function wfDrawingFocusKeyboardNode(id){
  const canvas=document.querySelector(".wf-canvas"),node=canvas&&[...canvas.querySelectorAll(".wf-node")].find(item=>item.dataset.wfNodeSelect===id);
  if(node){node.focus({preventScroll:true});node.scrollIntoView({block:"nearest",inline:"nearest",behavior:"smooth"});}else canvas?.focus();
}
function wfDrawingRefreshKeyboard(draw){
  if(draw.phase==="source")draw.message=(draw.pathStyle==="straight"?"Straight":"Bent")+" connector active. Arrow keys choose a start node; Enter to select it.";
  else {const from=wfUi.workflow.nodes.find(node=>node.id===draw.fromId);draw.message="Start: "+(from?.name||"node")+". Arrow keys choose a destination; Enter to connect.";}
  wfRender();wfDrawingFocusKeyboardNode(draw.focusId);
}
function wfDrawingRememberDeletion(before){
  const history=wfUiExtras.drawing.deleteUndo,after=wfClone(wfUi.workflow),prior=history.at(-1);
  if(prior&&(prior.workflowId!==after.id||JSON.stringify(prior.after)!==JSON.stringify(before.workflow)))history.length=0;
  history.push({workflowId:after.id,before:before.workflow,after,selectedNode:before.selectedNode,selectedConnector:before.selectedConnector});
  if(history.length>25)history.shift();
}
function wfDrawingRestoreFocus(){
  requestAnimationFrame(()=>{
    const selected=wfUi.selectedNode&&[...document.querySelectorAll(".wf-canvas .wf-node")].find(node=>node.dataset.wfNodeSelect===wfUi.selectedNode);
    (selected||document.querySelector(".wf-canvas"))?.focus({preventScroll:true});
  });
}
function wfDrawingDeleteNode(id){
  const wf=wfUi.workflow,node=wf?.nodes.find(item=>item.id===id);
  if(!node)return false;
  if(node.type==="start"){wfNotify("The Start item cannot be deleted.");return true;}
  const before={workflow:wfClone(wf),selectedNode:wfUi.selectedNode,selectedConnector:wfUi.selectedConnector};
  wf.nodes=wf.nodes.filter(item=>item.id!==id);wf.connectors=wf.connectors.filter(connector=>connector.from!==id&&connector.to!==id);
  wfUi.selectedNode=null;wfUi.selectedConnector=null;wfDrawingCancelModes();wfRender();wfDrawingRememberDeletion(before);wfDrawingRestoreFocus();wfNotify("Workflow item deleted. Press Ctrl+Z to undo.");
  return true;
}
function wfDrawingDeleteConnector(id){
  const wf=wfUi.workflow;if(!wf?.connectors.some(item=>item.id===id))return false;
  const before={workflow:wfClone(wf),selectedNode:wfUi.selectedNode,selectedConnector:wfUi.selectedConnector};
  wf.connectors=wf.connectors.filter(item=>item.id!==id);wfUi.selectedNode=null;wfUi.selectedConnector=null;
  wfDrawingCancelModes();wfRender();wfDrawingRememberDeletion(before);wfDrawingRestoreFocus();wfNotify("Connector deleted. Press Ctrl+Z to undo.");
  return true;
}
function wfDrawingCancelModes(){
  wfUiExtras.drawing.tool=null;wfUiExtras.drawing.connection=null;wfUiExtras.drawing.keyboardFrom=null;wfUiExtras.drawing.keyboardDraw=null;
  document.querySelector(".wf-canvas")?.classList.remove("wf-is-connecting");document.querySelector(".wf-connection-preview")?.remove();
}
function wfDrawingDeleteSelection(){
  if(wfUi.selectedNode)return wfDrawingDeleteNode(wfUi.selectedNode);
  if(wfUi.selectedConnector)return wfDrawingDeleteConnector(wfUi.selectedConnector);
  return true;
}
function wfDrawingSyncJunctionRoutes(node){
  const wf=wfUi.workflow;if(!wf||node?.type!=="junction")return;
  wf.connectors.forEach(connector=>{
    const from=wf.nodes.find(item=>item.id===connector.from),to=wf.nodes.find(item=>item.id===connector.to);
    if(connector.to===node.id)connector.type=node.junctionType==="Parallel join"?"Parallel join":wfDrawingConnectorType(from,node);
    if(connector.from===node.id)connector.type=wfDrawingConnectorType(node,to);
    if(connector.type==="Parallel join"){connector.joinRule=node.joinRule||"ALL";connector.joinThreshold=Number(node.joinThreshold)||1;}
  });
}
function wfDrawingUndoDeletion(){
  const history=wfUiExtras.drawing.deleteUndo,entry=history.at(-1),current=wfUi.workflow;
  if(!entry||!current)return false;
  if(entry.workflowId!==current.id||JSON.stringify(entry.after)!==JSON.stringify(current)){
    history.length=0;wfNotify("Undo is unavailable because the workflow changed after deletion.");return true;
  }
  history.pop();wfUi.workflow=wfClone(entry.before);wfUi.selectedNode=entry.selectedNode;wfUi.selectedConnector=entry.selectedConnector;
  wfDrawingCancelModes();wfRender();wfDrawingRestoreFocus();wfNotify("Deletion undone.");return true;
}
function wfDrawingStartKeyboard(pathStyle){
  const wf=wfUi.workflow;if(!wf)return;
  const selected=wf.nodes.find(node=>node.id===wfUi.selectedNode),start=selected&&selected.type!=="end"?selected:wf.nodes.find(node=>node.type==="start")||wf.nodes.find(node=>node.type!=="end");
  wfUiExtras.drawing.tool=null;wfUiExtras.drawing.connection=null;wfUiExtras.drawing.keyboardFrom=null;
  const draw={pathStyle:pathStyle,phase:"source",fromId:null,focusId:start?.id||null,message:""};wfUiExtras.drawing.keyboardDraw=draw;
  wfDrawingRefreshKeyboard(draw);
}
function wfDrawingMoveKeyboardFocus(draw,direction){
  const current=wfUi.workflow.nodes.find(node=>node.id===draw.focusId);if(!current)return;
  const candidates=wfUi.workflow.nodes.filter(node=>node.id!==current.id&&!(draw.fromId&&(node.id===draw.fromId||node.type==="start"))&&!(draw.phase==="source"&&node.type==="end")).map(node=>{
    const dx=node.x-current.x,dy=node.y-current.y,primary=direction==="left"?-dx:direction==="right"?dx:direction==="up"?-dy:dy,cross=direction==="left"||direction==="right"?Math.abs(dy):Math.abs(dx);
    return {node:node,primary:primary,cross:cross,score:primary+cross*2};
  }).filter(item=>item.primary>0).sort((a,b)=>a.score-b.score);
  if(!candidates.length)return;
  draw.focusId=candidates[0].node.id;wfDrawingRefreshKeyboard(draw);
}
function wfDrawingKeyboardEnter(draw){
  const node=wfUi.workflow.nodes.find(item=>item.id===draw.focusId);if(!node)return;
  if(draw.phase==="source"){
    if(node.type==="end"){wfNotify("An end condition cannot start a connector.");return;}
    draw.fromId=node.id;draw.phase="target";wfDrawingRefreshKeyboard(draw);return;
  }
  if(node.type==="start"){wfNotify("A connector cannot end at the start node.");return;}
  if(node.id===draw.fromId){wfNotify("Choose a different destination node.");return;}
  const fromId=draw.fromId,toId=node.id,previous={fromId:draw.fromId,phase:draw.phase,focusId:draw.focusId};
  draw.fromId=null;draw.phase="source";draw.focusId=toId;
  draw.message="Connected to "+node.name+". Choose the next start, or press V or Escape to exit.";
  if(!wfDrawingCreateConnection(fromId,toId,null,null,draw.pathStyle)){Object.assign(draw,previous);wfDrawingRefreshKeyboard(draw);return;}
  wfDrawingFocusKeyboardNode(toId);
}

const wfDrawingApp=document.querySelector("#app-content");
document.addEventListener("change",event=>{
  const target=event.target;
  if(!target.matches("[data-wf-connector-prop]")||!wfUi.workflow)return;
  const connector=wfUi.workflow.connectors.find(item=>item.id===target.dataset.connector);if(!connector)return;
  const prop=target.dataset.wfConnectorProp,value=target.type==="checkbox"?target.checked:target.type==="number"?Number(target.value):target.value;
  connector[prop]=value;
  if(prop==="type"){
    if(value!=="Alternative"){connector.condition=null;connector.conditions=[];connector.legacyCondition="";connector.isDefault=false;}
    connector.trigger=value==="Alternative"?"When condition matches":connector.trigger==="When condition matches"?"When source completes":connector.trigger;
    if(value==="Parallel join"){connector.joinRule=connector.joinRule||"ALL";connector.joinThreshold=Number(connector.joinThreshold)||1;}
  }
  wfUi.selectedConnector=connector.id;wfUi.selectedNode=null;
  event.stopImmediatePropagation();wfRender();
},true);
wfDrawingApp.addEventListener("dragstart",event=>{
  const card=event.target.closest("[data-wf-palette-doc]"),tool=event.target.closest("[data-wf-palette-kind]");
  if(card){event.dataTransfer.setData("application/x-edoc-document",card.dataset.wfPaletteDoc);event.dataTransfer.setData("text/plain","document:"+card.dataset.wfPaletteDoc);event.dataTransfer.effectAllowed="copy";return;}
  if(tool){const item={kind:tool.dataset.wfPaletteKind,type:tool.dataset.wfPaletteKind==="junction"?tool.dataset.junctionType:undefined};event.dataTransfer.setData("application/x-edoc-workflow-tool",JSON.stringify(item));event.dataTransfer.setData("text/plain",item.kind);event.dataTransfer.effectAllowed="copy";}
});
wfDrawingApp.addEventListener("dragover",event=>{
  if(!event.target.closest(".wf-canvas"))return;
  event.preventDefault();
  if(event.dataTransfer)event.dataTransfer.dropEffect=event.dataTransfer.effectAllowed==="move"?"move":"copy";
});
wfDrawingApp.addEventListener("drop",event=>{
  const canvas=event.target.closest(".wf-canvas"),id=event.dataTransfer?.getData("application/x-edoc-document"),payload=event.dataTransfer?.getData("application/x-edoc-workflow-tool");
  if(!canvas||(!id&&!payload)||!wfUi.workflow)return;
  event.preventDefault();event.stopImmediatePropagation();
  if(id)wfUiExtras.drawing.tool={kind:"document",id};
  else{try{wfUiExtras.drawing.tool=JSON.parse(payload);}catch{return;}}
  wfDrawingPlaceTool(canvas,event.clientX,event.clientY);
});
wfDrawingApp.addEventListener("pointerdown",event=>{
  const port=event.target.closest("[data-wf-port]"),handle=event.target.closest("[data-wf-reconnect-endpoint]");if(!port&&!handle)return;
  event.preventDefault();event.stopPropagation();
  if(handle){wfUiExtras.drawing.connection={connectorId:handle.dataset.wfConnector,endpoint:handle.dataset.wfReconnectEndpoint};}
  else {wfUiExtras.drawing.connection={from:port.dataset.wfPort};}
  document.querySelector(".wf-canvas")?.classList.add("wf-is-connecting");
});
wfDrawingApp.addEventListener("pointerdown",event=>{
  const nodeElement=event.target.closest(".wf-canvas .wf-node[data-wf-node-select]");
  if(!nodeElement||event.button!==0||event.target.closest("[data-wf-port],[data-wf-reconnect-endpoint]"))return;
  const node=wfUi.workflow?.nodes.find(item=>item.id===nodeElement.dataset.wfNodeSelect);if(!node)return;
  wfUiExtras.drawing.nodeMove={id:node.id,element:nodeElement,pointerId:event.pointerId,startX:event.clientX,startY:event.clientY,moved:false};
  try{nodeElement.setPointerCapture(event.pointerId);}catch{}
},true);
document.addEventListener("pointermove",event=>{
  if(wfUiExtras.drawing.nodeMove){wfDrawingMoveNode(event);return;}
  if(wfUiExtras.drawing.connection)wfDrawingPreview(event);
},true);
document.addEventListener("pointerup",event=>{
  if(wfDrawingFinishNodeMove(event))return;
  const draft=wfUiExtras.drawing.connection;if(!draft)return;
  wfUiExtras.drawing.connection=null;document.querySelector(".wf-canvas")?.classList.remove("wf-is-connecting");
  const target=document.elementFromPoint(event.clientX,event.clientY)?.closest("[data-wf-node-select]");
  document.querySelector(".wf-connection-preview")?.remove();
  if(!target)return;
  if(draft.connectorId){
    const connector=wfUi.workflow.connectors.find(item=>item.id===draft.connectorId);if(!connector)return;
    const from=draft.endpoint==="from"?target.dataset.wfNodeSelect:connector.from,to=draft.endpoint==="to"?target.dataset.wfNodeSelect:connector.to;
    wfDrawingCreateConnection(from,to,draft.connectorId,draft.endpoint);
  }else wfDrawingCreateConnection(draft.from,target.dataset.wfNodeSelect);
},true);
document.addEventListener("pointercancel",event=>{wfDrawingFinishNodeMove(event);},true);

document.addEventListener("click",event=>{
  const drawing=wfUiExtras.drawing;if(!wfUi.workflow||wfUi.step!==1)return;
  const from=drawing.keyboardFrom,targetNode=event.target.closest("[data-wf-node-select]");
  if(from&&targetNode){if(targetNode.dataset.wfNodeSelect!==from){event.preventDefault();event.stopImmediatePropagation();wfDrawingCreateConnection(from,targetNode.dataset.wfNodeSelect);}return;}
  const canvas=event.target.closest(".wf-canvas");
  if(drawing.tool&&canvas&&!event.target.closest("[data-wf-node-select]")){event.preventDefault();event.stopImmediatePropagation();wfDrawingPlaceTool(canvas,event.clientX,event.clientY);}
},true);
document.addEventListener("keydown",event=>{
  const drawing=wfUiExtras.drawing;
  if(!wfUi.workflow||wfUi.step!==1)return;
  const inBoard=!!event.target.closest?.(".wf-canvas"),editing=!!event.target.closest?.("input,textarea,select,[contenteditable='true']"),modalOpen=!!document.querySelector("#modal-root .overlay"),modified=event.ctrlKey||event.metaKey||event.altKey;
  if(event.key==="Escape"&&(drawing.tool||drawing.connection||drawing.keyboardFrom||drawing.keyboardDraw)){event.preventDefault();event.stopImmediatePropagation();wfDrawingCancel();return;}
  if(!editing&&!modalOpen&&(event.ctrlKey||event.metaKey)&&!event.altKey&&!event.shiftKey&&event.key.toLowerCase()==="z"){
    if(wfDrawingUndoDeletion()){event.preventDefault();event.stopImmediatePropagation();return;}
  }
    if(!editing&&!modalOpen&&!modified&&(event.key==="Delete"||event.key==="Backspace")){
    event.preventDefault();event.stopImmediatePropagation();
    if(drawing.tool||drawing.connection||drawing.keyboardFrom||drawing.keyboardDraw){wfNotify("Finish or cancel the active board action before deleting.");return;}
    wfDrawingDeleteSelection();return;
  }
  if(wfUi.view!=="diagram")return;
  if(drawing.keyboardDraw){
    if(editing)return;
    if(!modified&&(event.key.toLowerCase()==="v")){event.preventDefault();event.stopImmediatePropagation();wfDrawingCancel();return;}
    const directions={ArrowLeft:"left",ArrowRight:"right",ArrowUp:"up",ArrowDown:"down"};
    if(directions[event.key]){event.preventDefault();event.stopImmediatePropagation();wfDrawingMoveKeyboardFocus(drawing.keyboardDraw,directions[event.key]);return;}
    if(event.key==="Enter"){event.preventDefault();event.stopImmediatePropagation();wfDrawingKeyboardEnter(drawing.keyboardDraw);return;}
    return;
  }
  if(editing||modified||event.repeat)return;
  if(inBoard){
    const key=event.key.toLowerCase();
    if(key==="x"||key==="l"){event.preventDefault();event.stopImmediatePropagation();wfDrawingStartKeyboard(key==="x"||event.shiftKey?"bent":"straight");return;}
    if(key==="v"&&(drawing.tool||drawing.connection||drawing.keyboardFrom)){event.preventDefault();event.stopImmediatePropagation();wfDrawingCancel();return;}
    if((event.key==="Enter"||event.key===" ")&&drawing.tool){event.preventDefault();event.stopImmediatePropagation();const canvas=document.querySelector(".wf-canvas"),rect=canvas.getBoundingClientRect();wfDrawingPlaceTool(canvas,rect.left+rect.width/2,rect.top+rect.height/2);}
  }
},true);
wfDrawingApp.addEventListener("input",event=>{
  if(event.target.id!=="wf-document-palette-search")return;
  wfUiExtras.drawing.paletteSearch=event.target.value;
  const results=document.querySelector(".wf-palette-documents");
  if(results)results.innerHTML=wfDrawingDocumentItemsMarkup(event.target.value);
});
wfDrawingApp.addEventListener("keydown",event=>{
  if((event.key!=="Enter"&&event.key!==" ")||!event.target.matches(".wf-connector-line"))return;
  event.preventDefault();const id=event.target.dataset.wfConnector;wfUi.selectedConnector=id;wfUi.selectedNode=null;wfRender();
});
wfDrawingApp.addEventListener("change",event=>{
  const target=event.target;if(!wfUi.workflow)return;
  if(target.matches("[data-wf-junction-prop]")){
    const node=wfUi.workflow.nodes.find(item=>item.id===target.dataset.node);if(!node)return;
    node[target.dataset.wfJunctionProp]=target.type==="number"?Number(target.value):target.value;
    if(target.dataset.wfJunctionProp==="junctionType")wfDrawingSyncJunctionRoutes(node);
    if(target.dataset.wfJunctionProp==="joinRule")wfUi.workflow.connectors.filter(connector=>connector.to===node.id&&connector.type==="Parallel join").forEach(connector=>connector.joinRule=node.joinRule);
    if(target.dataset.wfJunctionProp==="joinThreshold")wfUi.workflow.connectors.filter(connector=>connector.to===node.id&&connector.type==="Parallel join").forEach(connector=>connector.joinThreshold=node.joinThreshold);
    if(target.dataset.wfJunctionProp==="joinRule"||target.dataset.wfJunctionProp==="junctionType")wfRender();
  }
});

wfHandleEnhancedAction = function(action,target){
  if(action==="arm-doc"){wfDrawingSetTool({kind:"document",id:target.dataset.document});return true;}
  if(action==="arm-junction"){wfDrawingSetTool({kind:"junction",type:target.dataset.junctionType});return true;}
  if(action==="arm-branch"){wfDrawingSetTool({kind:"branch"});return true;}
  if(action==="arm-end"){wfDrawingSetTool({kind:"end"});return true;}
  if(action==="cancel-board-tool"){wfDrawingCancel();return true;}
  if(action==="delete-node")return wfDrawingDeleteNode(target.dataset.node||wfUi.selectedNode);
  if(action==="delete-connector")return wfDrawingDeleteConnector(target.dataset.connector||wfUi.selectedConnector);
  if(action==="delete-selection")return wfDrawingDeleteSelection();
  if(action==="connect-from-here"){
    wfUiExtras.drawing.tool=null;wfUiExtras.drawing.keyboardDraw=null;wfUiExtras.drawing.keyboardFrom=target.dataset.node;
    wfRender();document.querySelector(".wf-canvas")?.focus();
    return true;
  }
  if(action==="add-junction"||action==="add-connector"){
    if(target.dataset.source){wfUiExtras.drawing.keyboardDraw=null;wfUiExtras.drawing.keyboardFrom=target.dataset.source;wfRender();document.querySelector(".wf-canvas")?.focus();return true;}
    if(wfUi.view!=="diagram"){wfUi.view="diagram";wfRender();}
    wfDrawingSetTool({kind:"junction",type:"Sequential"});return true;
  }
  return wfDrawingBaseAction(action,target);
};

wfValidate = function(){
  const result=wfDrawingBaseValidate(),wf=wfUi.workflow;
  if(!wf)return result;
  const errors=result.errors;
  wf.nodes.filter(node=>node.type==="junction").forEach(node=>{
    if(!wfJunctionTypes.includes(node.junctionType))errors.push(node.name+": choose a valid junction type.");
    const incoming=wf.connectors.filter(connector=>connector.to===node.id),outgoing=wf.connectors.filter(connector=>connector.from===node.id);
    if(node.junctionType==="Alternative"&&outgoing.some(connector=>connector.type!=="Alternative"))errors.push(node.name+": all outgoing routes must be alternative connectors.");
    if(node.junctionType==="Parallel split"&&outgoing.some(connector=>connector.type!=="Parallel split"))errors.push(node.name+": all outgoing routes must be parallel split connectors.");
    if(node.junctionType==="Parallel join"&&incoming.some(connector=>connector.type!=="Parallel join"))errors.push(node.name+": all incoming routes must be parallel join connectors.");
  });
  result.errors=[...new Set(errors)];return result;
};
