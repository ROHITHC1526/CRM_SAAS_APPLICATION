/**
 * Leads Page Client Controller.
 * Manages database pagination grids, column sorting, debounced live queries,
 * checkboxes select queues, administrative team delegations, and REST CRUD modals.
 */

const leadsState = {
  page: 1,
  limit: 10,
  totalPages: 1,
  search: '',
  status: '',
  priority: '',
  source: '',
  sortBy: 'createdAt',
  sortOrder: 'desc',
  selectedIds: [],
  usersList: [], // Populated for Admin assignment dropdowns
};

document.addEventListener('DOMContentLoaded', async () => {
  // Initialize Shared Layout elements (Sidebar & Navbar)
  await loadComponents();
  
  const currentUser = JSON.parse(localStorage.getItem('crm_user'));
  
  // If user is Admin, enable assignee selectors & populate user list
  if (currentUser && currentUser.role === 'admin') {
    await fetchUsersList();
    
    const addAssignGroup = document.getElementById('add-lead-assign-group');
    const editAssignGroup = document.getElementById('edit-lead-assign-group');
    
    if (addAssignGroup) addAssignGroup.classList.remove('d-none');
    if (editAssignGroup) editAssignGroup.classList.remove('d-none');
  }

  // Check URL params for quick actions (e.g. from Dashboard quick link)
  const urlParams = new URLSearchParams(window.location.search);
  if (urlParams.get('openModal') === 'true') {
    const addModalEl = document.getElementById('modal-add-lead');
    if (addModalEl) {
      const modal = new bootstrap.Modal(addModalEl);
      modal.show();
    }
  }

  // Initial table fetch
  await fetchLeads();

  // ==========================================
  // 1. Debounced Live Search (300ms)
  // ==========================================
  const searchInput = document.getElementById('input-leads-search');
  let searchTimeout = null;
  if (searchInput) {
    searchInput.addEventListener('input', (e) => {
      clearTimeout(searchTimeout);
      searchTimeout = setTimeout(() => {
        leadsState.search = e.target.value.trim();
        leadsState.page = 1;
        leadsState.selectedIds = [];
        updateBulkActionsPanel();
        fetchLeads();
      }, 300);
    });
  }

  // ==========================================
  // 2. Select Filter Elements
  // ==========================================
  const statusFilter = document.getElementById('filter-lead-status');
  const priorityFilter = document.getElementById('filter-lead-priority');
  const sourceFilter = document.getElementById('filter-lead-source');
  const resetBtn = document.getElementById('btn-reset-filters');

  if (statusFilter) {
    statusFilter.addEventListener('change', (e) => {
      leadsState.status = e.target.value;
      leadsState.page = 1;
      fetchLeads();
    });
  }
  if (priorityFilter) {
    priorityFilter.addEventListener('change', (e) => {
      leadsState.priority = e.target.value;
      leadsState.page = 1;
      fetchLeads();
    });
  }
  if (sourceFilter) {
    sourceFilter.addEventListener('change', (e) => {
      leadsState.source = e.target.value;
      leadsState.page = 1;
      fetchLeads();
    });
  }
  if (resetBtn) {
    resetBtn.addEventListener('click', () => {
      if (statusFilter) statusFilter.value = '';
      if (priorityFilter) priorityFilter.value = '';
      if (sourceFilter) sourceFilter.value = '';
      if (searchInput) searchInput.value = '';
      
      leadsState.status = '';
      leadsState.priority = '';
      leadsState.source = '';
      leadsState.search = '';
      leadsState.page = 1;
      leadsState.selectedIds = [];
      
      updateBulkActionsPanel();
      Toast.info('Table filters reset.');
      fetchLeads();
    });
  }

  // ==========================================
  // 3. Sorting Headers Hooks
  // ==========================================
  const sortNameHeader = document.getElementById('th-sort-name');
  const sortValueHeader = document.getElementById('th-sort-value');
  const sortDateHeader = document.getElementById('th-sort-date');

  if (sortNameHeader) {
    sortNameHeader.addEventListener('click', () => toggleTableSort('name'));
  }
  if (sortValueHeader) {
    sortValueHeader.addEventListener('click', () => toggleTableSort('value'));
  }
  if (sortDateHeader) {
    sortDateHeader.addEventListener('click', () => toggleTableSort('createdAt'));
  }

  // ==========================================
  // 4. Bulk Checkboxes Operations
  // ==========================================
  const checkSelectAll = document.getElementById('check-select-all');
  if (checkSelectAll) {
    checkSelectAll.addEventListener('change', (e) => {
      const isChecked = e.target.checked;
      const rowCheckboxes = document.querySelectorAll('.check-row-select');
      
      leadsState.selectedIds = [];
      rowCheckboxes.forEach((checkbox) => {
        checkbox.checked = isChecked;
        if (isChecked) {
          leadsState.selectedIds.push(checkbox.getAttribute('data-id'));
        }
      });
      updateBulkActionsPanel();
    });
  }

  // Wire Bulk Delete Action (Admins only)
  const bulkDeleteBtn = document.getElementById('btn-bulk-delete');
  if (bulkDeleteBtn) {
    bulkDeleteBtn.addEventListener('click', async () => {
      if (leadsState.selectedIds.length === 0) return;
      if (currentUser.role !== 'admin') {
        Toast.warning('Bulk deletions are restricted to administrators.');
        return;
      }

      const confirmText = `Are you sure you want to delete ${leadsState.selectedIds.length} selected leads?`;
      if (confirm(confirmText)) {
        try {
          Toast.info('Executing bulk lead removals...');
          // Execute deletions in parallel using Promise.all
          await Promise.all(
            leadsState.selectedIds.map(id => api.delete(`/leads/${id}`))
          );
          
          Toast.success('Selected leads deleted successfully!');
          leadsState.selectedIds = [];
          if (checkSelectAll) checkSelectAll.checked = false;
          updateBulkActionsPanel();
          await fetchLeads();
        } catch (err) {
          Toast.error(err.message || 'Failed to complete bulk deletions.');
        }
      }
    });
  }

  // ==========================================
  // 5. Add Lead Form Submitting
  // ==========================================
  const addLeadForm = document.getElementById('form-add-lead');
  if (addLeadForm) {
    addLeadForm.addEventListener('submit', async (e) => {
      e.preventDefault();
      
      const nameInput = document.getElementById('add-lead-name');
      const emailInput = document.getElementById('add-lead-email');
      const phoneInput = document.getElementById('add-lead-phone');
      const companyInput = document.getElementById('add-lead-company');
      const websiteInput = document.getElementById('add-lead-website');
      const sourceSelect = document.getElementById('add-lead-source');
      const statusSelect = document.getElementById('add-lead-status');
      const prioritySelect = document.getElementById('add-lead-priority');
      const valueInput = document.getElementById('add-lead-value');
      const followupInput = document.getElementById('add-lead-followup');
      const tagsInput = document.getElementById('add-lead-tags');
      const assignedSelect = document.getElementById('add-lead-assigned');
      
      const submitBtn = document.getElementById('btn-add-lead-submit');

      // Validations
      if (!nameInput.value.trim() || !emailInput.value.trim()) {
        Toast.warning('Please fill in both Contact Name and Email fields.');
        return;
      }

      try {
        Loader.btnSubmitLoading(submitBtn, true, 'Create Lead');
        
        // Clean and prepare comma tags
        let parsedTags = [];
        if (tagsInput.value.trim()) {
          parsedTags = tagsInput.value.split(',').map(t => t.trim()).filter(Boolean);
        }

        const payload = {
          name: nameInput.value.trim(),
          email: emailInput.value.trim(),
          phone: phoneInput.value.trim(),
          company: companyInput.value.trim(),
          website: websiteInput.value.trim(),
          source: sourceSelect.value,
          status: statusSelect.value,
          priority: prioritySelect.value,
          value: Number(valueInput.value) || 0,
          tags: parsedTags,
        };

        if (followupInput.value) {
          payload.followUpDate = followupInput.value;
        }

        // Only attach assigned to if Admin user delegates it
        if (currentUser.role === 'admin' && assignedSelect.value) {
          payload.assignedTo = assignedSelect.value;
        }

        await api.post('/leads', payload);
        Toast.success('New client lead registered successfully!');
        
        // Reset and hide
        addLeadForm.reset();
        bootstrap.Modal.getInstance(document.getElementById('modal-add-lead')).hide();
        
        await fetchLeads();
      } catch (err) {
        Toast.error(err.message || 'Failed to register client lead.');
      } finally {
        Loader.btnSubmitLoading(submitBtn, false, 'Create Lead');
      }
    });
  }

  // ==========================================
  // 6. Edit Lead Form Submitting
  // ==========================================
  const editLeadForm = document.getElementById('form-edit-lead');
  if (editLeadForm) {
    editLeadForm.addEventListener('submit', async (e) => {
      e.preventDefault();
      
      const id = document.getElementById('edit-lead-id').value;
      const nameInput = document.getElementById('edit-lead-name');
      const emailInput = document.getElementById('edit-lead-email');
      const phoneInput = document.getElementById('edit-lead-phone');
      const companyInput = document.getElementById('edit-lead-company');
      const websiteInput = document.getElementById('edit-lead-website');
      const sourceSelect = document.getElementById('edit-lead-source');
      const statusSelect = document.getElementById('edit-lead-status');
      const prioritySelect = document.getElementById('edit-lead-priority');
      const valueInput = document.getElementById('edit-lead-value');
      const followupInput = document.getElementById('edit-lead-followup');
      const tagsInput = document.getElementById('edit-lead-tags');
      const assignedSelect = document.getElementById('edit-lead-assigned');
      
      const submitBtn = document.getElementById('btn-edit-lead-submit');

      try {
        Loader.btnSubmitLoading(submitBtn, true, 'Save Changes');
        
        let parsedTags = [];
        if (tagsInput.value.trim()) {
          parsedTags = tagsInput.value.split(',').map(t => t.trim()).filter(Boolean);
        }

        const payload = {
          name: nameInput.value.trim(),
          email: emailInput.value.trim(),
          phone: phoneInput.value.trim(),
          company: companyInput.value.trim(),
          website: websiteInput.value.trim(),
          source: sourceSelect.value,
          status: statusSelect.value,
          priority: prioritySelect.value,
          value: Number(valueInput.value) || 0,
          tags: parsedTags,
        };

        if (followupInput.value) {
          payload.followUpDate = followupInput.value;
        } else {
          payload.followUpDate = null;
        }

        if (currentUser.role === 'admin') {
          payload.assignedTo = assignedSelect.value || null;
        }

        await api.put(`/leads/${id}`, payload);
        Toast.success('Client lead details modified successfully!');
        
        bootstrap.Modal.getInstance(document.getElementById('modal-edit-lead')).hide();
        await fetchLeads();
      } catch (err) {
        Toast.error(err.message || 'Failed to save client modifications.');
      } finally {
        Loader.btnSubmitLoading(submitBtn, false, 'Save Changes');
      }
    });
  }

  // ==========================================
  // 7. Delete Single Lead Confirmation Action
  // ==========================================
  const deleteBtn = document.getElementById('btn-confirm-delete');
  if (deleteBtn) {
    deleteBtn.addEventListener('click', async () => {
      const id = document.getElementById('delete-lead-id').value;
      try {
        await api.delete(`/leads/${id}`);
        Toast.success('Client lead deleted permanently.');
        bootstrap.Modal.getInstance(document.getElementById('modal-delete-lead')).hide();
        await fetchLeads();
      } catch (err) {
        Toast.error(err.message || 'Failed to delete client lead.');
      }
    });
  }
});

