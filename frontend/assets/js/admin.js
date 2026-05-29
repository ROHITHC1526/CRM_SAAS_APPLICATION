/**
 * Admin Panel Client Controller.
 * Manages directories of system users, alters permissions/roles/statuses,
 * queries and paginates system audit trails, and restricts self-destructive operations.
 */

const logsState = {
  page: 1,
  limit: 20,
  totalPages: 1,
  search: '',
  targetType: '',
};

document.addEventListener('DOMContentLoaded', async () => {
  // Initialize Shared Layout elements (Sidebar & Navbar)
  await loadComponents();
  
  const currentUser = JSON.parse(localStorage.getItem('crm_user'));
  if (!currentUser || currentUser.role !== 'admin') {
    Toast.error('Access restricted. Redirecting to your Dashboard overview.');
    setTimeout(() => window.location.href = '/pages/dashboard.html', 1500);
    return;
  }

  // Initial tab loading
  await fetchAdminUsers();

  // Tab changes listener to pull appropriate dataset
  const usersTabBtn = document.getElementById('tab-users-btn');
  const logsTabBtn = document.getElementById('tab-logs-btn');

  if (usersTabBtn) {
    usersTabBtn.addEventListener('click', async () => {
      await fetchAdminUsers();
    });
  }
  if (logsTabBtn) {
    logsTabBtn.addEventListener('click', async () => {
      await fetchAdminLogs();
    });
  }

  // ==========================================
  // 1. Audit Logs Filters
  // ==========================================
  const logsSearchInput = document.getElementById('input-logs-search');
  const logsTargetSelect = document.getElementById('filter-logs-target');
  const logsResetBtn = document.getElementById('btn-reset-logs-filters');

  let logsSearchTimeout = null;
  if (logsSearchInput) {
    logsSearchInput.addEventListener('input', (e) => {
      clearTimeout(logsSearchTimeout);
      logsSearchTimeout = setTimeout(() => {
        logsState.search = e.target.value.trim();
        logsState.page = 1;
        fetchAdminLogs();
      }, 300);
    });
  }

  if (logsTargetSelect) {
    logsTargetSelect.addEventListener('change', (e) => {
      logsState.targetType = e.target.value;
      logsState.page = 1;
      fetchAdminLogs();
    });
  }

  if (logsResetBtn) {
    logsResetBtn.addEventListener('click', () => {
      if (logsSearchInput) logsSearchInput.value = '';
      if (logsTargetSelect) logsTargetSelect.value = '';
      
      logsState.search = '';
      logsState.targetType = '';
      logsState.page = 1;
      
      Toast.info('Audit log filters reset.');
      fetchAdminLogs();
    });
  }

  // ==========================================
  // 2. Global Leads CSV Exporter
  // ==========================================
  const csvExportBtn = document.getElementById('btn-admin-export-leads');
  if (csvExportBtn) {
    csvExportBtn.addEventListener('click', async () => {
      try {
        Toast.info('Preparing spreadsheet export streams...');
        const csvData = await api.get('/leads/export/csv');
        
        const blob = new Blob([csvData], { type: 'text/csv;charset=utf-8;' });
        const url = URL.createObjectURL(blob);
        const link = document.createElement('a');
        
        link.href = url;
        link.setAttribute('download', `leads_complete_database_${new Date().toISOString().split('T')[0]}.csv`);
        document.body.appendChild(link);
        
        link.click();
        document.body.removeChild(link);
        Toast.success('Complete Leads CSV downloaded!');
      } catch (err) {
        Toast.error(err.message || 'Failed to download CRM database.');
      }
    });
  }

  // ==========================================
  // 3. User Deletion Confirmation
  // ==========================================
  const confirmDeleteUserBtn = document.getElementById('btn-confirm-delete-user');
  if (confirmDeleteUserBtn) {
    confirmDeleteUserBtn.addEventListener('click', async () => {
      const id = document.getElementById('delete-user-id').value;
      try {
        const res = await api.delete(`/users/${id}`);
        Toast.success(res.message || 'Agent deleted. Pipeline leads reassigned.');
        bootstrap.Modal.getInstance(document.getElementById('modal-delete-user')).hide();
        await fetchAdminUsers();
      } catch (err) {
        Toast.error(err.message || 'Failed to remove user account.');
      }
    });
  }
});

