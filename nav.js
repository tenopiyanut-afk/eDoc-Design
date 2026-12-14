const navMenus = {
  approver: { title: 'APPROVER', items: ['Approver Flow Management', 'Delegation Management'] },
  setting: { title: 'SETTING', items: ['Settings', 'User Management', 'Department Management', 'Role Management', 'Delegation Management', 'LOV Management'] }
};
const drawer = document.querySelector('#nav-drawer');
const railButtons = [...document.querySelectorAll('.rail-item')];
function closeNavDrawer() {
  drawer.hidden = true;
  railButtons.forEach(button => { button.classList.remove('expanded'); if (button.hasAttribute('aria-expanded')) button.setAttribute('aria-expanded','false'); });
}
function openNavDrawer(key) {
  const menu = navMenus[key];
  if (!drawer.hidden && drawer.dataset.menu === key) { closeNavDrawer(); return; }
  closeNavDrawer();
  drawer.dataset.menu = key;
  document.querySelector('#drawer-title').textContent = menu.title;
  document.querySelector('#drawer-links').replaceChildren(...menu.items.map(label => {
    const button = document.createElement('button');
    button.className = 'drawer-link';
    button.textContent = label;
    button.addEventListener('click', () => {
      if (key === 'approver' && label === 'Approver Flow Management') {
        closeNavDrawer();
        setCurrentModule('approver', 'Approver Flow Management');
        renderApproverCatalog();
        return;
      }
      toast(`${label} is not available in this mockup.`);
    });
    return button;
  }));
  const trigger = document.querySelector(`[data-nav="${key}"]`);
  trigger.classList.add('expanded');
  trigger.setAttribute('aria-expanded','true');
  drawer.hidden = false;
}
railButtons.forEach(button => button.addEventListener('click', () => {
  const key = button.dataset.nav;
  if (navMenus[key]) { openNavDrawer(key); return; }
  closeNavDrawer();
  if (key === 'document') { setCurrentModule('document', 'Document Core'); renderList(); return; }
  if (key === 'workflow') { setCurrentModule('workflow', 'Workflow Management'); renderWorkflowCatalog(); return; }
  toast(`${button.getAttribute('aria-label')} is not available in this mockup.`);
}));
document.querySelector('.drawer-back').addEventListener('click', closeNavDrawer);
document.querySelector('.rail-exit').addEventListener('click', () => toast('Sign out is not available in this mockup.'));
document.addEventListener('keydown', event => { if (event.key === 'Escape' && !drawer.hidden) { const trigger = document.querySelector(`[data-nav="${drawer.dataset.menu}"]`); closeNavDrawer(); trigger?.focus(); } });

function setCurrentModule(key, label) {
  railButtons.forEach(button => {
    button.classList.toggle('current', button.dataset.nav === key);
    if (button.dataset.nav === key) button.setAttribute('aria-current', 'page');
    else button.removeAttribute('aria-current');
  });
  document.querySelector('.crumb').innerHTML = `Configuration <span>/</span> <strong>${label}</strong>`;
}