/**
 * Loads Leads records inside Paginated Table Grid
 */
async function fetchLeads() {
  Loader.tableSkeleton('leads-table-tbody', 10);
  
  try {
    // Build query strings
    const query = new URLSearchParams({
      page: leadsState.page,
      limit: leadsState.limit,
      sortBy: leadsState.sortBy,
      sortOrder: leadsState.sortOrder,
    });
    
    if (leadsState.search) query.append('search', leadsState.search);
    if (leadsState.status) query.append('status', leadsState.status);
    if (leadsState.priority) query.append('priority', leadsState.priority);
    if (leadsState.source) query.append('source', leadsState.source);

    const res = await api.get(`/leads?${query.toString()}`);
    leadsState.totalPages = res.pagination.totalPages;
    
    renderTableRows(res.data);
    renderPaginationInfo(res.pagination);
    
  } catch (err) {
    Toast.error('Connection timeout fetching leads pipeline.');
  }
}

/**
 * Builds table rows DOM structures
 */
function renderTableRows(leads) {
  const tbody = document.getElementById('leads-table-tbody');
  const currentUser = JSON.parse(localStorage.getItem('crm_user'));
  if (!tbody) return;

  if (!leads || leads.length === 0) {
    tbody.innerHTML = `<tr><td colspan="10" class="text-center py-5 text-secondary">No matching client leads records in database.</td></tr>`;
    return;
  }

  tbody.innerHTML = '';
  
  leads.forEach((lead) => {
    const tr = document.createElement('tr');
    tr.style.cursor = 'pointer';
    
    // Checkbox selected condition check
    const isChecked = leadsState.selectedIds.includes(lead._id);
    
    // Deal value currency formats
    const currency = Formatter.currency(lead.value);
    
    // Date formats
    const createdDate = Formatter.date(lead.createdAt);

    // Assignee initials
    let assigneeName = 'Unassigned';
    let avatarMarkup = `<div class="avatar-circle bg-secondary text-white" style="width: 28px; height: 28px; font-size: 10px; font-weight:700; border-radius:50%; display:inline-flex; align-items:center; justify-content:center;">--</div>`;
    
    if (lead.assignedTo) {
      assigneeName = lead.assignedTo.name;
      const initials = Formatter.initials(lead.assignedTo.name);
      if (lead.assignedTo.avatar) {
        avatarMarkup = `<img src="${lead.assignedTo.avatar}" alt="Avatar" style="width: 28px; height: 28px; border-radius: 50%; object-fit: cover;">`;
      } else {
        avatarMarkup = `<div class="avatar-circle" style="width: 28px; height: 28px; font-size: 10px; font-weight:700; background: var(--color-accent); color: #FFFFFF; border-radius:50%; display:inline-flex; align-items:center; justify-content:center;">${initials}</div>`;
      }
    }

    // Role-based actions gate check
    let actionsMarkup = `
      <div class="d-flex align-items-center justify-content-center gap-1">
        <button class="btn-icon-tertiary btn-edit-trigger" data-id="${lead._id}" title="Edit"><i class="fa-solid fa-pencil"></i></button>
      </div>
    `;
    
    if (currentUser && currentUser.role === 'admin') {
      actionsMarkup = `
        <div class="d-flex align-items-center justify-content-center gap-1">
          <button class="btn-icon-tertiary btn-edit-trigger" data-id="${lead._id}" title="Edit"><i class="fa-solid fa-pencil"></i></button>
          <button class="btn-icon-tertiary text-danger btn-delete-trigger" data-id="${lead._id}" title="Delete" style="color:var(--color-danger)!important;"><i class="fa-solid fa-trash-can"></i></button>
        </div>
      `;
    }

    tr.innerHTML = `
      <td class="text-center check-cell" style="cursor: default;">
        <input class="form-check-input check-row-select" type="checkbox" data-id="${lead._id}" ${isChecked ? 'checked' : ''} style="border-radius: 4px;">
      </td>
      <td class="fw-bold text-dark font-weight-bold lead-row-click" data-id="${lead._id}">${lead.name}</td>
      <td class="lead-row-click" data-id="${lead._id}">${lead.company || '—'}</td>
      <td class="fw-bold lead-row-click" data-id="${lead._id}">${currency}</td>
      <td class="lead-row-click" data-id="${lead._id}">
        <span class="badge-status badge-status-${lead.status.toLowerCase()}">${lead.status}</span>
      </td>
      <td class="lead-row-click" data-id="${lead._id}">
        <span class="badge-priority badge-priority-${lead.priority.toLowerCase()}">${lead.priority}</span>
      </td>
      <td class="text-secondary lead-row-click" data-id="${lead._id}">${lead.source || '—'}</td>
      <td class="lead-row-click" data-id="${lead._id}">
        <div class="d-flex align-items-center gap-2" title="${assigneeName}">
          ${avatarMarkup}
          <span style="font-size: 13px;" class="d-none d-xl-inline">${assigneeName}</span>
        </div>
      </td>
      <td class="text-secondary lead-row-click" data-id="${lead._id}">${createdDate}</td>
      <td class="text-center check-cell" style="cursor: default;">${actionsMarkup}</td>
    `;

    // Row Click redirection to Detail Page
    tr.querySelectorAll('.lead-row-click').forEach((td) => {
      td.addEventListener('click', () => {
        window.location.href = `/pages/lead-detail.html?id=${lead._id}`;
      });
    });

    // Checkbox toggle clicks
    const cb = tr.querySelector('.check-row-select');
    cb.addEventListener('change', (e) => {
      const id = cb.getAttribute('data-id');
      if (e.target.checked) {
        leadsState.selectedIds.push(id);
      } else {
        leadsState.selectedIds = leadsState.selectedIds.filter(item => item !== id);
      }
      updateBulkActionsPanel();
    });

    // Edit Trigger click
    tr.querySelector('.btn-edit-trigger').addEventListener('click', (e) => {
      e.stopPropagation();
      openEditModal(lead._id);
    });

    // Delete Trigger click
    const delTrigger = tr.querySelector('.btn-delete-trigger');
    if (delTrigger) {
      delTrigger.addEventListener('click', (e) => {
        e.stopPropagation();
        openDeleteModal(lead._id);
      });
    }

    tbody.appendChild(tr);
  });
}