/**
 * Loads User directory list
 */
async function fetchAdminUsers() {
  Loader.show();
  try {
    const res = await api.get('/users');
    renderUsersTable(res.data);
  } catch (err) {
    Toast.error('Failed to load user directories.');
  } finally {
    Loader.hide();
  }
}

/**
 * Draws users table lists
 */
function renderUsersTable(users) {
  const tbody = document.getElementById('users-table-tbody');
  const currentUser = JSON.parse(localStorage.getItem('crm_user'));
  if (!tbody) return;

  if (!users || users.length === 0) {
    tbody.innerHTML = `<tr><td colspan="8" class="text-center py-5 text-secondary">No registered team members found.</td></tr>`;
    return;
  }

  tbody.innerHTML = '';
  
  users.forEach((u) => {
    const tr = document.createElement('tr');
    
    // Self identity check to restrict locking own profile
    const isSelf = u._id === currentUser._id;
    
    const initials = Formatter.initials(u.name);
    const dateJoined = Formatter.date(u.createdAt);
    const lastLoginTime = u.lastLogin ? Formatter.dateTime(u.lastLogin) : 'Never logged in';
    
    let avatarMarkup = `<div class="avatar-circle" style="width: 36px; height: 36px; font-size: 12px; background: var(--color-accent); color: #FFFFFF; display: flex; align-items: center; justify-content: center; font-weight: 700; border-radius: 50%;">${initials}</div>`;
    if (u.avatar) {
      avatarMarkup = `<img src="${u.avatar}" alt="Avatar" style="width: 36px; height: 36px; border-radius: 50%; object-fit: cover;">`;
    }

    const roleBadge = u.role === 'admin' ? '<span class="badge-role badge-role-admin">Admin</span>' : '<span class="badge-role badge-role-user">User</span>';
    const statusChip = u.isActive 
      ? '<span class="badge-status badge-status-converted">Active</span>' 
      : '<span class="badge-status badge-status-closed">Deactivated</span>';

    // Renders custom control togglers
    let toggles = `
      <div class="d-flex align-items-center justify-content-center gap-2">
        <button class="btn btn-xs btn-ghost-secondary btn-toggle-role py-1 px-2" data-id="${u._id}" data-role="${u.role}" style="font-size: 11px; font-weight:600; border-radius:4px;">
          Make ${u.role === 'admin' ? 'User' : 'Admin'}
        </button>
        <button class="btn btn-xs ${u.isActive ? 'btn-outline-warning' : 'btn-outline-success'} py-1 px-2 btn-toggle-status" data-id="${u._id}" data-status="${u.isActive}" style="font-size: 11px; font-weight:600; border-radius:4px;">
          ${u.isActive ? 'Deactivate' : 'Activate'}
        </button>
        <button class="btn btn-xs btn-outline-danger py-1 px-2 btn-delete-user-trigger" data-id="${u._id}" style="font-size: 11px; font-weight:600; border-radius:4px;">
          <i class="fa-solid fa-trash-can"></i>
        </button>
      </div>
    `;

    if (isSelf) {
      toggles = `<div class="text-center text-secondary font-italic" style="font-size:12px;">Active Session (You)</div>`;
    }

    tr.innerHTML = `
      <td>
        <div class="d-flex align-items-center gap-2">
          ${avatarMarkup}
          <div>
            <strong class="text-dark d-block" style="font-size: 13px;">${u.name}</strong>
            <span class="text-secondary" style="font-size: 11px;">Joined: ${dateJoined}</span>
          </div>
        </div>
      </td>
      <td>${u.email}</td>
      <td class="text-secondary">${u.phone || '—'}</td>
      <td><span class="badge bg-light text-dark py-1 px-2 border" style="font-size: 11px; border-radius: 4px;">${u.department || 'General'}</span></td>
      <td>${roleBadge}</td>
      <td>${statusChip}</td>
      <td class="text-secondary" style="font-size:12px;">${lastLoginTime}</td>
      <td>${toggles}</td>
    `;

    // Wire controllers triggers if not self
    if (!isSelf) {
      // Toggle Role action
      tr.querySelector('.btn-toggle-role').addEventListener('click', () => {
        const nextRole = u.role === 'admin' ? 'user' : 'admin';
        updateUserMeta(u._id, { role: nextRole }, `Upgraded user "${u.name}" to administrative role.`);
      });

      // Toggle Active status action
      tr.querySelector('.btn-toggle-status').addEventListener('click', () => {
        const nextStatus = !u.isActive;
        updateUserMeta(u._id, { isActive: nextStatus }, `Toggled status of user "${u.name}".`);
      });

      // Delete User trigger
      tr.querySelector('.btn-delete-user-trigger').addEventListener('click', () => {
        openDeleteUserModal(u._id);
      });
    }

    tbody.appendChild(tr);
  });
}

