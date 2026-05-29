/**
 * Shared Client Utilities.
 * Houses our dynamic toast queues, skeletal page overlays, local standard
 * value formatters, and the layouts loader/injector.
 */

// ==========================================
// 1. Toast Notification System
// ==========================================
const Toast = {
  queue: [],
  maxVisible: 3,

  show: (message, type = 'success', duration = 3000) => {
    // Check if toast-container is rendered in the HTML body; if not, create one
    let container = document.getElementById('toast-container');
    if (!container) {
      container = document.createElement('div');
      container.id = 'toast-container';
      container.className = 'position-fixed bottom-0 end-0 p-4';
      container.style.cssText = 'z-index: 1090; display: flex; flex-direction: column; gap: 12px;';
      document.body.appendChild(container);
    }

    // Determine icon based on message category
    let iconClass = 'fa-circle-check';
    if (type === 'error') iconClass = 'fa-circle-xmark';
    if (type === 'warning') iconClass = 'fa-circle-exclamation';
    if (type === 'info') iconClass = 'fa-circle-info';

    // Create Toast elements
    const toast = document.createElement('div');
    toast.className = `toast-premium ${type}`;
    
    toast.innerHTML = `
      <i class="fa-solid ${iconClass} toast-premium-icon"></i>
      <div class="toast-premium-content">${message}</div>
      <button class="toast-premium-close"><i class="fa-solid fa-xmark"></i></button>
      <div class="toast-premium-progress" style="animation-duration: ${duration}ms;"></div>
    `;

    // Hook Close Button
    toast.querySelector('.toast-premium-close').addEventListener('click', () => {
      Toast.dismiss(toast);
    });

    // Append and manage visible stack
    container.appendChild(toast);
    Toast.queue.push(toast);

    if (Toast.queue.length > Toast.maxVisible) {
      const oldest = Toast.queue.shift();
      Toast.dismiss(oldest);
    }

    // Self-dismissing timer
    setTimeout(() => {
      if (Toast.queue.includes(toast)) {
        Toast.dismiss(toast);
      }
    }, duration);
  },

  dismiss: (toast) => {
    toast.style.opacity = '0';
    toast.style.transform = 'translateX(50px) scale(0.9)';
    setTimeout(() => {
      if (toast.parentNode) {
        toast.parentNode.removeChild(toast);
      }
      Toast.queue = Toast.queue.filter(t => t !== toast);
    }, 300);
  },

  success: (msg) => Toast.show(msg, 'success'),
  error: (msg) => Toast.show(msg, 'error'),
  warning: (msg) => Toast.show(msg, 'warning'),
  info: (msg) => Toast.show(msg, 'info'),
};

// ==========================================
// 2. Loading State Strategies
// ==========================================
const Loader = {
  // Page initial full screen loader skeleton
  show: () => {
    let loader = document.getElementById('page-preloader');
    if (!loader) {
      loader = document.createElement('div');
      loader.id = 'page-preloader';
      loader.className = 'page-preloader';
      loader.innerHTML = '<div class="spinner-custom"></div>';
      document.body.appendChild(loader);
    }
    loader.style.opacity = '1';
    loader.style.visibility = 'visible';
  },

  hide: () => {
    const loader = document.getElementById('page-preloader');
    if (loader) {
      loader.style.opacity = '0';
      loader.style.visibility = 'hidden';
    }
  },

  // Generates 5 rows of skeleton animation in tables during api fetches
  tableSkeleton: (targetTableTbodyId, colCount = 6) => {
    const tbody = document.getElementById(targetTableTbodyId);
    if (!tbody) return;

    let skeletonHTML = '';
    for (let r = 0; r < 5; r++) {
      skeletonHTML += '<tr>';
      for (let c = 0; c < colCount; c++) {
        skeletonHTML += `
          <td>
            <div class="skeleton-item skeleton-text" style="width: ${c === 0 ? '70%' : c === colCount - 1 ? '40%' : '85%'}; height: 16px;"></div>
          </td>
        `;
      }
      skeletonHTML += '</tr>';
    }
    tbody.innerHTML = skeletonHTML;
  },

  // Button spinner
  btnSubmitLoading: (btnElement, isLoading = true, defaultText = 'Submit') => {
    if (isLoading) {
      btnElement.disabled = true;
      btnElement.innerHTML = `<span class="spinner-border spinner-border-sm me-2" role="status" aria-hidden="true"></span> Processing...`;
    } else {
      btnElement.disabled = false;
      btnElement.innerHTML = defaultText;
    }
  }
};