/**
 * Toggles column header sorting active keys
 */
function toggleTableSort(sortBy) {
  if (leadsState.sortBy === sortBy) {
    leadsState.sortOrder = leadsState.sortOrder === 'asc' ? 'desc' : 'asc';
  } else {
    leadsState.sortBy = sortBy;
    leadsState.sortOrder = 'desc';
  }
  
  // Reset active classes icons on table headers
  const headers = ['th-sort-name', 'th-sort-value', 'th-sort-date'];
  headers.forEach((h) => {
    const el = document.getElementById(h);
    if (!el) return;
    const icon = el.querySelector('i');
    
    if (h.includes(sortBy)) {
      icon.className = leadsState.sortOrder === 'asc' ? 'fa-solid fa-sort-up text-primary' : 'fa-solid fa-sort-down text-primary';
    } else {
      icon.className = 'fa-solid fa-sort text-secondary';
    }
  });

  fetchLeads();
}

/**
 * Handles toggling dynamic alert bar for bulk options
 */
function updateBulkActionsPanel() {
  const panel = document.getElementById('bulk-actions-panel');
  const countSpan = document.getElementById('bulk-selected-count');
  
  if (!panel || !countSpan) return;

  if (leadsState.selectedIds.length > 0) {
    panel.classList.remove('d-none');
    panel.classList.add('d-flex');
    countSpan.textContent = leadsState.selectedIds.length;
  } else {
    panel.classList.remove('d-flex');
    panel.classList.add('d-none');
    
    const checkSelectAll = document.getElementById('check-select-all');
    if (checkSelectAll) checkSelectAll.checked = false;
  }
}

