/**
 * Analytics Page Client Controller.
 * Drives advanced multi-chart data visualization grids, constructs
 * funnel conversion ratios, backfills date range filters, and manages canvas destructions.
 */

let statusChart = null;
let volumeChart = null;
let conversionChart = null;
let sourceChart = null;

document.addEventListener('DOMContentLoaded', async () => {
  // Initialize Layout components
  await loadComponents();
  
  // Initial reports fetch (No date filters by default)
  await loadAnalyticsData();

  // Wire Date Range Filters Apply button
  const applyBtn = document.getElementById('btn-apply-analytics-filters');
  if (applyBtn) {
    applyBtn.addEventListener('click', async () => {
      const startInput = document.getElementById('filter-analytics-start');
      const endInput = document.getElementById('filter-analytics-end');

      const startVal = startInput.value;
      const endVal = endInput.value;

      if (!startVal && !endVal) {
        Toast.warning('Please specify at least one date boundary filter.');
        return;
      }

      Toast.info('Filtering analytics reporting dataset...');
      await loadAnalyticsData(startVal, endVal);
    });
  }

  // Wire Reset button
  const resetBtn = document.getElementById('btn-reset-analytics-filters');
  if (resetBtn) {
    resetBtn.addEventListener('click', async () => {
      const startInput = document.getElementById('filter-analytics-start');
      const endInput = document.getElementById('filter-analytics-end');

      if (startInput) startInput.value = '';
      if (endInput) endInput.value = '';

      Toast.info('Resetting date range parameters...');
      await loadAnalyticsData();
    });
  }
});

/**
 * Connects to APIs and draws charts, funnels, and tables
 */
async function loadAnalyticsData(startDate = '', endDate = '') {
  Loader.show();
  try {
    const query = new URLSearchParams();
    if (startDate) query.append('startDate', startDate);
    if (endDate) query.append('endDate', endDate);

    const queryStr = query.toString() ? `?${query.toString()}` : '';

    // Fetch reporting datasets
    const statusRes = await api.get(`/analytics/leads-by-status${queryStr}`);
    const volumeRes = await api.get(`/analytics/leads-by-month${queryStr}`);
    const sourceRes = await api.get(`/analytics/leads-by-source${queryStr}`);
    const rateRes = await api.get(`/analytics/conversion-rate${queryStr}`);

    // 1. Draw Status Doughnut
    drawStatusChart(statusRes.data);

    // 2. Draw Monthly Volume Bar
    drawVolumeChart(volumeRes.data);

    // 3. Draw Conversion Rate Trend Line
    drawConversionChart(rateRes.data);

    // 4. Draw Horizontal Source Bars
    drawSourceChart(sourceRes.data);

    // 5. Draw Sales Funnel ratios
    drawSalesFunnel(statusRes.data);

    // 6. Draw Acquisition table list
    drawAcquisitionTable(sourceRes.data);

  } catch (err) {
    Toast.error('Timeout compiling analytics aggregates.');
    console.error(err);
  } finally {
    Loader.hide();
  }
}

// Chart.js Shared styling options
const chartConfigDefaults = {
  responsive: true,
  maintainAspectRatio: false,
  plugins: {
    legend: {
      position: 'bottom',
      labels: {
        font: { family: 'DM Sans', size: 12, weight: '600' },
        boxWidth: 10,
        usePointStyle: true,
        pointStyle: 'circle',
        padding: 12,
      },
    },
    tooltip: {
      titleFont: { family: 'DM Sans', size: 12, weight: '700' },
      bodyFont: { family: 'DM Sans', size: 11 },
      backgroundColor: 'rgba(13, 15, 18, 0.95)',
      cornerRadius: 6,
    },
  },
  animation: {
    duration: 800,
    easing: 'easeOutQuart',
  },
};

const paletteColors = ['#2563EB', '#0891B2', '#7C3AED', '#D97706', '#16A34A', '#DC2626'];

/**
 * Draws Status Doughnut chart
 */
function drawStatusChart(statusMap) {
  const ctx = document.getElementById('chart-analytics-status');
  if (!ctx) return;

  if (statusChart) statusChart.destroy();

  const labels = Object.keys(statusMap);
  const data = Object.values(statusMap);

  statusChart = new Chart(ctx, {
    type: 'doughnut',
    data: {
      labels,
      datasets: [
        {
          data,
          backgroundColor: paletteColors,
          borderWidth: 4,
          borderColor: '#FFFFFF',
        },
      ],
    },
    options: {
      ...chartConfigDefaults,
      cutout: '60%',
    },
  });
}

/**
 * Draws Volume Bar chart
 */
function drawVolumeChart(monthsList) {
  const ctx = document.getElementById('chart-analytics-volume');
  if (!ctx) return;

  if (volumeChart) volumeChart.destroy();

  const labels = monthsList.map((m) => m.label);
  const data = monthsList.map((m) => m.count);

  volumeChart = new Chart(ctx, {
    type: 'bar',
    data: {
      labels,
      datasets: [
        {
          label: 'Leads Volume',
          data,
          backgroundColor: '#2563EB',
          borderRadius: 6,
          barPercentage: 0.5,
        },
      ],
    },
    options: {
      ...chartConfigDefaults,
      scales: {
        x: { grid: { display: false }, ticks: { font: { family: 'DM Sans', size: 9 } } },
        y: { grid: { color: '#F1F5F9' }, ticks: { stepSize: 1, font: { family: 'DM Sans', size: 9 } }, beginAtZero: true },
      },
    },
  });
}

