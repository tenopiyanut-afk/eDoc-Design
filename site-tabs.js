const figmaFile = 'https://www.figma.com/design/fBk6OSw8mzw9Fb62sxFWbh/e-Doc';
const figmaComponents = window.EDOC_FIGMA_COMPONENTS || [];
const previewRoles = ['Not specified', 'System Administrator', 'Business Administrator', 'Business Administrator / System Administrator', 'Project Member', 'Task Assignee', 'Document Owner / Editor / Submitter', 'Approver', 'Reviewer', 'Authorized User', 'Auditor', 'Authorized Report User', 'Admin / Authorized Editor', 'No access (preview)'];
const componentNames = [
  'Navigation Bar', 'Drawer', 'Breadcrumb', 'Tabs', 'Pagination', 'Stepper',
  'Primary Button', 'Secondary Button', 'Outline Button', 'Icon Button',
  'Text Input', 'Number Input', 'Textarea', 'Password Input', 'Time Input',
  'Checkbox', 'Radio', 'Switch', 'Combobox', 'Multiselect',
  'Date Picker', 'File Upload', 'File Row', 'Input Label', 'Required Indicator',
  'Alert', 'Toast', 'Spinner', 'Progress Bar', 'Badge',
  'Confirmation Dialog', 'Modal', 'Popover', 'Tooltip',
  'Panel', 'Divider', 'Accordion', 'Scroll Area', 'Card',
  'Shared Table', 'Status Indicator', 'Avatar', 'Project Progress',
  'User Table', 'Workflow Table', 'Document Table', 'Approver Table',
  'Project Table', 'Task Table', 'Department Table', 'Permission Table', 'History Table'
];

const screenList = [
  {id:'SCR-000',name:'Access Denied / Error',group:'Access',status:'Approved HTML'},
  {id:'SCR-001',name:'Login',group:'Access'},
  {id:'SCR-002',name:'Password & Credential Setup',group:'Access'},
  {id:'SCR-003',name:'Self Registration',group:'Access',status:'Retired'},
  {id:'SCR-004',name:'Password Recovery Request',group:'Access',status:'Approved HTML'},
  {id:'SCR-990',name:'Activation',group:'Setup'},
  {id:'SCR-991',name:'First-Time Setup',group:'Setup'},
  {id:'SCR-991.1',name:'Create Super Admin',group:'Setup'},
  {id:'SCR-991.2',name:'Select Email Provider',group:'Setup'},
  {id:'SCR-991.3',name:'Configure Email Provider',group:'Setup'},
  {id:'SCR-991.4',name:'Verify and Complete',group:'Setup'},
  {id:'SCR-991.5',name:'Setup Complete',group:'Setup',status:'Approved HTML'},
  {id:'SCR-992',name:'Password Recovery',group:'Access',status:'Approved HTML'},
  {id:'SCR-900',name:'Settings',group:'Administration',primaryRole:'System Administrator',status:'Approved HTML'},
  {id:'SCR-901',name:'User Management',group:'Administration',primaryRole:'System Administrator'},
  {id:'SCR-902',name:'User Detail',group:'Administration',primaryRole:'System Administrator'},
  {id:'SCR-903',name:'Department Management',group:'Administration',primaryRole:'System Administrator'},
  {id:'SCR-904',name:'Department Detail',group:'Administration',primaryRole:'System Administrator'},
  {id:'SCR-911',name:'Role Management',group:'Administration',primaryRole:'System Administrator'},
  {id:'SCR-912',name:'Role Detail',group:'Administration',primaryRole:'System Administrator'},
  {id:'SCR-921',name:'Delegation Management',group:'Administration'},
  {id:'SCR-922',name:'Delegation Detail',group:'Administration'},
  {id:'SCR-931',name:'LOV Management',group:'Administration',primaryRole:'Business Administrator / System Administrator',status:'Approved HTML'},
  {id:'SCR-932',name:'LOV Detail',group:'Administration',primaryRole:'Business Administrator / System Administrator',status:'Approved HTML'},
  {id:'SCR-933',name:'Password Policy',group:'Administration',status:'Retired'},
  {id:'SCR-211',name:'Approver Flow Catalog',group:'Configuration',primaryRole:'Business Administrator'},
  {id:'SCR-212',name:'Approver Flow Builder',group:'Configuration',primaryRole:'Business Administrator'},
  {id:'SCR-221',name:'Document Core Catalog',group:'Configuration',primaryRole:'Business Administrator'},
  {id:'SCR-222',name:'Document Item Configuration',group:'Configuration',primaryRole:'Business Administrator'},
  {id:'SCR-223',name:'Document Download Setup',group:'Configuration',status:'Retired'},
  {id:'SCR-201',name:'Workflow Catalog',group:'Configuration',primaryRole:'Business Administrator'},
  {id:'SCR-202',name:'Workflow Entry Rule',group:'Configuration',primaryRole:'Business Administrator'},
  {id:'SCR-203',name:'Workflow Builder',group:'Configuration',primaryRole:'Business Administrator',status:'Approved HTML'},
  {id:'SCR-010',name:'Dashboard',group:'Operations',primaryRole:'Authorized User'},
  {id:'SCR-011',name:'Project Catalog',group:'Operations',primaryRole:'Project Member'},
  {id:'SCR-012',name:'Project Draft / Create',group:'Operations',primaryRole:'Project Member'},
  {id:'SCR-013',name:'Project Detail',group:'Operations',primaryRole:'Project Member'},
  {id:'SCR-021',name:'Task Center',group:'Operations',primaryRole:'Task Assignee'},
  {id:'SCR-100',name:'Document Workspace',group:'Operations',primaryRole:'Approver',status:'Approved HTML'},
  {id:'SCR-101',name:'Standalone Document Create',group:'Operations',status:'Retired'},
  {id:'SCR-102',name:'Document Registry',group:'Operations',primaryRole:'Auditor',status:'Approved HTML'},
  {id:'SCR-800',name:'Report Center',group:'Operations',primaryRole:'Authorized Report User'},
  {id:'SCR-999',name:'Notification Center',group:'Operations',primaryRole:'Authorized User',status:'Approved HTML'},
  {id:'SCR-994',name:'Email Provider Change',group:'Setup',status:'Retired'},
  {id:'SCR-998',name:'Command Administration',group:'Historical',status:'Retired'}
];

