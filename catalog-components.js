window.CatalogComponents = (() => {
  const escapeHtml = value => String(value ?? '').replace(/[&<>"']/g, char => ({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[char]));

  function pageHeader({title, subtitle, action = ''}) {
    return `<header class="wf-page-heading"><div><h1>${escapeHtml(title)}</h1><p class="wf-subtitle">${escapeHtml(subtitle)}</p></div>${action}</header>`;
  }

  function toolbar({tabs, selected, filterAttribute, tabLabel, searchId, searchLabel, placeholder, value = ''}) {
    return `<div class="wf-catalog-toolbar"><div class="wf-tabs" role="tablist" aria-label="${escapeHtml(tabLabel)}">${tabs.map(tab => `<button role="tab" aria-selected="${tab.label === selected}" class="${tab.label === selected ? 'selected' : ''}" data-${escapeHtml(filterAttribute)}="${escapeHtml(tab.label)}">${escapeHtml(tab.label)}<span>${escapeHtml(tab.count)}</span></button>`).join('')}</div><label class="wf-search"><span aria-hidden="true">⌕</span><input id="${escapeHtml(searchId)}" type="search" aria-label="${escapeHtml(searchLabel)}" placeholder="${escapeHtml(placeholder)}" value="${escapeHtml(value)}"></label></div>`;
  }

  function table({columns, rows, emptyMessage, tableClass = ''}) {
    const headers = columns.map(column => `<th${column.scope ? ` scope="${escapeHtml(column.scope)}"` : ''}>${column.html}</th>`).join('');
    const body = rows || `<tr><td class="wf-empty" colspan="${columns.length}">${escapeHtml(emptyMessage)}</td></tr>`;
    return `<div class="table-wrap"><table class="wf-catalog-table ${escapeHtml(tableClass)}"><thead><tr>${headers}</tr></thead><tbody>${body}</tbody></table></div>`;
  }

  function catalogPanel({title, description, resultCount, columns, rows, emptyMessage, tableClass = '', footer = '', extraClass = ''}) {
    return `<section class="panel wf-catalog-panel ${escapeHtml(extraClass)}"><div class="panel-head"><div><h2>${escapeHtml(title)}</h2><p class="panel-sub">${escapeHtml(description)}</p></div><span class="wf-result-count">${escapeHtml(resultCount)} results</span></div>${table({columns, rows, emptyMessage, tableClass})}${footer}</section>`;
  }

  function pagination({total, itemLabel = 'items', rangeStart, rangeEnd, page, pageCount, pageSize, pageSizes = [10, 25, 50, 100], selectId, selectLabel, pageAttribute, previousId = '', nextId = '', extraClass = ''}) {
    const pages = Array.from({length: pageCount}, (_, index) => index + 1).filter(number => pageCount <= 7 || number === 1 || number === pageCount || Math.abs(number - page) <= 1);
    const buttons = pages.map((number, index) => `${index && number - pages[index - 1] > 1 ? '<span class="wf-page-ellipsis">…</span>' : ''}<button class="button wf-page-button ${number === page ? 'selected' : ''}" data-${escapeHtml(pageAttribute)}="${number}" ${number === page ? 'aria-current="page"' : ''}>${number}</button>`).join('');
    const previousAttribute = `data-${escapeHtml(pageAttribute)}="${Math.max(1, page - 1)}"`;
    const nextAttribute = `data-${escapeHtml(pageAttribute)}="${Math.min(pageCount, page + 1)}"`;
    return `<div class="wf-table-footer ${escapeHtml(extraClass)}"><span>Showing ${rangeStart}–${rangeEnd} of ${total} ${escapeHtml(itemLabel)}</span><div class="wf-pagination-controls" role="navigation" aria-label="Catalog pagination"><label for="${escapeHtml(selectId)}">Per page</label><select id="${escapeHtml(selectId)}" aria-label="${escapeHtml(selectLabel)}">${pageSizes.map(size => `<option value="${size}" ${size === pageSize ? 'selected' : ''}>${size}</option>`).join('')}</select><button class="button wf-page-button" ${previousId ? `id="${escapeHtml(previousId)}"` : previousAttribute} aria-label="Previous page" ${page === 1 ? 'disabled' : ''}>‹</button>${buttons}<button class="button wf-page-button" ${nextId ? `id="${escapeHtml(nextId)}"` : nextAttribute} aria-label="Next page" ${page === pageCount ? 'disabled' : ''}>›</button></div></div>`;
  }

  function statusBadge(status) {
    const tone = status === 'Active' ? 'active' : status === 'Draft' ? 'draft' : 'inactive';
    return `<span class="wf-status ${tone}"><i></i>${escapeHtml(status)}</span>`;
  }

  return {pageHeader, toolbar, table, catalogPanel, pagination, statusBadge};
})();