// ==========================================
// 3. Typography Value Formatters
// ==========================================
const Formatter = {
  // Indian currency formatting standard (₹1,50,000)
  currency: (number) => {
    const val = Number(number) || 0;
    return `₹${val.toLocaleString('en-IN')}`;
  },

  // Beautiful local date string representation (e.g. 15 Aug 2026)
  date: (isoString) => {
    if (!isoString) return 'N/A';
    const d = new Date(isoString);
    if (isNaN(d.getTime())) return 'N/A';
    return d.toLocaleDateString('en-IN', {
      day: 'numeric',
      month: 'short',
      year: 'numeric',
    });
  },

  // Full calendar date with hours and minutes
  dateTime: (isoString) => {
    if (!isoString) return 'N/A';
    const d = new Date(isoString);
    if (isNaN(d.getTime())) return 'N/A';
    return d.toLocaleDateString('en-IN', {
      day: 'numeric',
      month: 'short',
      year: 'numeric',
      hour: '2-digit',
      minute: '2-digit',
    });
  },

  // Extracts initials from username
  initials: (name) => {
    if (!name) return '--';
    const parts = name.trim().split(/\s+/);
    if (parts.length === 1) {
      return parts[0].substring(0, 2).toUpperCase();
    }
    return (parts[0][0] + parts[parts.length - 1][0]).toUpperCase();
  }
};