const htmlDraftPatterns = {
  'SCR-000':'Login and Alert',
  'SCR-004':'Login',
  'SCR-991.5':'Setup Wizard',
  'SCR-992':'Credential Setup',
  'SCR-900':'Administration screens',
  'SCR-100':'Document Core and Task Center',
  'SCR-102':'Project Catalog and Document Table',
  'SCR-999':'Task Center and List components',
  'SCR-203':'Workflow Builder',
  'SCR-931':'LOV Management',
  'SCR-932':'LOV Detail'
};
const htmlDraftModals = {
  'SCR-000':[
    {id:'MOD-AUTH-001',name:'Session Changed / Revoked',title:'Sign in again',body:'Your session ended or your access changed. Sign in to continue.',primary:'Go to sign in',secondary:''}
  ],
  'SCR-100':[
    {id:'MOD-DOC-001',name:'Submit Document Confirmation',title:'Submit this document?',body:'Required information and attachments will be checked before the approval task is created.',primary:'Submit document',secondary:'Back to edit'},
    {id:'MOD-DOC-002',name:'Return Document',title:'Return for correction',body:'Enter a reason so the document owner knows what to update.',primary:'Return document',secondary:'Cancel',field:'Return reason'},
    {id:'MOD-DOC-003',name:'Unsaved Changes',title:'Leave without saving?',body:'Your changes have not been saved.',primary:'Save and leave',secondary:'Discard changes'},
    {id:'MOD-AF-003',name:'Approval Assignment Issue',title:'Approver could not be assigned',body:'The submitted document is saved. An administrator must correct the approver flow.',primary:'Open Task Center',secondary:'Close'},
    {id:'MOD-DOC-007',name:'Document Output Retry',title:'Document output unavailable',body:'Retry creating the existing completed document output.',primary:'Retry',secondary:'Close'},
    {id:'MOD-DOC-009',name:'Cancel Document',title:'Cancel this document?',body:'Enter a reason to record why this document is being cancelled.',primary:'Cancel document',secondary:'Keep editing',field:'Cancellation reason'},
    {id:'MOD-DOC-005',name:'Attachment Preview',title:'Purchase specification.pdf',body:'Attachment preview · PDF · Ready to view',primary:'Download',secondary:'Close'},
    {id:'MOD-DOC-006',name:'Approve Document Confirmation',title:'Approve this document?',body:'Your decision will be recorded in the document history.',primary:'Approve',secondary:'Cancel'},
    {id:'MOD-SYS-001',name:'Changes Already Updated',title:'This document changed',body:'Reload the latest data before continuing.',primary:'Reload latest data',secondary:'Stay here'},
    {id:'MOD-SYS-002',name:'Save or Load Failed',title:'Unable to save changes',body:'Your unsaved changes are still here. Try again when ready.',primary:'Try again',secondary:'Close'}
  ]
};
const designModalRegistry = {
  'MOD-PRJ-001':{id:'MOD-PRJ-001',name:'Cancel Project Confirmation',title:'Cancel this project?',body:'Add a reason for cancellation. The project history will remain available.',primary:'Cancel project',secondary:'Keep project',field:'Cancellation reason'},
  'MOD-WF-001':{id:'MOD-WF-001',name:'Workflow Version History',title:'Workflow versions',body:'Review published versions and open the version you need. Published history is preserved.',primary:'Open version',secondary:'Close'},
  'MOD-WF-002':{id:'MOD-WF-002',name:'Publish Workflow Version',title:'Publish this workflow?',body:'The validated draft will become available for new projects. Current projects keep their assigned version.',primary:'Publish workflow',secondary:'Cancel',field:'Optional change note'},
  'MOD-WF-003':{id:'MOD-WF-003',name:'Create / Restore Draft',title:'Create a workflow draft?',body:'Create one editable draft from this version. The published version remains unchanged.',primary:'Create draft',secondary:'Cancel'},
  'MOD-WF-004':{id:'MOD-WF-004',name:'Activate Workflow Definition',title:'Activate this workflow?',body:'New projects can use the active published version. Existing projects keep their assigned version.',primary:'Activate workflow',secondary:'Cancel'},
  'MOD-WF-005':{id:'MOD-WF-005',name:'Workflow Impact',title:'Workflow usage',body:'Review projects that use this workflow before changing its status.',primary:'View projects',secondary:'Close'},
  'MOD-WF-006':{id:'MOD-WF-006',name:'Inactivate and Replacement',title:'Inactivate this workflow?',body:'Choose a replacement when required and record why this workflow is being inactivated.',primary:'Inactivate workflow',secondary:'Cancel',field:'Reason'},
  'MOD-AF-001':{id:'MOD-AF-001',name:'Approver Flow Version History',title:'Approver Flow versions',body:'Review published versions with their impact, actor and change time.',primary:'Open version',secondary:'Close'},
  'MOD-AF-002':{id:'MOD-AF-002',name:'Publish Approver Flow',title:'Publish this Approver Flow?',body:'The validated flow will be available to Document Items.',primary:'Publish',secondary:'Cancel',field:'Optional change note'},
  'MOD-DGRP-001':{id:'MOD-DGRP-001',name:'Publish Document Item Version',title:'Publish this Document Item?',body:'Publish the validated version for workflow configuration. The version number is generated automatically.',primary:'Publish Document Item',secondary:'Cancel',field:'Optional change note'},
  'MOD-DGRP-002':{id:'MOD-DGRP-002',name:'Document Item Version / Reference Impact',title:'Confirm this change?',body:'Confirm the allowed Document Item change. Affected references remain available for review.',primary:'Confirm change',secondary:'Cancel'},
  'MOD-AF-003':{id:'MOD-AF-003',name:'Approval Assignment Issue',title:'Approver could not be assigned',body:'The submitted document is saved. An administrator must correct the Approver Flow.',primary:'Open Task Center',secondary:'Close'},
  'MOD-URM-001':{id:'MOD-URM-001',name:'Reset Password',title:'Reset this user’s password?',body:'Start password recovery and show the approved one-time setup instructions.',primary:'Reset password',secondary:'Cancel'},
  'MOD-URM-003':{id:'MOD-URM-003',name:'Deactivate Confirmation',title:'Deactivate this account?',body:'Review affected assignments. The user will lose access; existing records and history stay available.',primary:'Deactivate',secondary:'Cancel'},
  'MOD-MST-001':{id:'MOD-MST-001',name:'Deactivate Reference Value',title:'Deactivate this value?',body:'New forms will no longer offer this value. Existing records will keep it.',primary:'Deactivate value',secondary:'Cancel'},
  'MOD-MST-003':{id:'MOD-MST-003',name:'Reference Value Change History',title:'Value change history',body:'Review the recorded actor, change and time for this reference value.',primary:'Close',secondary:''},
  'MOD-PRJ-002':{id:'MOD-PRJ-002',name:'Project Workflow Validation Result',title:'Check the selected workflow',body:'Check whether the selected published Workflow can be used for this Project.',primary:'Continue project setup',secondary:'Return to edit'},
  'MOD-PRJ-003':{id:'MOD-PRJ-003',name:'Manage Project Membership',title:'Project members',body:'Select eligible active members. Keep at least one active project owner.',primary:'Save Membership',secondary:'Cancel',fields:['Members']},
  'MOD-PRJ-004':{id:'MOD-PRJ-004',name:'Transfer Project Ownership',title:'Transfer project ownership?',body:'Select a project member to become the new owner. Project history will be preserved.',primary:'Transfer ownership',secondary:'Cancel',field:'New owner'},
  'MOD-DLG-002':{id:'MOD-DLG-002',name:'Revoke Delegation',title:'Revoke this delegation?',body:'Enter a reason. Future tasks will no longer be delegated; history remains available.',primary:'Revoke',secondary:'Keep delegation',field:'Reason'},
  'MOD-RPT-001':{id:'MOD-RPT-001',name:'Run Report',title:'Run this report?',body:'Choose a Project, Document or Task report and apply basic filters. Results follow your access.',primary:'Run report',secondary:'Cancel',fields:['Report type','Project','Date range']}
};
const designModalParents = {
  'SCR-011':['MOD-PRJ-001'],
  'SCR-012':['MOD-PRJ-002'],
  'SCR-013':['MOD-PRJ-001','MOD-PRJ-003','MOD-PRJ-004'],
  'SCR-021':['MOD-AF-003'],
  'SCR-201':['MOD-WF-001','MOD-WF-003','MOD-WF-004','MOD-WF-005','MOD-WF-006'],
  'SCR-203':['MOD-WF-002','MOD-WF-003'],
  'SCR-211':['MOD-AF-001'],
  'SCR-212':['MOD-AF-002'],
  'SCR-222':['MOD-DGRP-001','MOD-DGRP-002'],
  'SCR-902':['MOD-URM-001','MOD-URM-003'],
  'SCR-904':['MOD-URM-003'],
  'SCR-911':['MOD-URM-003'],
  'SCR-921':['MOD-DLG-002'],
  'SCR-922':['MOD-DLG-002'],
  'SCR-932':['MOD-MST-001','MOD-MST-003'],
  'SCR-800':['MOD-RPT-001']
};
for (const [screenId, modalIds] of Object.entries(designModalParents)) {
  htmlDraftModals[screenId] = [...(htmlDraftModals[screenId] || []), ...modalIds.map(id => designModalRegistry[id])];
}
const htmlDraftStates = {
  'SCR-000':['Default','Error'],
  'SCR-004':['Default','Loading','Error','Filled'],
  'SCR-991.5':['Default','Read-only'],
  'SCR-992':['Default','Loading','Error'],
  'SCR-900':['Default','Empty','Loading','Error','Read-only'],
  'SCR-100':['Default','Loading','Error','Filled','Read-only'],
  'SCR-102':['Default','Empty','Loading','Error','Read-only'],
  'SCR-999':['Default','Empty','Loading','Error','Read-only'],
  'SCR-203':['Default'],
  'SCR-931':['Default'],
  'SCR-932':['Default']
};

