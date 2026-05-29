/**
 * Dashboard Client Controller.
 * Drives metric visual rendering, hooks Chart.js canvas aggregations,
 * executes mathematics-based countups, and lists audit trails.
 */

let statusChartInstance = null;
let monthlyChartInstance = null;

document.addEventListener('DOMContentLoaded', async () => {
  // Initialize Shared Layout elements (Sidebar & Navbar)
  await loadComponents();
  
  // Render analytical metrics and charts
  await loadDashboardData();

  // Wire Refresh button
  const refreshBtn = document.getElementById('btn-dashboard-refresh');
  if (refreshBtn) {
    refreshBtn.addEventListener('click', async () => {
      Toast.info('Refreshing pipeline statistics...');
      await loadDashboardData();
    });
  }

  // Wire Quick Action CSV Exporter
  const exportBtn = document.getElementById('quick-action-export-csv');
  if (exportBtn) {
    exportBtn.addEventListener('click', async () => {
      const user = JSON.parse(localStorage.getItem('crm_user'));
      if (user.role !== 'admin') {
        Toast.warning('CSV database exports are restricted to administrative logins.');
        return;
      }

      try {
        Toast.info('Preparing spreadsheet export streams...');
        const csvData = await api.get('/leads/export/csv');
        
        // Build downloadable file blob
        const blob = new Blob([csvData], { type: 'text/csv;charset=utf-8;' });
        const url = URL.createObjectURL(blob);
        const link = document.createElement('a');
        
        link.href = url;
        link.setAttribute('download', `leads_pipeline_export_${new Date().toISOString().split('T')[0]}.csv`);
        document.body.appendChild(link);
        
        link.click();
        document.body.removeChild(link);
        Toast.success('CSV Database exported successfully!');
      } catch (err) {
        Toast.error(err.message || 'Failed to download CSV pipeline database.');
      }
    });
  }
});

/**
 * Orchestrates fetching summary, status, and monthly timelines
 */
async function loadDashboardData() {
  Loader.show();
  try {
    // 1. Fetch dashboard metrics summaries
    const summaryRes = await api.get('/analytics/summary');
    const {
      totalLeads,
      convertedLeads,
      pendingLeads,
      totalUsers,
      estimatedRevenue,
      conversionRate,
      recentActivity,
    } = summaryRes.data;

    // Run premium ease-out count-ups
    animateCountUp('stat-total-leads', totalLeads);
    animateCountUp('stat-converted-leads', convertedLeads);
    animateCountUp('stat-pending-leads', pendingLeads);
    animateCountUp('stat-total-users', totalUsers);
    animateCountUp('stat-revenue', estimatedRevenue, true, false);
    animateCountUp('stat-conversion-rate', conversionRate, false, true);

    // 2. Render activity feed logs
    renderActivityFeed(recentActivity);

    // 3. Fetch status distributions and monthly timelines
    const statusData = await api.get('/analytics/leads-by-status');
    const monthlyData = await api.get('/analytics/leads-by-month');

    renderStatusChart(statusData.data);
    renderMonthlyChart(monthlyData.data);

  } catch (err) {
    Toast.error('Failed to load dashboard metrics. Reconnecting database...');
    console.error(err);
  } finally {
    Loader.hide();
  }
}

/**
 * Premium mathematical visual Ease-Out interpolation count-up
 */
function animateCountUp(elementId, targetValue, isCurrency = false, isPercentage = false) {
  const obj = document.getElementById(elementId);
  if (!obj) return;
  
  const duration = 900; // Total animate timeframe in ms
  const startTime = performance.now();
  
  const update = (now) => {
    const elapsed = now - startTime;
    const progress = Math.min(elapsed / duration, 1);
    
    // Ease-Out Quartic Curve
    const ease = 1 - Math.pow(1 - progress, 4);
    const currentValue = Math.floor(ease * targetValue);
    
    if (isCurrency) {
      obj.textContent = Formatter.currency(currentValue);
    } else if (isPercentage) {
      obj.textContent = `${currentValue}%`;
    } else {
      obj.textContent = currentValue.toLocaleString('en-IN');
    }
    
    if (progress < 1) {
      requestAnimationFrame(update);
    } else {
      // Ensure absolute precision on finish
      if (isCurrency) obj.textContent = Formatter.currency(targetValue);
      else if (isPercentage) obj.textContent = `${targetValue}%`;
      else obj.textContent = targetValue.toLocaleString('en-IN');
    }
  };
  requestAnimationFrame(update);
}

/**
 * Standardizes activity feeds listing inside overview
 */