// ==========================================
// 4. Layout Templates Injection Engine
// ==========================================
const loadComponents = async () => {
  const user = JSON.parse(localStorage.getItem('crm_user'));
  const token = localStorage.getItem('crm_token');

  // Verify Auth: Redirect to login if user credentials are missing on protected pages
  const currentPath = window.location.pathname;
  const isAuthPage = currentPath.includes('login.html') || currentPath.includes('register.html') || currentPath.includes('index.html') || currentPath === '/';

  if (!isAuthPage && (!token || !user)) {
    localStorage.clear();
    window.location.href = '/pages/login.html';
    return;
  }

  // 1. Injects Collapsible Sidebar Shell
  const sidebarContainer = document.getElementById('sidebar-container');
  if (sidebarContainer) {
    try {
      const res = await fetch('/components/sidebar.html');
      sidebarContainer.innerHTML = await res.text();
      
      // Load and apply collapse states from browser memory
      const sidebarPanel = sidebarContainer.querySelector('.sidebar-panel');
      const isCollapsed = localStorage.getItem('sidebar_collapsed') === 'true';
      if (isCollapsed && sidebarPanel) {
        sidebarPanel.classList.add('collapsed');
      }

      // Highlight active menu item matching window route path
      const menuItems = sidebarContainer.querySelectorAll('.sidebar-menu-item');
      menuItems.forEach((item) => {
        const link = item.querySelector('a');
        if (link && currentPath.includes(link.getAttribute('href'))) {
          item.classList.add('active');
        } else {
          item.classList.remove('active');
        }
      });

      // Role check validation: Unveil Admin section only for administrative logins
      if (user && user.role === 'admin') {
        const adminMenu = document.getElementById('menu-admin');
        if (adminMenu) adminMenu.classList.remove('d-none');
      } else {
        // Redirection check: Protect admin console page from simple direct URI navigations
        if (currentPath.includes('admin.html')) {
          window.location.href = '/pages/dashboard.html';
          return;
        }
      }

      // Fill in user metadata tags
      if (user) {
        const initials = Formatter.initials(user.name);
        const sidebarAvatar = document.getElementById('sidebar-avatar');
        if (sidebarAvatar) {
          if (user.avatar) {
            sidebarAvatar.innerHTML = `<img src="${user.avatar}" alt="Avatar" style="width: 100%; height: 100%; border-radius: 50%; object-fit: cover;">`;
          } else {
            sidebarAvatar.textContent = initials;
          }
        }
        
        const sidebarUserName = document.getElementById('sidebar-user-name');
        if (sidebarUserName) sidebarUserName.textContent = user.name;
        
        const sidebarUserRole = document.getElementById('sidebar-user-role');
        if (sidebarUserRole) sidebarUserRole.textContent = user.role.toUpperCase();
      }

      // Wire logout trigger
      const logoutBtn = document.getElementById('btn-logout');
      if (logoutBtn) {
        logoutBtn.addEventListener('click', handleLogout);
      }

    } catch (err) {
      console.error('Failed to load sidebar component:', err);
    }
  }

  // 2. Injects Top Navbar Header Shell
  const navbarContainer = document.getElementById('navbar-container');
  if (navbarContainer) {
    try {
      const res = await fetch('/components/navbar.html');
      navbarContainer.innerHTML = await res.text();

      // Hook up sidebar collapsible button
      const toggleBtn = document.getElementById('sidebar-toggle');
      if (toggleBtn) {
        toggleBtn.addEventListener('click', () => {
          const sidebarPanel = document.querySelector('.sidebar-panel');
          if (sidebarPanel) {
            sidebarPanel.classList.toggle('collapsed');
            
            // Save collapse states in local store
            const collapsed = sidebarPanel.classList.contains('collapsed');
            localStorage.setItem('sidebar_collapsed', collapsed);
          }
        });
      }

      // Dynamic header title naming matching route
      const titleHeader = document.getElementById('navbar-page-title');
      if (titleHeader) {
        if (currentPath.includes('dashboard.html')) titleHeader.textContent = 'Dashboard Overview';
        else if (currentPath.includes('leads.html')) titleHeader.textContent = 'Client Leads Management';
        else if (currentPath.includes('lead-detail.html')) titleHeader.textContent = 'Lead Activity & History';
        else if (currentPath.includes('analytics.html')) titleHeader.textContent = 'Analytics Reports';
        else if (currentPath.includes('admin.html')) titleHeader.textContent = 'Administrative Console';
        else if (currentPath.includes('profile.html')) titleHeader.textContent = 'My Account Settings';
      }

      // Populate user info inside top dropdown profile
      if (user) {
        const navbarAvatar = document.getElementById('navbar-avatar');
        if (navbarAvatar) {
          if (user.avatar) {
            navbarAvatar.innerHTML = `<img src="${user.avatar}" alt="Avatar" style="width: 100%; height: 100%; border-radius: 50%; object-fit: cover;">`;
          } else {
            navbarAvatar.textContent = Formatter.initials(user.name);
          }
        }
      }

      // Wire dropdown logout trigger
      const navbarLogout = document.getElementById('navbar-logout');
      if (navbarLogout) {
        navbarLogout.addEventListener('click', (e) => {
          e.preventDefault();
          handleLogout();
        });
      }

    } catch (err) {
      console.error('Failed to load navbar component:', err);
    }
  }
};

/**
 * Handles clearing storage tokens and redirecting cleanly
 */
const handleLogout = () => {
  localStorage.clear();
  window.location.href = '/pages/login.html?logout=true';
};

// Global exports
window.Toast = Toast;
window.Loader = Loader;
window.Formatter = Formatter;
window.loadComponents = loadComponents;
window.handleLogout = handleLogout;