if (componentNames.length !== 52 || figmaComponents.length !== componentNames.length || new Set(screenList.map(screen => screen.id)).size !== screenList.length || !screenList.some(screen => screen.id === 'SCR-004')) {
  throw new Error('The Component or screen registry is incomplete or contains duplicate IDs.');
}

const figmaUrl = node => `${figmaFile}?node-id=${node.replace(':', '-')}`;
const componentGroups = [
  ['Navigation', 0, 6], ['Buttons', 6, 10], ['Inputs', 10, 15],
  ['Selection', 15, 20], ['Forms', 20, 25], ['Feedback', 25, 30],
  ['Overlays', 30, 34], ['Layout', 34, 39], ['Data', 39, 43], ['Catalogs', 43, 52]
];

function setLocationState(mode, updates = {}) {
  const params = new URLSearchParams(location.search);
  params.set('view', mode);
  for (const key of ['screen', 'source', 'state', 'modal', 'role']) {
    if (!(key in updates)) continue;
    if (updates[key]) params.set(key, updates[key]); else params.delete(key);
  }
  history.replaceState(null, '', `${location.pathname}?${params}${location.hash}`);
}

function showTab(mode, updateUrl = true) {
  const tab = document.querySelector(`.site-tabs [data-mode="${mode}"]`) || document.querySelector('.site-tabs [data-mode="live"]');
  const selectedMode = tab.dataset.mode;
  document.body.classList.toggle('hide-app-sidebar', selectedMode !== 'live');
  document.querySelectorAll('.site-tabs [role="tab"]').forEach(item => {
    const selected = item === tab;
    item.setAttribute('aria-selected', String(selected));
    item.tabIndex = selected ? 0 : -1;
  });
  for (const name of ['components', 'design', 'live']) document.querySelector(`#${name}-panel`).hidden = name !== selectedMode;
  if (selectedMode === 'components') renderComponents();
  if (selectedMode === 'design') renderScreens();
  if (updateUrl) setLocationState(selectedMode, {});
}