function renderActivityFeed(activities) {
  const feed = document.getElementById('dashboard-activity-feed');
  if (!feed) return;

  if (!activities || activities.length === 0) {
    feed.innerHTML = `<div class="p-5 text-center text-secondary">No recent operations logs detected in workspace.</div>`;
    return;
  }

  feed.innerHTML = activities
    .map((act) => {
      const initials = Formatter.initials(act.user?.name || 'System');
      const time = Formatter.dateTime(act.createdAt);
      
      let avatar = `<div class="activity-avatar">${initials}</div>`;
      if (act.user && act.user.avatar) {
        avatar = `<img src="${act.user.avatar}" alt="Avatar" class="activity-avatar" style="object-fit: cover;">`;
      }

      return `
        <div class="activity-feed-item">
          ${avatar}
          <div class="activity-text">
            <div class="d-flex align-items-center justify-content-between">
              <strong class="text-dark" style="font-size:13px;">${act.user ? act.user.name : 'System'}</strong>
              <span class="activity-time"><i class="fa-regular fa-clock me-1"></i> ${time}</span>
            </div>
            <div class="activity-desc">${act.action} — <span class="text-secondary" style="font-size:12px">${act.details}</span></div>
          </div>
        </div>
      `;
    })
    .join('');
}

/**
 * Chart.js standard styles configuration variables
 */
const chartDefaults = {
  responsive: true,
  maintainAspectRatio: false,
  plugins: {
    legend: {
      position: 'bottom',
      labels: {
        font: { family: 'DM Sans', size: 12, weight: '600' },
        boxWidth: 12,
        usePointStyle: true,
        pointStyle: 'circle',
        padding: 16,
      },
    },
    tooltip: {
      titleFont: { family: 'DM Sans', size: 13, weight: '700' },
      bodyFont: { family: 'DM Sans', size: 12 },
      backgroundColor: 'rgba(13, 15, 18, 0.9)',
      padding: 10,
      cornerRadius: 6,
      displayColors: false,
    },
  },
  animation: {
    duration: 1000,
    easing: 'easeInOutQuart',
  },
};

const chartColors = ['#2563EB', '#0891B2', '#7C3AED', '#D97706', '#16A34A', '#DC2626'];

/**
 * Renders the Doughnut leads distribution by Status
 */
function renderStatusChart(statusMap) {
  const ctx = document.getElementById('chart-leads-status');
  if (!ctx) return;

  if (statusChartInstance) {
    statusChartInstance.destroy();
  }

  const labels = Object.keys(statusMap);
  const data = Object.values(statusMap);
  const hasData = data.some(v => v > 0);

  if (!hasData) {
    // Draw placeholder if empty
    statusChartInstance = new Chart(ctx, {
      type: 'doughnut',
      data: {
        labels: ['No Data Available'],
        datasets: [{
          data: [1],
          backgroundColor: ['#E4E7ED'],
          borderWidth: 0,
        }],
      },
      options: {
        ...chartDefaults,
        plugins: {
          ...chartDefaults.plugins,
          legend: { display: false },
          tooltip: { enabled: false },
        },
      },
    });
    return;
  }

  statusChartInstance = new Chart(ctx, {
    type: 'doughnut',
    data: {
      labels,
      datasets: [
        {
          data,
          backgroundColor: chartColors,
          borderWidth: 4,
          borderColor: '#FFFFFF',
          hoverOffset: 4,
        },
      ],
    },
    options: {
      ...chartDefaults,
      cutout: '65%',
    },
  });
}

/**
 * Renders the Bar chart leads timeline volume
 */
function renderMonthlyChart(monthList) {
  const ctx = document.getElementById('chart-leads-month');
  if (!ctx) return;

  if (monthlyChartInstance) {
    monthlyChartInstance.destroy();
  }

  const labels = monthList.map((m) => m.label);
  const data = monthList.map((m) => m.count);

  monthlyChartInstance = new Chart(ctx, {
    type: 'bar',
    data: {
      labels,
      datasets: [
        {
          label: 'New Leads Added',
          data,
          backgroundColor: 'rgba(37, 99, 235, 0.85)',
          hoverBackgroundColor: 'var(--color-accent-hover)',
          borderRadius: 6,
          borderWidth: 0,
          barPercentage: 0.6,
        },
      ],
    },
    options: {
      ...chartDefaults,
      scales: {
        x: {
          grid: { display: false },
          ticks: { font: { family: 'DM Sans', size: 10 } },
        },
        y: {
          grid: { color: '#F1F5F9' },
          ticks: {
            stepSize: 1,
            font: { family: 'DM Sans', size: 10 },
          },
          beginAtZero: true,
        },
      },
    },
  });
}