/**
 * Sends partial updates to user properties
 */
async function updateUserMeta(userId, payload, auditMsg = '') {
  try {
    Loader.show();
    await api.put(`/users/${userId}`, payload);
    Toast.success('Representative parameters adjusted successfully.');
    await fetchAdminUsers();
  } catch (err) {
    Toast.error(err.message || 'Failed to update representative credentials.');
  } finally {
    Loader.hide();
  }
}

/**
 * Triggers modal confirmation for deletes
 */
function openDeleteUserModal(userId) {
  document.getElementById('delete-user-id').value = userId;
  const modal = new bootstrap.Modal(document.getElementById('modal-delete-user'));
  modal.show();
}

/**
 * Loads system Activity auditing log ledgers
 */
async function fetchAdminLogs() {
  const tbody = document.getElementById('logs-table-tbody');
  if (!tbody) return;

  tbody.innerHTML = `<tr><td colspan="6" class="text-center py-5 text-secondary"><span class="spinner-border spinner-border-sm me-2"></span>Loading audit ledger...</td></tr>`;

  try {
    const query = new URLSearchParams({
      page: logsState.page,
      limit: logsState.limit,
    });
    
    if (logsState.search) query.append('search', logsState.search);
    if (logsState.targetType) query.append('targetType', logsState.targetType);

    const res = await api.get(`/users/activity?${query.toString()}`);
    logsState.totalPages = res.pagination.totalPages;

    renderLogsRows(res.data);
    renderLogsPagination(res.pagination);

  } catch (err) {
    Toast.error('Timeout connecting to system logs server.');
    tbody.innerHTML = `<tr><td colspan="6" class="text-center py-5 text-danger"><i class="fa-solid fa-triangle-exclamation me-1"></i> Failed to pull activity log ledger.</td></tr>`;
  }
}

/**
 * Draws activity row structures
 */