function renderComponents() {
  const panel = document.querySelector('#components-panel');
  if (panel.dataset.loaded) return;
  panel.innerHTML = `<div class="content"><p class="eyebrow">E-DOC · DESIGN SYSTEM</p><div class="heading-row"><div><h1>Components</h1><p class="subtitle">52 reusable patterns in the current implementation scope.</p></div><a class="button" href="${figmaUrl('1075:30730')}" target="_blank" rel="noreferrer">Open Figma library ↗</a></div>${componentGroups.map(([group, start, end]) => `<section class="component-group" aria-label="${group}"><h2>${group}</h2><div class="site-component-grid">${componentNames.slice(start, end).map((name, offset) => {
    const component = figmaComponents[start + offset];
    const referenceType = component.type === 'COMPONENT_SET' ? 'variants' : 'Figma examples';
    const variants = component.variants.map(variant => `<li>${escapeHtml(variant)}</li>`).join('');
    return `<article class="site-component-card"><small>${component.id}</small><h3>${escapeHtml(name)}</h3><img class="site-component-reference" src="figma-wireframes/${escapeHtml(component.file)}" alt="${escapeHtml(`${name} from the e-Doc Figma Design System`)}" loading="lazy"><p class="site-component-source">${escapeHtml(component.figmaName)} · FigCraft layer ${component.nodeId}</p><details class="site-component-variants"><summary>${component.variants.length} ${referenceType}</summary><ul>${variants}</ul></details><a href="${figmaUrl('1075:30730')}" target="_blank" rel="noreferrer">Open Figma Design System ↗</a></article>`;
  }).join('')}</div></section>`).join('')}</div>`;
  panel.dataset.loaded = 'true';
}
function screenAssets(id) {
  const aliases = id === 'SCR-991.3' ? ['SCR-991.3a', 'SCR-991.3b'] : [id];
  return (window.EDOC_FIGMA_WIREFRAMES || []).filter(asset => aliases.includes(asset.screen));
}