/**
 * Draws Conversion Trend Line chart
 */
function drawConversionChart(timelineList) {
  const ctx = document.getElementById('chart-analytics-conversion');
  if (!ctx) return;

  if (conversionChart) conversionChart.destroy();

  const labels = timelineList.map((t) => t.label);
  const data = timelineList.map((t) => t.rate);

  conversionChart = new Chart(ctx, {
    type: 'line',
    data: {
      labels,
      datasets: [
        {
          label: 'Conversion Rate (%)',
          data,
          borderColor: '#16A34A',
          backgroundColor: 'rgba(22, 163, 74, 0.05)',
          fill: true,
          tension: 0.35,
          borderWidth: 3,
          pointRadius: 4,
          pointBackgroundColor: '#16A34A',
        },
      ],
    },
    options: {
      ...chartConfigDefaults,
      scales: {
        x: { grid: { display: false }, ticks: { font: { family: 'DM Sans', size: 9 } } },
        y: {
          grid: { color: '#F1F5F9' },
          ticks: {
            font: { family: 'DM Sans', size: 9 },
            callback: (val) => `${val}%`,
          },
          beginAtZero: true,
          max: 100,
        },
      },
    },
  });
}

/**
 * Draws Horizontal Source Bar chart
 */
function drawSourceChart(sourceMap) {
  const ctx = document.getElementById('chart-analytics-source');
  if (!ctx) return;

  if (sourceChart) sourceChart.destroy();

  const labels = Object.keys(sourceMap);
  const data = Object.values(sourceMap);

  sourceChart = new Chart(ctx, {
    type: 'bar',
    data: {
      labels,
      datasets: [
        {
          label: 'Leads Acquired',
          data,
          backgroundColor: '#7C3AED',
          borderRadius: 6,
          barPercentage: 0.5,
        },
      ],
    },
    options: {
      ...chartConfigDefaults,
      indexAxis: 'y', // Configures horizontal bar
      scales: {
        x: { grid: { color: '#F1F5F9' }, ticks: { stepSize: 1, font: { family: 'DM Sans', size: 9 } }, beginAtZero: true },
        y: { grid: { display: false }, ticks: { font: { family: 'DM Sans', size: 9 } } },
      },
    },
  });
}

/**
 * Drives Funnel stage bar fills
 */
function drawSalesFunnel(statusMap) {
  const wrapper = document.getElementById('funnel-stages-wrapper');
  if (!wrapper) return;

  // Destructure Status tallies
  const n = statusMap.New || 0;
  const c = statusMap.Contacted || 0;
  const i = statusMap.Interested || 0;
  const g = statusMap.Negotiation || 0;
  const v = statusMap.Converted || 0;
  const x = statusMap.Closed || 0;

  // Funnel Stage values (cumulative count flowing down)
  const stageNew = n + c + i + g + v + x; // Total leads registered
  const stageContacted = c + i + g + v;
  const stageInterested = i + g + v;
  const stageNegotiation = g + v;
  const stageConverted = v;

  const funnelStages = [
    { label: '1. Total Leads', count: stageNew, color: '#2563EB' },
    { label: '2. Contacted', count: stageContacted, color: '#0891B2' },
    { label: '3. Interested', count: stageInterested, color: '#7C3AED' },
    { label: '4. Negotiation', count: stageNegotiation, color: '#D97706' },
    { label: '5. Converted', count: stageConverted, color: '#16A34A' },
  ];

  wrapper.innerHTML = funnelStages
    .map((stage) => {
      // Calculate relative percentage ratio
      const ratio = stageNew > 0 ? Math.round((stage.count / stageNew) * 100) : 0;
      
      return `
        <div class="funnel-stage" style="background-color: ${stage.color};">
          <div class="funnel-stage-label">${stage.label}</div>
          <div class="funnel-stage-bar-outer">
            <div class="funnel-stage-bar-inner" style="width: ${ratio}%;"></div>
          </div>
          <div style="font-size:13px; font-weight:700; width:70px;" class="text-end">${stage.count} (${ratio}%)</div>
        </div>
      `;
    })
    .join('');
}

/**
 * Populates tabular summaries for marketing channels
 */
function drawAcquisitionTable(sourceMap) {
  const tbody = document.getElementById('table-analytics-sources-tbody');
  if (!tbody) return;

  const sources = Object.keys(sourceMap);
  const data = Object.values(sourceMap);
  const total = data.reduce((a, b) => a + b, 0);

  if (total === 0) {
    tbody.innerHTML = `<tr><td colspan="3" class="text-center py-5 text-secondary">No leads database statistics logged yet.</td></tr>`;
    return;
  }

  // Sort sources descending
  const sorted = sources
    .map((src, idx) => ({
      source: src,
      count: sourceMap[src],
      percentage: total > 0 ? Math.round((sourceMap[src] / total) * 100) : 0,
    }))
    .sort((a, b) => b.count - a.count);

  tbody.innerHTML = sorted
    .map((item) => `
      <tr>
        <td class="fw-semibold text-dark">${item.source}</td>
        <td class="text-center fw-bold">${item.count}</td>
        <td class="text-end text-secondary fw-semibold">${item.percentage}% of pipeline</td>
      </tr>
    `)
    .join('');
}