function renderLogsRows(logs) {
  const tbody = document.getElementById('logs-table-tbody');
  if (!tbody) return;

  if (!logs || logs.length === 0) {
    tbody.innerHTML = `<tr><td colspan="6" class="text-center py-5 text-secondary">No matching activities logs found in security ledger.</td></tr>`;
    return;
  }

  tbody.innerHTML = logs
    .map((log) => {
      const initials = Formatter.initials(log.user?.name || 'System');
      const time = Formatter.dateTime(log.createdAt);
      
      let avatar = `<div class="avatar-circle" style="width: 28px; height: 28px; font-size: 10px; background: var(--color-sidebar); color: #94A3B8; display: inline-flex; align-items: center; justify-content: center; font-weight: 700; border-radius: 50%;">${initials}</div>`;
      if (log.user && log.user.avatar) {
        avatar = `<img src="${log.user.avatar}" alt="Avatar" style="width: 28px; height: 28px; border-radius: 50%; object-fit: cover;">`;
      }

      // Format targets color codes
      let targetLabelColor = 'badge bg-secondary';
      if (log.targetType === 'Lead') targetLabelColor = 'badge bg-primary-subtle text-primary border border-primary';
      else if (log.targetType === 'User') targetLabelColor = 'badge bg-warning-subtle text-warning border border-warning';
      else if (log.targetType === 'Auth') targetLabelColor = 'badge bg-success-subtle text-success border border-success';

      return `
        <tr>
          <td>
            <div class="d-flex align-items-center gap-2">
              ${avatar}
              <span class="fw-semibold text-dark">${log.user ? log.user.name : 'System'}</span>
            </div>
          </td>
          <td class="fw-bold text-dark" style="font-size:13px">${log.action}</td>
          <td><span class="${targetLabelColor}" style="font-size:10px; border-radius:4px; text-transform:uppercase;">${log.targetType}</span></td>
          <td class="text-secondary" style="font-size:12px; max-width: 320px; overflow: hidden; text-overflow: ellipsis; white-space: nowrap;" title="${log.details}">${log.details}</td>
          <td><code class="text-secondary" style="font-size:11px;">${log.ip || '—'}</code></td>
          <td class="text-secondary" style="font-size:12px;">${time}</td>
        </tr>
      `;
    })
    .join('');
}

/**
 * Configures pagination indices for audit logs
 */
function renderLogsPagination(pagination) {
  const infoSpan = document.getElementById('logs-pagination-info');
  const list = document.getElementById('logs-pagination-list');
  
  if (!infoSpan || !list) return;

  const startVal = (logsState.page - 1) * logsState.limit + 1;
  const endVal = Math.min(logsState.page * logsState.limit, pagination.totalLogs);
  
  infoSpan.textContent = pagination.totalLogs > 0 ? `${startVal}-${endVal} of ${pagination.totalLogs}` : '0 of 0';

  list.innerHTML = '';

  // Prev arrow
  const prevLi = document.createElement('li');
  prevLi.className = `page-item ${logsState.page === 1 ? 'disabled' : ''}`;
  prevLi.innerHTML = `<a class="page-link py-2 border-0" href="#" style="border-radius: 6px;"><i class="fa-solid fa-chevron-left"></i></a>`;
  if (logsState.page > 1) {
    prevLi.addEventListener('click', (e) => {
      e.preventDefault();
      logsState.page -= 1;
      fetchAdminLogs();
    });
  }
  list.appendChild(prevLi);

  // Pages numbers
  for (let i = 1; i <= pagination.totalPages; i++) {
    if (i === 1 || i === pagination.totalPages || (i >= logsState.page - 1 && i <= logsState.page + 1)) {
      const pageLi = document.createElement('li');
      pageLi.className = `page-item ${logsState.page === i ? 'active' : ''}`;
      pageLi.innerHTML = `<a class="page-link py-2 px-3 border-0" href="#" style="border-radius: 6px; font-weight:600;">${i}</a>`;
      
      pageLi.addEventListener('click', (e) => {
        e.preventDefault();
        logsState.page = i;
        fetchAdminLogs();
      });
      list.appendChild(pageLi);
    } else if (i === logsState.page - 2 || i === logsState.page + 2) {
      const dotLi = document.createElement('li');
      dotLi.className = 'page-item disabled';
      dotLi.innerHTML = `<span class="page-link py-2 border-0 bg-transparent">...</span>`;
      list.appendChild(dotLi);
    }
  }

  // Next arrow
  const nextLi = document.createElement('li');
  nextLi.className = `page-item ${logsState.page === pagination.totalPages || pagination.totalPages === 0 ? 'disabled' : ''}`;
  nextLi.innerHTML = `<a class="page-link py-2 border-0" href="#" style="border-radius: 6px;"><i class="fa-solid fa-chevron-right"></i></a>`;
  if (logsState.page < pagination.totalPages) {
    nextLi.addEventListener('click', (e) => {
      e.preventDefault();
      logsState.page += 1;
      fetchAdminLogs();
    });
  }
  list.appendChild(nextLi);
}