/**
 * Populates pagination indices
 */
function renderPaginationInfo(pagination) {
  const infoSpan = document.getElementById('leads-pagination-info');
  const list = document.getElementById('leads-pagination-list');
  
  if (!infoSpan || !list) return;

  const startVal = (leadsState.page - 1) * leadsState.limit + 1;
  const endVal = Math.min(leadsState.page * leadsState.limit, pagination.totalLeads);
  
  infoSpan.textContent = pagination.totalLeads > 0 ? `${startVal}-${endVal} of ${pagination.totalLeads}` : '0 of 0';

  // Build Pagination pills
  list.innerHTML = '';

  // Previous page arrow
  const prevLi = document.createElement('li');
  prevLi.className = `page-item ${leadsState.page === 1 ? 'disabled' : ''}`;
  prevLi.innerHTML = `<a class="page-link py-2 border-0" href="#" style="border-radius: 6px;"><i class="fa-solid fa-chevron-left"></i></a>`;
  if (leadsState.page > 1) {
    prevLi.addEventListener('click', (e) => {
      e.preventDefault();
      leadsState.page -= 1;
      fetchLeads();
    });
  }
  list.appendChild(prevLi);

  // Number pills (Limit max 5 visible items with dot spacers)
  for (let i = 1; i <= pagination.totalPages; i++) {
    if (
      i === 1 || 
      i === pagination.totalPages || 
      (i >= leadsState.page - 1 && i <= leadsState.page + 1)
    ) {
      const pageLi = document.createElement('li');
      pageLi.className = `page-item ${leadsState.page === i ? 'active' : ''}`;
      pageLi.innerHTML = `<a class="page-link py-2 px-3 border-0" href="#" style="border-radius: 6px; font-weight:600;">${i}</a>`;
      
      pageLi.addEventListener('click', (e) => {
        e.preventDefault();
        leadsState.page = i;
        fetchLeads();
      });
      list.appendChild(pageLi);
    } else if (
      i === leadsState.page - 2 || 
      i === leadsState.page + 2
    ) {
      const dotLi = document.createElement('li');
      dotLi.className = 'page-item disabled';
      dotLi.innerHTML = `<span class="page-link py-2 border-0 bg-transparent">...</span>`;
      list.appendChild(dotLi);
    }
  }

  // Next page arrow
  const nextLi = document.createElement('li');
  nextLi.className = `page-item ${leadsState.page === pagination.totalPages || pagination.totalPages === 0 ? 'disabled' : ''}`;
  nextLi.innerHTML = `<a class="page-link py-2 border-0" href="#" style="border-radius: 6px;"><i class="fa-solid fa-chevron-right"></i></a>`;
  if (leadsState.page < pagination.totalPages) {
    nextLi.addEventListener('click', (e) => {
      e.preventDefault();
      leadsState.page += 1;
      fetchLeads();
    });
  }
  list.appendChild(nextLi);
}

