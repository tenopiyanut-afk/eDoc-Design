/* Shared progress stepper for Workflow and Document Core authoring flows. */
function renderProcessStepper(steps, active, label = "Progress") {
  const escape = value => String(value ?? "").replace(/[&<>"']/g, char => ({"&":"&amp;","<":"&lt;",">":"&gt;",'"':"&quot;","'":"&#39;"}[char]));
  return `<nav class="wf-stepper shared-stepper" aria-label="${escape(label)}">${steps.map((item,index)=>{
    const number=index+1,state=number===active?"active":number<active?"done":"";
    return `<div class="wf-stepper-item ${state}" ${number===active?'aria-current="step"':""}><span class="wf-step-num">${number<active?"✓":number}</span><div><strong>${escape(item[0])}</strong><small>${escape(item[1])}</small></div></div>${index<steps.length-1?'<span class="wf-step-line" aria-hidden="true"></span>':""}`;
  }).join("")}</nav>`;
}