function escapeHtml(value) {
  return String(value).replace(/[&<>"']/g, character => ({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[character]));
}

function previewFor(screen, requestedSource, requestedState, requestedModal) {
  const assets = screenAssets(screen.id);
  const variants = assets.filter(asset => asset.source === 'Screen Variants');
  const sourceAssets = assets.filter(asset => asset.source !== 'Screen Variants');
  let source = requestedSource;
  if (htmlDraftPatterns[screen.id] && (!source || source === 'html-draft')) {
    const asset = sourceAssets[0] || null;
    const modal = htmlDraftModals[screen.id]?.some(item => item.id === requestedModal) ? requestedModal : '';
    return {asset, source:'html-draft', state:requestedState || 'Default', variants, sourceAssets, modal};
  }
  const modalAsset = requestedModal && variants.find(item => item.state.match(/(?:^|,\s*)Modal=([^,]+)/)?.[1] === requestedModal);
  if (modalAsset) return {asset:modalAsset, source:'variants', state:modalAsset.state, variants, sourceAssets, modal:requestedModal};
  if (source === 'variants' && variants.length) {
    const variant = variants.find(asset => asset.state === requestedState) || variants.find(asset => asset.state === 'Default') || variants[0];
    const modal = variant.state.match(/(?:^|,\s*)Modal=([^,]+)/)?.[1] || '';
    return {asset:variant, source:'variants', state:variant.state, variants, sourceAssets, modal};
  }
  let asset = sourceAssets.find(item => String(item.nodeId) === source);
  if (!asset) asset = sourceAssets.find(item => item.source === 'desktop-map') || sourceAssets.find(item => item.source === 'macbook-map') || sourceAssets[0];
  if (!asset && variants.length) {
    asset = variants.find(item => item.state === (requestedState || 'Default')) || variants.find(item => item.state === 'Default') || variants[0];
    return {asset, source:'variants', state:asset.state, variants, sourceAssets, modal:''};
  }
  return {asset, source:asset ? String(asset.nodeId) : '', state:'Default', variants, sourceAssets, modal:''};
}

function simplifiedLovMarkup(screenId, frameWidth) {
  const width = Math.max(320, Math.min(1920, Number(frameWidth) || 1280));
  if (screenId === 'SCR-931') return `<section class="lov-design" style="--lov-preview-max-width:${width}px" aria-label="Simplified LOV Management design preview"><div class="lov-design-main"><div class="lov-design-title-row"><div><p class="lov-design-eyebrow">SCR-931 · ADMINISTRATION</p><h3>LOV Management</h3><p>Manage reusable values for project and document forms.</p></div><span class="lov-design-action primary">New value set</span></div><div class="lov-design-search"><svg viewBox="0 0 24 24" aria-hidden="true"><circle cx="10.8" cy="10.8" r="6.3"/><path d="m15.5 15.5 4.2 4.2"/></svg><span>Search value sets</span></div><div class="lov-design-table-wrap"><table><caption>Value sets</caption><thead><tr><th scope="col">Name</th><th scope="col">Code</th><th scope="col">Status</th><th scope="col">Action</th></tr></thead><tbody><tr><td>Department</td><td>DEPT</td><td><span class="lov-design-status">Active</span></td><td><span class="lov-design-link">Open</span></td></tr><tr><td>Project status</td><td>PROJECT_STATUS</td><td><span class="lov-design-status">Active</span></td><td><span class="lov-design-link">Open</span></td></tr></tbody></table></div></div></section>`;
  return `<section class="lov-design" style="--lov-preview-max-width:${width}px" aria-label="Simplified LOV Detail design preview"><div class="lov-design-main"><div class="lov-design-title-row"><div><p class="lov-design-eyebrow">SCR-932 · LOV MANAGEMENT / DEPARTMENT</p><h3>Department values</h3><p>Manage the values in this list. Deactivated values stay in existing records.</p></div><span class="lov-design-action primary">Add value</span></div><div class="lov-design-table-wrap"><table><caption>Department values</caption><thead><tr><th scope="col">Code</th><th scope="col">Thai name</th><th scope="col">English name</th><th scope="col">Status</th><th scope="col">Action</th></tr></thead><tbody><tr><td>PROC</td><td>—</td><td>Procurement</td><td><span class="lov-design-status">Active</span></td><td><span class="lov-design-link">Edit</span></td></tr><tr><td>FIN</td><td>—</td><td>Finance</td><td><span class="lov-design-status">Active</span></td><td><span class="lov-design-link">Edit</span></td></tr><tr><td>OLD-PROC</td><td>—</td><td>Procurement Legacy</td><td><span class="lov-design-inactive">Inactive</span></td><td><span class="lov-design-link">Edit</span></td></tr></tbody></table></div><div class="lov-design-footer"><span class="lov-design-note">Values already used remain in existing records.</span><span class="lov-design-actions"><span class="lov-design-action">Cancel</span><span class="lov-design-action primary">Save changes</span></span></div></div></section>`;
}

function simplifiedWorkflowMarkup(frameWidth) {
  const width = Math.max(320, Math.min(1920, Number(frameWidth) || 1280));
  return `<section class="wf-design" style="--wf-design-width:${width}px" aria-label="Simplified Workflow Builder design preview"><header class="wf-design-header"><div><p class="wf-design-eyebrow">SCR-203 · WORKFLOW BUILDER</p><h3>Procurement review</h3><p>Configure project routing and required documents.</p></div><div class="wf-design-actions"><span class="wf-design-button">Save draft</span><span class="wf-design-button">Validate</span><span class="wf-design-button primary">Simulate and continue</span></div></header><div class="wf-design-layout"><aside class="wf-design-panel"><h4>Document Core</h4><div class="wf-design-search">⌕ <span>Search documents</span></div><article class="wf-design-document"><span aria-hidden="true">▤</span><div><strong>Purchase request</strong><small>Published · v1</small></div></article><h4>Flow elements</h4><div class="wf-design-tools"><span>◇ <small>Condition</small></span><span>↘ <small>Junction</small></span><span>■ <small>End</small></span></div></aside><main class="wf-design-board"><div class="wf-design-tabs"><span class="selected">Diagram</span><span>Table</span><span class="wf-design-board-hint">Project-based workflow</span></div><div class="wf-design-flow" aria-label="Example project workflow"><article class="wf-design-node start"><small>START</small><strong>Project submitted</strong></article><span class="wf-design-down" aria-hidden="true">↓</span><article class="wf-design-node"><small>DOCUMENT STEP</small><strong>Review request</strong><span>Purchase request · v1 · Required</span></article><span class="wf-design-down" aria-hidden="true">↓</span><article class="wf-design-node condition"><small>CONDITION</small><strong>Budget threshold</strong></article><div class="wf-design-routes"><article class="wf-design-route"><span>AND · Budget ≤ 100,000</span><article class="wf-design-node"><small>DOCUMENT STEP</small><strong>Standard review</strong><span>One required Document Item</span></article><span class="wf-design-down" aria-hidden="true">↓</span><article class="wf-design-node end"><small>END</small><strong>All documents complete</strong></article></article><article class="wf-design-route"><span>Otherwise</span><article class="wf-design-node"><small>DOCUMENT STEP</small><strong>Extended review</strong><span>One required Document Item</span></article><span class="wf-design-down" aria-hidden="true">↓</span><article class="wf-design-node end"><small>END</small><strong>All documents complete</strong></article></article></div></div></main><aside class="wf-design-panel wf-design-inspector"><h4>Workflow start</h4><div class="wf-design-property"><small>Workflow type</small><strong>Project-based</strong></div><div class="wf-design-property"><small>Start rule</small><strong>Configured in SCR-202</strong></div><p>Combine route conditions with AND or OR. A missing value stops with an error. Each document uses its Document Core Approver Flow by default or an optional published override. Otherwise is the only fallback; Parallel joins wait for all branches.</p></aside></div></section>`;
}

function htmlDraftMarkup(id, state, role) {
  const loading = state === 'Loading';
  const error = state === 'Error';
  const empty = state === 'Empty';
  const readonly = state === 'Read-only';
  const filled = state === 'Filled';
  const noAccess = role === 'No access (preview)';
  const canEditDocument = role === 'Document Owner / Editor / Submitter';
  const canApproveDocument = role === 'Approver';
  const button = (label, primary = false) => `<span class="draft-button${primary ? ' primary' : ''}">${label}</span>`;
  const banner = error && id !== 'SCR-000' ? `<div class="draft-alert" role="status"><span>${id === 'SCR-992' ? 'This recovery link is invalid or expired.' : 'We could not load this information.'}</span>${button(id === 'SCR-992' ? 'Request a new link' : 'Try again')}</div>` : '';
  const skeleton = '<div class="draft-skeleton" aria-label="Loading"><i></i><i></i><i></i></div>';
  const begin = (title, description, actions = '') => `<header class="draft-heading"><div><p class="draft-eyebrow">${id} · ${escapeHtml(screenList.find(screen => screen.id === id)?.group || '')}</p><h3>${title}</h3><p>${description}</p></div>${actions}</header>`;
  const field = (label, value = '', type = 'text') => `<label class="draft-field">${label}<input type="${type}" value="${value}" ${readonly || id === 'SCR-100' && !canEditDocument ? 'disabled' : ''}></label>`;
  const tableEmpty = message => `<div class="draft-empty"><strong>${message}</strong><span>Change your search or filters to see available items.</span></div>`;
  let content = '';

  if (id === 'SCR-000') {
    content = `<div class="draft-auth"><div class="draft-brand">e-Doc</div><div class="draft-auth-card"><span class="draft-symbol">!</span><h3>${error ? 'Access unavailable' : 'We could not open that page'}</h3><p>Your access may have changed or this page is unavailable. Sign in to continue.</p>${button('Back to sign in', true)}</div></div>`;
  } else if (id === 'SCR-004') {
    content = `<div class="draft-auth"><div class="draft-brand">e-Doc</div><div class="draft-auth-card">${begin('Forgot your password?','Enter your work email to request a password recovery link.')}${banner}${loading ? skeleton : `${field('Email address',filled?'alex.morgan@example.com':'','email')}<small class="draft-helper">If an eligible account exists, we will send a one-time recovery link.</small>${button('Send recovery link',true)}`}</div></div>`;
  } else if (id === 'SCR-991.5') {
    content = `<div class="draft-auth"><div class="draft-brand">e-Doc</div><div class="draft-auth-card"><span class="draft-success">✓</span><h3>Setup complete</h3><p>Your workspace is ready. The first administrator account and email provider have been verified.</p><div class="draft-summary"><span>Setup status</span><strong>Complete</strong><span>Email provider</span><strong>Verified</strong></div>${button('Continue to sign in',true)}</div></div>`;
  } else if (id === 'SCR-992') {
    content = `<div class="draft-auth"><div class="draft-brand">e-Doc</div><div class="draft-auth-card"><span class="draft-symbol">${error?'!':'✓'}</span><h3>${error?'Recovery link unavailable':'Recovery link verified'}</h3><p>${error?'Request a new recovery link, then open it from your email.':'Continue to set a new password. Your current password remains active until the reset succeeds.'}</p>${button(error?'Request a new link':'Continue to password setup',true)}</div></div>`;
  } else if (id === 'SCR-900') {
    const canManageSettings = ['System Administrator','Business Administrator','Business Administrator / System Administrator'].includes(role);
    content = `${begin('Settings','Open an administration area available to your account.')} ${banner}${loading?skeleton:empty || noAccess || !canManageSettings?'<div class="draft-empty"><strong>No settings are available</strong><span>No administration areas are available for this role.</span></div>':readonly?'<div class="draft-empty"><strong>Settings are read-only</strong><span>Changes are unavailable for this role.</span></div>':`<div class="draft-setting-grid">${[['Users','Manage internal accounts and access'],['Departments','Manage departments and membership'],['Roles','Manage roles and allowed actions'],['Delegation','Manage temporary task delegation'],['Reference values','Manage reusable form values']].map(([title,desc])=>`<article class="draft-setting-card"><span class="draft-setting-icon" aria-hidden="true">${title.slice(0,1)}</span><div><strong>${title}</strong><p>${desc}</p></div><span class="draft-chevron" aria-hidden="true">›</span></article>`).join('')}</div>`}`;
  } else if (id === 'SCR-100') {
    if (noAccess) {
      content = '<div class="draft-empty"><strong>Access denied</strong><span>This role cannot view the selected document.</span></div>';
    } else {
      const actions = readonly ? '' : canEditDocument ? `<div class="draft-actions">${button('Save draft')}${button('Submit',true)}</div>` : canApproveDocument ? `<div class="draft-actions">${button('Return')}${button('Approve',true)}</div>` : '';
      content = `${begin('Purchase request','DOC-2026-014 · Project PRJ-2026-014', '<span class="draft-status">In Review</span>')}${banner}${loading?skeleton:`<div class="draft-summary draft-doc-summary"><span>Current approval step</span><strong>Procurement Manager</strong><span>Document status</span><strong>In Review</strong></div><div class="draft-document-grid"><section class="draft-card"><h4>Document details</h4>${field('Request title','Office supplies for Q1')}${field('Department','Procurement')}${field('Amount','24,500 THB','text')}</section><section class="draft-card"><h4>Attachments</h4><div class="draft-file-row"><span aria-hidden="true">PDF</span><div><strong>Purchase specification.pdf</strong><small>Ready to view</small></div></div><div class="draft-history"><h4>Recent history</h4><p>Submitted by Alex Morgan · 14 Dec 2026</p><p>Assigned to Procurement Manager</p></div></section></div>${actions}`}`;
    }
  } else if (id === 'SCR-102') {
    content = noAccess ? '<div class="draft-empty"><strong>Access denied</strong><span>This role cannot search the document registry.</span></div>' : `${begin('Document Registry','Search documents you are permitted to view.',button('Open document'))}${banner}<div class="draft-filters">${field('Search','Number, name or project')}<label class="draft-field">Status<select><option>All statuses</option><option>In Review</option><option>Completed</option></select></label><label class="draft-field">Date range<select><option>Any date</option></select></label></div>${loading?skeleton:empty?tableEmpty('No documents found'):`<div class="draft-table-wrap"><table class="draft-table"><thead><tr><th>Document</th><th>Project</th><th>Owner</th><th>Status</th><th>Current step</th><th>Action</th></tr></thead><tbody><tr><td>DOC-2026-014<br><small>Purchase request</small></td><td>PRJ-2026-014</td><td>Alex Morgan</td><td><span class="draft-status">In Review</span></td><td>Procurement Manager</td><td><span class="draft-link">Open</span></td></tr><tr><td>DOC-2026-008<br><small>Supplier onboarding</small></td><td>PRJ-2026-009</td><td>Sam Lee</td><td><span class="draft-status complete">Completed</span></td><td>—</td><td><span class="draft-link">Open</span></td></tr></tbody></table></div>`}<div class="draft-pagination">Showing 1–2 of 2 <span>‹ &nbsp; 1 &nbsp; ›</span></div>`;
  } else if (id === 'SCR-999') {
    content = noAccess ? '<div class="draft-empty"><strong>Access denied</strong><span>Sign in with an active account to view notifications.</span></div>' : `${begin('Notifications','Updates about tasks and documents you can access.')}${banner}${loading?skeleton:empty?tableEmpty('You have no notifications'):`<div class="draft-notification-list">${[['Approval needed','Purchase request DOC-2026-014 is waiting for your review.','10 minutes ago','Open task'],['Document returned','Supplier onboarding needs an update.','Yesterday','Open document'],['Project update','PRJ-2026-014 has a new document.','12 Dec 2026','Open project']].map(([title,desc,time,link])=>`<article class="draft-notification"><span class="draft-notification-mark" aria-hidden="true"></span><div><strong>${title}</strong><p>${desc}</p><small>${time}</small></div><span class="draft-link">${link}</span></article>`).join('')}</div>`}`;
  }

  return `<section class="draft-page" aria-label="${escapeHtml(id)} Approved HTML wireframe"><header class="draft-appbar"><span class="draft-brand-small">e-Doc</span><span>Approved HTML · ${escapeHtml(state)}</span></header><div class="draft-body">${content}<p class="draft-reference-note">Pattern reference: ${escapeHtml(htmlDraftPatterns[id])}. Approved design uses the Figma Design System; this preview is not connected to Live data.</p></div></section>`;
}

function htmlDraftModalMarkup(id, modalId) {
  const modal = htmlDraftModals[id]?.find(item => item.id === modalId);
  if (!modal) return '';
  const field = modal.field ? `<label class="draft-field">${escapeHtml(modal.field)}<textarea rows="3"></textarea></label>` : '';
  const fields = (modal.fields || []).map(label => `<label class="draft-field">${escapeHtml(label)}<input type="text"></label>`).join('');
  return `<div class="draft-modal-layer"><section class="draft-modal" role="dialog" aria-modal="true" aria-labelledby="draft-modal-title"><header><div><p class="draft-eyebrow">${escapeHtml(modal.id)} · ${escapeHtml(modal.name)}</p><h3 id="draft-modal-title">${escapeHtml(modal.title)}</h3></div><span class="draft-modal-close" aria-hidden="true">×</span></header><p>${escapeHtml(modal.body)}</p>${field}${fields}<footer>${modal.secondary ? `<span class="draft-button">${escapeHtml(modal.secondary)}</span>` : ''}<span class="draft-button primary">${escapeHtml(modal.primary)}</span></footer></section></div>`;
}

function selectScreen(id, requestedSource, requestedState, requestedModal, requestedRole) {
  const screen = screenList.find(item => item.id === id) || screenList[0];
  const role = previewRoles.includes(requestedRole) ? requestedRole : screen.primaryRole || 'Not specified';
  const result = previewFor(screen, requestedSource, requestedState, requestedModal);
  const {asset, source, state, variants, sourceAssets} = result;
  const modal = result.modal || (htmlDraftModals[screen.id] || []).find(item => item.id === requestedModal)?.id || '';
  const isHtmlDraft = source === 'html-draft';
  const isSimplifiedLov = ['SCR-931', 'SCR-932'].includes(screen.id);
  const isSimplifiedWorkflow = screen.id === 'SCR-203';
  const modalVariants = variants.filter(item => /(?:^|,\s*)Modal=([^,]+)/.test(item.state));
  const modalOptions = [...new Set([...modalVariants.map(item => item.state.match(/(?:^|,\s*)Modal=([^,]+)/)?.[1]).filter(value => value && value !== 'Default'), ...(htmlDraftModals[screen.id] || []).map(item => item.id)])];
  const sourceOptions = [
    ...(htmlDraftPatterns[screen.id] ? [`<option value="html-draft" ${isHtmlDraft ? 'selected' : ''}>Approved HTML</option>`] : []),
    ...(htmlDraftPatterns[screen.id] && sourceAssets.length ? sourceAssets.map(item => `<option value="${item.nodeId}" ${String(item.nodeId) === source ? 'selected' : ''}>Figma Reference · ${escapeHtml(item.viewport === 'Desktop Map' ? 'Desktop Screen List' : item.viewport === 'MacBook Map' ? 'MacBook Screen List' : item.label || item.viewport)}</option>`) : []),
    ...(!htmlDraftPatterns[screen.id] ? sourceAssets.map(item => `<option value="${item.nodeId}" ${String(item.nodeId) === source ? 'selected' : ''}>Figma Reference · ${escapeHtml(item.viewport === 'Workspace Draft' ? `Workspace draft · ${item.label || item.screen}` : item.viewport === 'Desktop Map' ? 'Desktop Screen List' : 'MacBook Screen List')}</option>`) : []),
    ...(variants.length && !htmlDraftPatterns[screen.id] ? [`<option value="variants" ${source === 'variants' ? 'selected' : ''}>Figma Reference · Screen Variants</option>`] : [])
  ].join('');
  const stateOptions = isHtmlDraft ? htmlDraftStates[screen.id].map(value => `<option value="${value}" ${value === state ? 'selected' : ''}>${value}</option>`).join('') : variants.length ? variants.map(item => `<option value="${escapeHtml(item.state)}" ${item.state === state ? 'selected' : ''}>${escapeHtml(item.state)}</option>`).join('') : '<option value="Default">No named variants</option>';
  const modalControl = modalOptions.length ? `<label>Nested modal<select id="wireframe-modal"><option value="">No modal</option>${modalOptions.map(value => `<option value="${escapeHtml(value)}" ${value === modal ? 'selected' : ''}>${escapeHtml(htmlDraftModals[screen.id]?.find(item => item.id === value)?.name || value)}</option>`).join('')}</select></label>` : '';
  const roleControl = `<label>Role context<select id="wireframe-role">${previewRoles.map(value => `<option value="${escapeHtml(value)}" ${value === role ? 'selected' : ''}>${escapeHtml(value)}</option>`).join('')}</select></label>`;
  const conflictNote = screen.status === 'Draft conflict' ? '<p class="wireframe-note warning">This Figma draft contains content that conflicts with the PRD. It is shown for review and is not approved for implementation.</p>' : '';
  const img = asset ? `<img class="wireframe-image" src="figma-wireframes/${escapeHtml(asset.file)}" alt="${escapeHtml(`${screen.id} ${screen.name}, ${state}, ${asset.viewport}`)}">` : '';
  const missing = asset ? '' : '<div class="wireframe-empty"><strong>No current Figma frame</strong><span>Keep this screen as a tracked design gap until an approved frame is available.</span></div>';
  const screenContent = isHtmlDraft ? `${isSimplifiedLov ? simplifiedLovMarkup(screen.id, asset?.width) : isSimplifiedWorkflow ? simplifiedWorkflowMarkup(asset?.width) : htmlDraftMarkup(screen.id,state,role)}${htmlDraftModalMarkup(screen.id,modal)}` : `${img || missing}${htmlDraftModalMarkup(screen.id,modal)}`;
  const originalDraft = isHtmlDraft && (isSimplifiedLov || isSimplifiedWorkflow) && asset ? `<details class="wireframe-reference"><summary>Original Figma draft · reference only</summary><p class="wireframe-note warning">This exported draft is a reference. The HTML design above follows the simplified PRD scope.</p>${img}</details>` : '';
  const sourceDescription = `${isHtmlDraft ? `Approved HTML · pattern reference: ${escapeHtml(htmlDraftPatterns[screen.id])}${asset ? ` · original Figma export retained below` : ' · no matching local frame'}` : asset ? `Figma Reference · ${escapeHtml(asset.source)} · ${asset.width} × ${asset.height} px${source === 'variants' ? ` · ${escapeHtml(state)}` : ''}` : 'no current frame in the local Figma screen inventory.'}${modal && (htmlDraftModals[screen.id] || []).some(item => item.id === modal) ? ' · Approved HTML modal' : ''}`;
  const preview = document.querySelector('#screen-preview');
  preview.innerHTML = `<div class="wireframe-heading"><div><p class="eyebrow">${screen.id}${screen.status ? ` · ${escapeHtml(screen.status)}` : ''}</p><h2>${escapeHtml(screen.name)}</h2></div><a class="button" href="${figmaUrl('1075:30730')}" target="_blank" rel="noreferrer">Open Figma ↗</a></div><div class="wireframe-controls"><label>Design source<select id="wireframe-source">${sourceOptions || '<option value="">No frame available</option>'}</select></label><label>State<select id="wireframe-state" ${variants.length || isHtmlDraft ? '' : 'disabled'}>${stateOptions}</select></label>${modalControl}${roleControl}</div><p class="wireframe-source">Source: ${sourceDescription} · Role context: ${escapeHtml(role)}</p><div class="wireframe-canvas">${screenContent}</div>${originalDraft}${modal ? `<p class="wireframe-note">${(htmlDraftModals[screen.id] || []).some(item => item.id === modal) ? 'This Approved HTML modal uses the Figma Design System; the selected screen reference remains unchanged. ' : ''}The selected modal state is shown inside its parent screen.</p>` : ''}<p class="wireframe-note">Approved HTML role previews change visible actions only for roles with a source-backed permission context. Live data is unchanged.</p>${conflictNote}${isHtmlDraft || isSimplifiedLov ? '' : isSimplifiedWorkflow ? '<p class="wireframe-note">The diagram is the approved simplified HTML design.</p>' : '<p class="wireframe-note">The image is an exported Figma wireframe.</p>'}`;
  preview.querySelector('#wireframe-source')?.addEventListener('change', event => selectScreen(screen.id, event.currentTarget.value, 'Default', '', role));
  preview.querySelector('#wireframe-state')?.addEventListener('change', event => selectScreen(screen.id, source, event.currentTarget.value, '', role));
  preview.querySelector('#wireframe-role')?.addEventListener('change', event => selectScreen(screen.id, source, state, modal, event.currentTarget.value));
  preview.querySelector('#wireframe-modal')?.addEventListener('change', event => {
    const selected = event.currentTarget.value;
    if (htmlDraftModals[screen.id]?.some(item => item.id === selected) || !selected && isHtmlDraft) return selectScreen(screen.id, source, state, selected, role);
    const variant = modalVariants.find(item => item.state.match(/(?:^|,\s*)Modal=([^,]+)/)?.[1] === selected);
    const fallback = variants.find(item => item.state.match(/(?:^|,\s*)Modal=([^,]+)/)?.[1] === 'Default');
    selectScreen(screen.id, 'variants', (selected ? variant : fallback)?.state || 'Default', selected, role);
  });
  document.querySelectorAll('[data-screen-id]').forEach(button => {
    const selected = button.dataset.screenId === screen.id;
    button.setAttribute('aria-pressed', String(selected));
    button.classList.toggle('selected', selected);
  });
  setLocationState('design', {screen:screen.id,source,state,modal:modal && modal !== 'Default' ? modal : '',role});
}

function renderScreens() {
  const panel = document.querySelector('#design-panel');
  if (!panel.dataset.loaded) {
    panel.innerHTML = `<div class="content"><p class="eyebrow">E-DOC · SCREEN LIBRARY</p><div class="heading-row"><div><h1>Design</h1><p class="subtitle">Select a screen to inspect its Figma reference or maintained HTML wireframe.</p></div><a class="button" href="${figmaUrl('1075:30730')}" target="_blank" rel="noreferrer">Open Figma Design System ↗</a></div><label class="screen-search">Find a screen<input id="screen-search" type="search" placeholder="Search ID or name"></label><div class="site-design-layout"><div class="site-screen-grid">${screenList.map(screen => {const count=screenAssets(screen.id).length;return `<button class="site-screen-card" type="button" data-screen-id="${screen.id}" aria-pressed="false"><span>${screen.id}${screen.status ? ` · ${escapeHtml(screen.status)}` : ''}</span><strong>${escapeHtml(screen.name)}</strong><small>${htmlDraftPatterns[screen.id] ? 'Approved HTML · pattern references recorded' : count ? `${count} Figma frame${count===1?'':'s'} or variant${count===1?'':'s'}` : 'No current frame'}</small></button>`;}).join('')}</div><aside id="screen-preview" class="screen-preview" aria-live="polite"></aside></div><p class="site-design-note">Figma Reference shows an original export. Approved HTML shows the reviewed wireframe. Original Figma Reference exports remain available for comparison; future redesigns may be labeled HTML Draft until approved. Retired screens remain visible for traceability and stay out of active navigation.</p></div>`;
    panel.dataset.loaded = 'true';
    panel.querySelectorAll('[data-screen-id]').forEach(button => button.addEventListener('click', () => selectScreen(button.dataset.screenId)));
    panel.querySelector('#screen-search').addEventListener('input', event => {
      const query = event.currentTarget.value.trim().toLowerCase();
      panel.querySelectorAll('[data-screen-id]').forEach(button => {button.hidden = !button.textContent.toLowerCase().includes(query);});
    });
  }
  const params = new URLSearchParams(location.search);
  selectScreen(params.get('screen') || 'SCR-001', params.get('source'), params.get('state'), params.get('modal'), params.get('role'));
}

document.querySelectorAll('.site-tabs [role="tab"]').forEach((tab, index, tabs) => {
  tab.addEventListener('click', () => showTab(tab.dataset.mode));
  tab.addEventListener('keydown', event => {
    if (!['ArrowLeft', 'ArrowRight', 'Home', 'End'].includes(event.key)) return;
    event.preventDefault();
    const next = event.key === 'Home' ? 0 : event.key === 'End' ? tabs.length - 1 : (index + (event.key === 'ArrowRight' ? 1 : tabs.length - 1)) % tabs.length;
    tabs[next].focus();
    showTab(tabs[next].dataset.mode);
  });
});

showTab(new URLSearchParams(location.search).get('view') || 'live', false);