/**
 * Admin helper fetching system user list for assignment dropdowns
 */
async function fetchUsersList() {
  try {
    const res = await api.get('/users');
    leadsState.usersList = res.data;
    
    // Build select dropdown HTML
    const optionsMarkup = `
      <option value="">Unassigned</option>
      ${leadsState.usersList
        .filter((u) => u.isActive)
        .map((u) => `<option value="${u._id}">${u.name} (${u.department || 'No Dept'})</option>`)
        .join('')}
    `;

    const addSelect = document.getElementById('add-lead-assigned');
    const editSelect = document.getElementById('edit-lead-assigned');
    
    if (addSelect) addSelect.innerHTML = optionsMarkup;
    if (editSelect) editSelect.innerHTML = optionsMarkup;

  } catch (err) {
    console.error('Failed to retrieve user lists for assignment delegation:', err);
  }
}

/**
 * Pre-populates lead information inside the edit modal
 */
async function openEditModal(leadId) {
  try {
    Loader.show();
    const res = await api.get(`/leads/${leadId}`);
    const lead = res.data;

    document.getElementById('edit-lead-id').value = lead._id;
    document.getElementById('edit-lead-name').value = lead.name;
    document.getElementById('edit-lead-email').value = lead.email;
    document.getElementById('edit-lead-phone').value = lead.phone || '';
    document.getElementById('edit-lead-company').value = lead.company || '';
    document.getElementById('edit-lead-website').value = lead.website || '';
    document.getElementById('edit-lead-source').value = lead.source || 'Other';
    document.getElementById('edit-lead-status').value = lead.status || 'New';
    document.getElementById('edit-lead-priority').value = lead.priority || 'Medium';
    document.getElementById('edit-lead-value').value = lead.value || 0;
    document.getElementById('edit-lead-tags').value = lead.tags ? lead.tags.join(', ') : '';

    if (lead.followUpDate) {
      document.getElementById('edit-lead-followup').value = lead.followUpDate.split('T')[0];
    } else {
      document.getElementById('edit-lead-followup').value = '';
    }

    // Populate assigned selector if admin
    const editSelect = document.getElementById('edit-lead-assigned');
    if (editSelect) {
      editSelect.value = lead.assignedTo ? lead.assignedTo._id : '';
    }

    Loader.hide();
    const editModal = new bootstrap.Modal(document.getElementById('modal-edit-lead'));
    editModal.show();

  } catch (err) {
    Loader.hide();
    Toast.error('Failed to fetch lead details.');
  }
}

/**
 * Populates single lead delete confirmation ID keys
 */
function openDeleteModal(leadId) {
  document.getElementById('delete-lead-id').value = leadId;
  const deleteModal = new bootstrap.Modal(document.getElementById('modal-delete-lead'));
  deleteModal.show();
}
