// ================= FRONTEND STATE MANAGEMENT =================
class AegisApp {
  constructor() {
    this.apiUrl = window.location.origin;
    this.token = localStorage.getItem('aegis_token') || null;
    this.user = null;
    this.activeTab = 'dashboard';
    
    // Loaded lists for filtering
    this.criminalsList = [];
    this.victimsList = [];
    this.casesList = [];
    this.usersList = [];
    
    // Chart references for cleanup
    this.charts = {
      crimeTypes: null,
      caseStatus: null
    };
    
    this.activeDetailedCaseId = null;
  }

  // Initialize event listeners and state
  init() {
    this.setupEventListeners();
    this.checkAuth();
    this.startClock();
  }

  startClock() {
    const clockEl = document.getElementById('current-time');
    const updateClock = () => {
      const now = new Date();
      clockEl.textContent = now.toLocaleTimeString();
    };
    setInterval(updateClock, 1000);
    updateClock();
  }

  // ---------------- AUTHENTICATION METHODS ----------------
  
  async checkAuth() {
    if (!this.token) {
      this.showAuthScreen();
      return;
    }
    
    try {
      const response = await fetch(`${this.apiUrl}/api/auth/me`, {
        headers: { 'Authorization': `Bearer ${this.token}` }
      });
      if (response.ok) {
        this.user = await response.json();
        this.showAppScreen();
        this.switchTab('dashboard');
      } else {
        this.logout();
      }
    } catch (err) {
      console.error('Auth verification failed:', err);
      this.logout();
    }
  }

  showAuthScreen() {
    document.getElementById('auth-container').classList.remove('hidden');
    document.getElementById('app-container').classList.add('hidden');
    lucide.createIcons();
  }

  showAppScreen() {
    document.getElementById('auth-container').classList.add('hidden');
    document.getElementById('app-container').classList.remove('hidden');
    
    document.getElementById('user-display-name').textContent = this.user.name;
    document.getElementById('user-display-role').textContent = this.user.role.toUpperCase() + ' OFFICER';
    lucide.createIcons();
  }

  async handleLogin(e) {
    e.preventDefault();
    const username = document.getElementById('login-username').value;
    const password = document.getElementById('login-password').value;
    
    try {
      const response = await fetch(`${this.apiUrl}/api/auth/login`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ username, password })
      });
      
      const data = await response.json();
      if (response.ok) {
        this.token = data.token;
        this.user = data.user;
        localStorage.setItem('aegis_token', data.token);
        this.showAppScreen();
        this.switchTab('dashboard');
      } else {
        alert(data.error || 'Login failed');
      }
    } catch (err) {
      console.error(err);
      alert('Network error during login');
    }
  }

  async handleRegister(e) {
    e.preventDefault();
    const name = document.getElementById('reg-name').value;
    const username = document.getElementById('reg-username').value;
    const password = document.getElementById('reg-password').value;
    
    try {
      const response = await fetch(`${this.apiUrl}/api/auth/register`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ name, username, password })
      });
      
      const data = await response.json();
      if (response.ok) {
        alert('Officer registered successfully. Please login.');
        document.getElementById('register-form').classList.add('hidden');
        document.getElementById('login-form').classList.remove('hidden');
      } else {
        alert(data.error || 'Registration failed');
      }
    } catch (err) {
      console.error(err);
      alert('Network error during registration');
    }
  }

  logout() {
    this.token = null;
    this.user = null;
    localStorage.removeItem('aegis_token');
    this.showAuthScreen();
  }

  // ---------------- NAVIGATION & TABS ----------------
  
  switchTab(tabName) {
    this.activeTab = tabName;
    
    // Update menu highlight
    document.querySelectorAll('.nav-item').forEach(item => {
      if (item.getAttribute('data-tab') === tabName) {
        item.classList.add('active');
      } else {
        item.classList.remove('active');
      }
    });

    // Toggle panels
    document.querySelectorAll('.tab-panel').forEach(panel => {
      if (panel.id === `${tabName}-panel`) {
        panel.classList.add('active');
      } else {
        panel.classList.remove('remove', 'active');
      }
    });

    // Update Header titles
    const titleEl = document.getElementById('tab-title');
    const subtitleEl = document.getElementById('tab-subtitle');

    switch (tabName) {
      case 'dashboard':
        titleEl.textContent = 'Dashboard';
        subtitleEl.textContent = 'Department analytical overview and recent activities.';
        this.loadDashboardData();
        break;
      case 'cases':
        titleEl.textContent = 'Criminal Case Manager';
        subtitleEl.textContent = 'View, search, register, and update investigation cases.';
        this.loadCases();
        break;
      case 'criminals':
        titleEl.textContent = 'Criminal Database Registry';
        subtitleEl.textContent = 'Detailed profiles of suspects, convicted criminals, and fugitives.';
        this.loadCriminals();
        break;
      case 'victims':
        titleEl.textContent = 'Victim Records Portal';
        subtitleEl.textContent = 'Maintain and query victim credentials and linked investigations.';
        this.loadVictims();
        break;
      case 'sql-console':
        titleEl.textContent = 'Direct SQL console';
        subtitleEl.textContent = 'Developer interface to execute raw SQL queries against database.';
        break;
      case 'reports':
        titleEl.textContent = 'Department Report Generator';
        subtitleEl.textContent = 'Compile and generate print-ready PDF briefs and dossiers.';
        break;
      case 'users':
        titleEl.textContent = 'User & Officer Management';
        subtitleEl.textContent = 'Manage system access levels and register new officer credentials.';
        this.loadUsers();
        break;
    }
    
    lucide.createIcons();
  }

  // ---------------- DATA RETRIEVAL (GET ACTIONS) ----------------

  // 1. Dashboard data & graphs
  async loadDashboardData() {
    try {
      const response = await fetch(`${this.apiUrl}/api/dashboard/stats`, {
        headers: { 'Authorization': `Bearer ${this.token}` }
      });
      if (!response.ok) return;
      const data = await response.json();
      
      // Load Counters
      document.getElementById('stat-total-cases').textContent = data.stats.totalCases;
      document.getElementById('stat-active-cases').textContent = data.stats.activeCases;
      document.getElementById('stat-closed-cases').textContent = data.stats.closedCases;
      document.getElementById('stat-criminals').textContent = data.stats.totalCriminals;
      document.getElementById('stat-victims').textContent = data.stats.totalVictims;

      // Render recent cases table
      const tbody = document.getElementById('recent-cases-table');
      tbody.innerHTML = '';
      if (data.recentReports.length === 0) {
        tbody.innerHTML = `<tr><td colspan="4" class="placeholder-text">No cases recorded.</td></tr>`;
      } else {
        data.recentReports.forEach(c => {
          const row = document.createElement('tr');
          const dateStr = new Date(c.date_reported).toLocaleDateString();
          const badgeClass = c.status === 'Active' ? 'badge-active' : 'badge-closed';
          row.innerHTML = `
            <td><strong>${c.case_id}</strong></td>
            <td>${c.crime_type}</td>
            <td>${dateStr}</td>
            <td><span class="badge ${badgeClass}">${c.status}</span></td>
          `;
          tbody.appendChild(row);
        });
      }

      // Render logs timeline
      const timeline = document.getElementById('recent-logs-timeline');
      timeline.innerHTML = '';
      if (data.recentLogs.length === 0) {
        timeline.innerHTML = `<span class="placeholder-text">No audits available.</span>`;
      } else {
        data.recentLogs.forEach(l => {
          const timeStr = new Date(l.date_logged).toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' });
          const isClosed = l.note.toLowerCase().includes('closed');
          const item = document.createElement('div');
          item.className = `timeline-item ${isClosed ? 'closed' : ''}`;
          item.innerHTML = `
            <div class="timeline-header">
              <span class="timeline-case">${l.case_id} (${l.crime_type})</span>
              <span class="timeline-time">${timeStr}</span>
            </div>
            <div class="timeline-body">${l.note}</div>
          `;
          timeline.appendChild(item);
        });
      }

      // Render Chart.js figures
      this.renderCharts(data.charts);

    } catch (err) {
      console.error('Error fetching dashboard stats:', err);
    }
  }

  renderCharts(chartData) {
    // 1. Crime Types Distribution Chart
    const crimeCtx = document.getElementById('crimeTypesChart').getContext('2d');
    if (this.charts.crimeTypes) this.charts.crimeTypes.destroy();
    
    const typesLabels = chartData.crimeStats.map(item => item.crime_type);
    const typesCounts = chartData.crimeStats.map(item => item.count);
    
    // Fallback if empty
    if (typesLabels.length === 0) {
      typesLabels.push('None');
      typesCounts.push(0);
    }

    const typeColors = [
      '#06b6d4', // Cyan
      '#8b5cf6', // Purple
      '#ef4444', // Red
      '#10b981', // Green
      '#f59e0b', // Yellow
      '#3b82f6'  // Blue
    ];

    this.charts.crimeTypes = new Chart(crimeCtx, {
      type: 'doughnut',
      data: {
        labels: typesLabels,
        datasets: [{
          data: typesCounts,
          backgroundColor: typeColors.slice(0, typesLabels.length),
          borderWidth: 1,
          borderColor: '#1e293b'
        }]
      },
      options: {
        responsive: true,
        maintainAspectRatio: false,
        plugins: {
          legend: {
            position: 'right',
            labels: { color: '#94a3b8', font: { family: 'Outfit', size: 12 } }
          }
        }
      }
    });

    // 2. Case Resolution Chart (Active vs Closed)
    const statusCtx = document.getElementById('caseStatusChart').getContext('2d');
    if (this.charts.caseStatus) this.charts.caseStatus.destroy();
    
    const statusLabels = chartData.statusStats.map(item => item.status);
    const statusCounts = chartData.statusStats.map(item => item.count);

    if (statusLabels.length === 0) {
      statusLabels.push('No Cases');
      statusCounts.push(0);
    }

    const statusColors = statusLabels.map(label => label === 'Active' ? '#ef4444' : '#10b981');

    this.charts.caseStatus = new Chart(statusCtx, {
      type: 'bar',
      data: {
        labels: statusLabels,
        datasets: [{
          label: 'Case Volume',
          data: statusCounts,
          backgroundColor: statusColors,
          borderWidth: 1,
          borderColor: '#1e293b',
          borderRadius: 4
        }]
      },
      options: {
        responsive: true,
        maintainAspectRatio: false,
        plugins: {
          legend: { display: false }
        },
        scales: {
          y: {
            grid: { color: 'rgba(255,255,255,0.05)' },
            ticks: { color: '#94a3b8', font: { family: 'Outfit' }, stepSize: 1 }
          },
          x: {
            grid: { display: false },
            ticks: { color: '#94a3b8', font: { family: 'Outfit' } }
          }
        }
      }
    });
  }

  // 2. Cases Manager list
  async loadCases() {
    const searchVal = document.getElementById('case-search').value;
    try {
      const response = await fetch(`${this.apiUrl}/api/cases?search=${encodeURIComponent(searchVal)}`, {
        headers: { 'Authorization': `Bearer ${this.token}` }
      });
      if (!response.ok) return;
      const cases = await response.json();
      this.casesList = cases;
      
      const tbody = document.getElementById('cases-table-body');
      tbody.innerHTML = '';
      
      if (cases.length === 0) {
        tbody.innerHTML = `<tr><td colspan="6" class="placeholder-text" style="text-align: center; padding: 30px;">No matching cases found.</td></tr>`;
      } else {
        cases.forEach(c => {
          const row = document.createElement('tr');
          const dateStr = new Date(c.date_reported).toLocaleDateString() + ' ' + new Date(c.date_reported).toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' });
          const badgeClass = c.status === 'Active' ? 'badge-active' : 'badge-closed';
          const criminals = c.criminal_names ? c.criminal_names : '<span class="placeholder-text">None</span>';
          
          row.innerHTML = `
            <td><strong>${c.case_id}</strong></td>
            <td>${c.crime_type}</td>
            <td>${dateStr}</td>
            <td>${criminals}</td>
            <td><span class="badge ${badgeClass}">${c.status}</span></td>
            <td class="actions-cell">
              <button class="btn-icon view-icon" title="View Details" onclick="app.viewCaseDetail('${c.case_id}')">
                <i data-lucide="eye"></i>
              </button>
            </td>
          `;
          tbody.appendChild(row);
        });
      }
      lucide.createIcons();
    } catch (err) {
      console.error(err);
    }
  }

  // 3. Criminals Database list
  async loadCriminals() {
    try {
      const response = await fetch(`${this.apiUrl}/api/criminals`, {
        headers: { 'Authorization': `Bearer ${this.token}` }
      });
      if (!response.ok) return;
      const criminals = await response.json();
      this.criminalsList = criminals;
      this.renderCriminalsTable(criminals);
    } catch (err) {
      console.error(err);
    }
  }

  renderCriminalsTable(criminals) {
    const tbody = document.getElementById('criminals-table-body');
    tbody.innerHTML = '';
    
    if (criminals.length === 0) {
      tbody.innerHTML = `<tr><td colspan="6" class="placeholder-text" style="text-align: center; padding: 30px;">No criminal records.</td></tr>`;
    } else {
      criminals.forEach(c => {
        const row = document.createElement('tr');
        row.innerHTML = `
          <td><strong>#${c.criminal_id}</strong></td>
          <td>${c.name}</td>
          <td>${c.age}</td>
          <td>${c.address}</td>
          <td><span class="badge bg-purple">${c.crime_type}</span></td>
          <td class="actions-cell">
            <button class="btn-icon edit-icon" title="Edit Profile" onclick="app.openEditCriminal(${JSON.stringify(c).replace(/"/g, '&quot;')})">
              <i data-lucide="edit-3"></i>
            </button>
            <button class="btn-icon delete-icon" title="Delete Record" onclick="app.deleteCriminal(${c.criminal_id})">
              <i data-lucide="trash-2"></i>
            </button>
          </td>
        `;
        tbody.appendChild(row);
      });
    }
    lucide.createIcons();
  }

  filterCriminals() {
    const query = document.getElementById('criminal-search').value.toLowerCase();
    const filtered = this.criminalsList.filter(c => 
      c.name.toLowerCase().includes(query) || 
      c.crime_type.toLowerCase().includes(query) ||
      c.address.toLowerCase().includes(query)
    );
    this.renderCriminalsTable(filtered);
  }

  // 4. Victims list
  async loadVictims() {
    try {
      const response = await fetch(`${this.apiUrl}/api/victims`, {
        headers: { 'Authorization': `Bearer ${this.token}` }
      });
      if (!response.ok) return;
      const victims = await response.json();
      this.victimsList = victims;
      this.renderVictimsTable(victims);
    } catch (err) {
      console.error(err);
    }
  }

  renderVictimsTable(victims) {
    const tbody = document.getElementById('victims-table-body');
    tbody.innerHTML = '';
    
    if (victims.length === 0) {
      tbody.innerHTML = `<tr><td colspan="7" class="placeholder-text" style="text-align: center; padding: 30px;">No victims recorded.</td></tr>`;
    } else {
      victims.forEach(v => {
        const row = document.createElement('tr');
        const badgeClass = v.case_status === 'Active' ? 'badge-active' : 'badge-closed';
        row.innerHTML = `
          <td><strong>#${v.victim_id}</strong></td>
          <td>${v.name}</td>
          <td>${v.age || 'N/A'}</td>
          <td>${v.contact}</td>
          <td>${v.address || 'N/A'}</td>
          <td><a href="#" class="case-link" onclick="app.viewCaseDetail('${v.case_id}')"><strong>${v.case_id}</strong></a></td>
          <td><span class="badge ${badgeClass}">${v.case_status || 'N/A'}</span></td>
        `;
        tbody.appendChild(row);
      });
    }
    lucide.createIcons();
  }

  filterVictims() {
    const query = document.getElementById('victim-search').value.toLowerCase();
    const filtered = this.victimsList.filter(v => 
      v.name.toLowerCase().includes(query) || 
      v.case_id.toLowerCase().includes(query)
    );
    this.renderVictimsTable(filtered);
  }

  // ---------------- CASE ACTIONS (CREATE, VIEW DETAILS, LOGS, UPDATE) ----------------

  async openNewCaseModal() {
    await this.populateCaseCriminalList();
    this.openModal('modal-case');
  }

  async populateCaseCriminalList(selectedId = null) {
    try {
      const response = await fetch(`${this.apiUrl}/api/criminals`, {
        headers: { 'Authorization': `Bearer ${this.token}` }
      });
      if (!response.ok) return;
      const criminals = await response.json();
      this.criminalsList = criminals;

      const container = document.getElementById('case-criminal-select-list');
      
      // Preserve currently checked IDs if we are just refreshing
      const checkedIds = Array.from(document.querySelectorAll('input[name="case-criminals"]:checked'))
                              .map(cb => Number(cb.value));
      if (selectedId) checkedIds.push(selectedId);

      container.innerHTML = '';
      
      if (criminals.length === 0) {
        container.innerHTML = `<span class="placeholder-text">Register criminals first in the Criminals tab.</span>`;
      } else {
        criminals.forEach(c => {
          const isChecked = checkedIds.includes(c.criminal_id);
          const item = document.createElement('label');
          item.className = 'checkbox-item';
          item.innerHTML = `
            <input type="checkbox" name="case-criminals" value="${c.criminal_id}" ${isChecked ? 'checked' : ''}>
            <span>${c.name} (${c.crime_type})</span>
          `;
          container.appendChild(item);
        });
      }
    } catch (err) {
      console.error(err);
    }
  }

  async handleRegisterCase(e) {
    e.preventDefault();
    const crime_type = document.getElementById('case-crime-type').value;
    const status = document.getElementById('case-status').value;
    const crime_details = document.getElementById('case-details').value;
    
    // Get checked criminals
    const criminal_ids = Array.from(document.querySelectorAll('input[name="case-criminals"]:checked'))
                              .map(cb => Number(cb.value));
                              
    // Victim details
    const victim_name = document.getElementById('case-victim-name').value;
    const victim_age = document.getElementById('case-victim-age').value;
    const victim_contact = document.getElementById('case-victim-contact').value;
    const victim_address = document.getElementById('case-victim-address').value;
    
    const body = {
      crime_type,
      status,
      crime_details,
      criminal_ids,
      victim_details: victim_name ? {
        name: victim_name,
        age: victim_age ? Number(victim_age) : null,
        contact: victim_contact,
        address: victim_address
      } : null
    };

    try {
      const response = await fetch(`${this.apiUrl}/api/cases`, {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
          'Authorization': `Bearer ${this.token}`
        },
        body: JSON.stringify(body)
      });
      
      if (response.ok) {
        alert('Case registered successfully');
        this.closeModal('modal-case');
        document.getElementById('case-form').reset();
        this.loadCases();
      } else {
        const data = await response.json();
        alert(data.error || 'Failed to register case');
      }
    } catch (err) {
      console.error(err);
    }
  }

  // Show detailed case file modal
  async viewCaseDetail(caseId) {
    this.activeDetailedCaseId = caseId;
    try {
      const response = await fetch(`${this.apiUrl}/api/cases/${caseId}`, {
        headers: { 'Authorization': `Bearer ${this.token}` }
      });
      if (!response.ok) return;
      const data = await response.json();

      // Set Case details in modal
      document.getElementById('detail-case-badge').textContent = data.case_id;
      document.getElementById('detail-case-title').textContent = data.crime_type + ' Case';
      document.getElementById('detail-case-description').textContent = data.crime_details;
      document.getElementById('detail-case-type').textContent = data.crime_type;
      
      const dateStr = new Date(data.date_reported).toLocaleDateString() + ' ' + new Date(data.date_reported).toLocaleTimeString();
      document.getElementById('detail-case-date').textContent = dateStr;
      
      const statusEl = document.getElementById('detail-case-status');
      statusEl.textContent = data.status;
      statusEl.className = 'status-indicator badge ' + (data.status === 'Active' ? 'badge-active' : 'badge-closed');

      // Populate criminals chips
      const crimChips = document.getElementById('detail-case-criminals');
      crimChips.innerHTML = '';
      if (data.criminals.length === 0) {
        crimChips.innerHTML = `<span class="placeholder-text">No suspects linked.</span>`;
      } else {
        data.criminals.forEach(c => {
          const chip = document.createElement('div');
          chip.className = 'criminal-chip';
          chip.innerHTML = `<i data-lucide="shield-alert"></i> ${c.name} (Age: ${c.age})`;
          crimChips.appendChild(chip);
        });
      }

      // Populate victims table
      const victimsTbody = document.getElementById('detail-case-victims');
      victimsTbody.innerHTML = '';
      if (data.victims.length === 0) {
        victimsTbody.innerHTML = `<tr><td colspan="4" class="placeholder-text" style="text-align: center;">No victims registered.</td></tr>`;
      } else {
        data.victims.forEach(v => {
          const row = document.createElement('tr');
          row.innerHTML = `
            <td><strong>${v.name}</strong></td>
            <td>${v.age || 'N/A'}</td>
            <td>${v.contact}</td>
            <td>${v.address || 'N/A'}</td>
          `;
          victimsTbody.appendChild(row);
        });
      }

      // Populate timeline logs
      const logsTimeline = document.getElementById('detail-case-logs');
      logsTimeline.innerHTML = '';
      if (data.logs.length === 0) {
        logsTimeline.innerHTML = `<span class="placeholder-text">No logs found.</span>`;
      } else {
        data.logs.forEach(l => {
          const lDate = new Date(l.date_logged).toLocaleDateString() + ' ' + new Date(l.date_logged).toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' });
          const item = document.createElement('div');
          item.className = 'mini-log-item';
          item.innerHTML = `
            <div>${l.note}</div>
            <div class="mini-log-meta">${lDate}</div>
          `;
          logsTimeline.appendChild(item);
        });
      }

      // Show modal
      this.openModal('modal-case-detail');
      lucide.createIcons();

    } catch (err) {
      console.error(err);
    }
  }

  // Toggle case status between Active / Closed (Triggers DB schema trigger logging automatically!)
  async handleToggleCaseStatus() {
    if (!this.activeDetailedCaseId) return;
    
    // Find current status from DOM state
    const currentStatus = document.getElementById('detail-case-status').textContent.trim();
    const newStatus = currentStatus === 'Active' ? 'Closed' : 'Active';
    
    try {
      const response = await fetch(`${this.apiUrl}/api/cases/${this.activeDetailedCaseId}`, {
        method: 'PUT',
        headers: {
          'Content-Type': 'application/json',
          'Authorization': `Bearer ${this.token}`
        },
        body: JSON.stringify({ status: newStatus })
      });
      
      if (response.ok) {
        // Re-view details to load logs automatically triggered by DBMS trigger
        this.viewCaseDetail(this.activeDetailedCaseId);
        this.loadCases();
      } else {
        alert('Failed to update case status');
      }
    } catch (err) {
      console.error(err);
    }
  }

  // Add investigation log manual comment
  async handleAddCaseLog(e) {
    e.preventDefault();
    if (!this.activeDetailedCaseId) return;
    const note = document.getElementById('new-log-note').value;
    
    try {
      const response = await fetch(`${this.apiUrl}/api/cases/${this.activeDetailedCaseId}/logs`, {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
          'Authorization': `Bearer ${this.token}`
        },
        body: JSON.stringify({ note })
      });
      
      if (response.ok) {
        document.getElementById('new-log-note').value = '';
        this.viewCaseDetail(this.activeDetailedCaseId);
      } else {
        alert('Failed to add timeline entry');
      }
    } catch (err) {
      console.error(err);
    }
  }

  // Open modal to link a criminal to active details case
  async openLinkCriminalModal() {
    try {
      const response = await fetch(`${this.apiUrl}/api/criminals`, {
        headers: { 'Authorization': `Bearer ${this.token}` }
      });
      if (!response.ok) return;
      const criminals = await response.json();
      
      const select = document.getElementById('link-criminal-select');
      select.innerHTML = '<option value="">-- Choose Criminal --</option>';
      
      criminals.forEach(c => {
        const opt = document.createElement('option');
        opt.value = c.criminal_id;
        opt.textContent = `${c.name} (${c.crime_type})`;
        select.appendChild(opt);
      });
      
      this.openModal('modal-link-criminal');
    } catch (err) {
      console.error(err);
    }
  }

  // Associate a criminal to the case
  async handleLinkCriminal(e) {
    e.preventDefault();
    const criminal_id = document.getElementById('link-criminal-select').value;
    if (!criminal_id || !this.activeDetailedCaseId) return;
    
    try {
      const response = await fetch(`${this.apiUrl}/api/cases/${this.activeDetailedCaseId}/criminals`, {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
          'Authorization': `Bearer ${this.token}`
        },
        body: JSON.stringify({ criminal_id: Number(criminal_id) })
      });
      
      if (response.ok) {
        this.closeModal('modal-link-criminal');
        this.viewCaseDetail(this.activeDetailedCaseId);
        this.loadCases();
      } else {
        alert('Error linking criminal');
      }
    } catch (err) {
      console.error(err);
    }
  }

  // Open modal to add victim directly to this case
  openAddCaseVictimModal() {
    const select = document.getElementById('victim-case-id');
    select.innerHTML = `<option value="${this.activeDetailedCaseId}">${this.activeDetailedCaseId}</option>`;
    select.disabled = true;
    
    document.getElementById('victim-form').reset();
    this.openModal('modal-victim');
  }

  // ---------------- CRIMINAL MODULE (CRUD) ----------------
  
  openAddCriminalModal(isQuickAdd = false) {
    this.isQuickAdd = isQuickAdd;
    document.getElementById('criminal-modal-title').textContent = 'Add Criminal Record';
    document.getElementById('criminal-id-field').value = '';
    document.getElementById('criminal-form').reset();
    this.openModal('modal-criminal');
  }

  openEditCriminal(criminal) {
    document.getElementById('criminal-modal-title').textContent = 'Edit Criminal Record';
    document.getElementById('criminal-id-field').value = criminal.criminal_id;
    document.getElementById('criminal-name').value = criminal.name;
    document.getElementById('criminal-age').value = criminal.age;
    document.getElementById('criminal-address').value = criminal.address;
    document.getElementById('criminal-type').value = criminal.crime_type;
    this.openModal('modal-criminal');
  }

  async handleSaveCriminal(e) {
    e.preventDefault();
    const id = document.getElementById('criminal-id-field').value;
    const name = document.getElementById('criminal-name').value;
    const age = document.getElementById('criminal-age').value;
    const address = document.getElementById('criminal-address').value;
    const crime_type = document.getElementById('criminal-type').value;

    const body = { name, age: Number(age), address, crime_type };
    const method = id ? 'PUT' : 'POST';
    const endpoint = id ? `${this.apiUrl}/api/criminals/${id}` : `${this.apiUrl}/api/criminals`;

    try {
      const response = await fetch(endpoint, {
        method,
        headers: {
          'Content-Type': 'application/json',
          'Authorization': `Bearer ${this.token}`
        },
        body: JSON.stringify(body)
      });
      
      if (response.ok) {
        const data = await response.json();
        alert(id ? 'Criminal profile updated' : 'Criminal profile created');
        this.closeModal('modal-criminal');
        this.loadCriminals();

        // If this was a quick add from the case modal, refresh that list
        if (this.isQuickAdd) {
          this.populateCaseCriminalList(data.criminal_id);
          this.isQuickAdd = false;
        }
      } else {
        const data = await response.json();
        alert(data.error || 'Failed to save record');
      }
    } catch (err) {
      console.error(err);
    }
  }

  async deleteCriminal(id) {
    if (!confirm('Are you sure you want to permanently delete this criminal record? All links to cases will be cascade deleted.')) return;
    
    try {
      const response = await fetch(`${this.apiUrl}/api/criminals/${id}`, {
        method: 'DELETE',
        headers: { 'Authorization': `Bearer ${this.token}` }
      });
      if (response.ok) {
        alert('Criminal record deleted');
        this.loadCriminals();
      } else {
        alert('Error deleting record');
      }
    } catch (err) {
      console.error(err);
    }
  }

  // ---------------- VICTIM MODULE ----------------

  async openAddVictimModal() {
    try {
      // Fetch cases to link
      const response = await fetch(`${this.apiUrl}/api/cases`, {
        headers: { 'Authorization': `Bearer ${this.token}` }
      });
      if (!response.ok) return;
      const cases = await response.json();
      
      const select = document.getElementById('victim-case-id');
      select.innerHTML = '<option value="">-- Select Case --</option>';
      select.disabled = false;
      
      cases.forEach(c => {
        const opt = document.createElement('option');
        opt.value = c.case_id;
        opt.textContent = `${c.case_id} (${c.crime_type})`;
        select.appendChild(opt);
      });
      
      document.getElementById('victim-form').reset();
      this.openModal('modal-victim');
    } catch (err) {
      console.error(err);
    }
  }

  async handleSaveVictim(e) {
    e.preventDefault();
    const case_id = document.getElementById('victim-case-id').value;
    const name = document.getElementById('victim-name').value;
    const age = document.getElementById('victim-age').value;
    const contact = document.getElementById('victim-contact').value;
    const address = document.getElementById('victim-address').value;

    const body = {
      case_id,
      name,
      age: age ? Number(age) : null,
      contact,
      address
    };

    try {
      const response = await fetch(`${this.apiUrl}/api/victims`, {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
          'Authorization': `Bearer ${this.token}`
        },
        body: JSON.stringify(body)
      });
      
      if (response.ok) {
        alert('Victim record registered');
        this.closeModal('modal-victim');
        if (this.activeTab === 'victims') this.loadVictims();
        else if (this.activeDetailedCaseId) this.viewCaseDetail(this.activeDetailedCaseId);
      } else {
        const data = await response.json();
        alert(data.error || 'Failed to save victim');
      }
    } catch (err) {
      console.error(err);
    }
  }

  // ---------------- SQL TERMINAL CONSOLE ----------------

  setQuery(query) {
    document.getElementById('sql-query-input').value = query;
  }

  async handleRunQuery() {
    const query = document.getElementById('sql-query-input').value;
    const outputContainer = document.getElementById('sql-result-output');
    
    if (!query.trim()) return;
    
    outputContainer.innerHTML = '<span class="placeholder-text">Running query...</span>';
    
    try {
      const response = await fetch(`${this.apiUrl}/api/db/query`, {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
          'Authorization': `Bearer ${this.token}`
        },
        body: JSON.stringify({ sql: query })
      });
      
      const data = await response.json();
      
      if (!response.ok) {
        outputContainer.innerHTML = `<div class="sql-error-alert">SQL ERROR: ${data.error}</div>`;
        return;
      }
      
      if (data.type === 'select') {
        if (data.count === 0) {
          outputContainer.innerHTML = `<div class="sql-write-success">Query executed. 0 rows returned.</div>`;
          return;
        }
        
        // Render rows in a table format
        const keys = Object.keys(data.data[0]);
        let tableHtml = `<table class="mini-table"><thead><tr>`;
        keys.forEach(k => tableHtml += `<th>${k}</th>`);
        tableHtml += `</tr></thead><tbody>`;
        
        data.data.forEach(row => {
          tableHtml += `<tr>`;
          keys.forEach(k => tableHtml += `<td>${row[k] !== null ? row[k] : '<span class="placeholder-text">NULL</span>'}</td>`);
          tableHtml += `</tr>`;
        });
        
        tableHtml += `</tbody></table>`;
        outputContainer.innerHTML = `
          <div class="sql-write-success" style="margin-bottom: 10px;">Query success. ${data.count} rows returned.</div>
          <div style="overflow-x: auto;">${tableHtml}</div>
        `;
      } else {
        // write command success
        outputContainer.innerHTML = `
          <div class="sql-write-success">
            Query executed successfully.<br>
            Rows Affected: ${data.changes}<br>
            Last Inserted RowID: ${data.lastID || 'N/A'}
          </div>
        `;
      }
    } catch (err) {
      console.error(err);
      outputContainer.innerHTML = `<div class="sql-error-alert">Network error occurred executing query.</div>`;
    }
  }

  // ---------------- REPORT GENERATOR & PRINTING ----------------

  async generateReport(type) {
    const printContent = document.getElementById('print-content');
    document.getElementById('print-date-display').textContent = 'Date: ' + new Date().toLocaleDateString();
    
    printContent.innerHTML = '<h2>Compiling Report Data...</h2>';
    
    try {
      if (type === 'all-cases') {
        const response = await fetch(`${this.apiUrl}/api/cases`, {
          headers: { 'Authorization': `Bearer ${this.token}` }
        });
        const cases = await response.json();
        
        let html = `
          <div class="print-section">
            <h3 class="print-section-title">Department Case dossier summary</h3>
            <table class="print-table">
              <thead>
                <tr>
                  <th>Case ID</th>
                  <th>Crime Category</th>
                  <th>Date Reported</th>
                  <th>Associated Criminal Suspects</th>
                  <th>Status</th>
                </tr>
              </thead>
              <tbody>
        `;
        
        cases.forEach(c => {
          const dateStr = new Date(c.date_reported).toLocaleDateString();
          html += `
            <tr>
              <td><strong>${c.case_id}</strong></td>
              <td>${c.crime_type}</td>
              <td>${dateStr}</td>
              <td>${c.criminal_names || 'None'}</td>
              <td>${c.status.toUpperCase()}</td>
            </tr>
          `;
        });
        
        html += `</tbody></table></div>`;
        printContent.innerHTML = html;
        window.print();
        
      } else if (type === 'criminals') {
        const response = await fetch(`${this.apiUrl}/api/criminals`, {
          headers: { 'Authorization': `Bearer ${this.token}` }
        });
        const criminals = await response.json();
        
        let html = `
          <div class="print-section">
            <h3 class="print-section-title">National criminal Registry brief</h3>
            <table class="print-table">
              <thead>
                <tr>
                  <th>ID</th>
                  <th>Criminal Name</th>
                  <th>Age</th>
                  <th>Known Residence Address</th>
                  <th>Primary Crime Classification</th>
                </tr>
              </thead>
              <tbody>
        `;
        
        criminals.forEach(c => {
          html += `
            <tr>
              <td><strong>#${c.criminal_id}</strong></td>
              <td>${c.name}</td>
              <td>${c.age}</td>
              <td>${c.address}</td>
              <td>${c.crime_type}</td>
            </tr>
          `;
        });
        
        html += `</tbody></table></div>`;
        printContent.innerHTML = html;
        window.print();
        
      } else if (type === 'victims') {
        const response = await fetch(`${this.apiUrl}/api/victims`, {
          headers: { 'Authorization': `Bearer ${this.token}` }
        });
        const victims = await response.json();
        
        let html = `
          <div class="print-section">
            <h3 class="print-section-title">Victim Register Briefing</h3>
            <table class="print-table">
              <thead>
                <tr>
                  <th>ID</th>
                  <th>Victim Name</th>
                  <th>Age</th>
                  <th>Contact Information</th>
                  <th>Address</th>
                  <th>Linked Investigation ID</th>
                  <th>Case Status</th>
                </tr>
              </thead>
              <tbody>
        `;
        
        victims.forEach(v => {
          html += `
            <tr>
              <td><strong>#${v.victim_id}</strong></td>
              <td>${v.name}</td>
              <td>${v.age || 'N/A'}</td>
              <td>${v.contact}</td>
              <td>${v.address || 'N/A'}</td>
              <td>${v.case_id}</td>
              <td>${v.case_status || 'N/A'}</td>
            </tr>
          `;
        });
        
        html += `</tbody></table></div>`;
        printContent.innerHTML = html;
        window.print();
      }
    } catch (err) {
      console.error(err);
      alert('Error printing report.');
    }
  }

  // Print single case report directly from detailed modal
  async printSingleCaseReport() {
    if (!this.activeDetailedCaseId) return;
    const caseId = this.activeDetailedCaseId;
    const printContent = document.getElementById('print-content');
    
    document.getElementById('print-date-display').textContent = 'Date: ' + new Date().toLocaleDateString();
    printContent.innerHTML = '<h2>Compiling Incident Dossier...</h2>';
    
    try {
      const response = await fetch(`${this.apiUrl}/api/cases/${caseId}`, {
        headers: { 'Authorization': `Bearer ${this.token}` }
      });
      const data = await response.json();
      
      const dateStr = new Date(data.date_reported).toLocaleDateString() + ' ' + new Date(data.date_reported).toLocaleTimeString();
      
      let criminalsList = data.criminals.map(c => `<li>${c.name} (Age: ${c.age}, Address: ${c.address})</li>`).join('');
      if (!criminalsList) criminalsList = '<li>No suspects linked to file.</li>';
      
      let victimsTableRows = data.victims.map(v => `
        <tr>
          <td><strong>${v.name}</strong></td>
          <td>${v.age || 'N/A'}</td>
          <td>${v.contact}</td>
          <td>${v.address || 'N/A'}</td>
        </tr>
      `).join('');
      if (!victimsTableRows) victimsTableRows = `<tr><td colspan="4">No victims registered to incident.</td></tr>`;

      let timelineLogs = data.logs.map(l => `
        <tr style="border-bottom: 1px dashed #eee;">
          <td style="padding: 6px; font-size: 9pt;">${new Date(l.date_logged).toLocaleDateString() + ' ' + new Date(l.date_logged).toLocaleTimeString()}</td>
          <td style="padding: 6px; font-size: 9pt;">${l.note}</td>
        </tr>
      `).join('');

      const html = `
        <div class="print-section">
          <h3 class="print-section-title">Case File Particulars: ${data.case_id}</h3>
          
          <div class="print-grid">
            <div class="print-meta-item"><span class="print-meta-label">Incident ID:</span> ${data.case_id}</div>
            <div class="print-meta-item"><span class="print-meta-label">Crime Classification:</span> ${data.crime_type}</div>
            <div class="print-meta-item"><span class="print-meta-label">Date Reported:</span> ${dateStr}</div>
            <div class="print-meta-item"><span class="print-meta-label">File Status:</span> ${data.status.toUpperCase()}</div>
          </div>
          
          <h4 style="margin-top: 20px; font-weight: bold; border-bottom: 1px solid #ddd; padding-bottom: 4px;">Incident Details & Description</h4>
          <p class="print-desc" style="white-space: pre-wrap; font-style: italic; margin-top: 10px;">${data.crime_details}</p>
          
          <h4 style="margin-top: 25px; font-weight: bold;">Linked Suspects Directory</h4>
          <ul style="margin: 10px 0 20px 20px;">
            ${criminalsList}
          </ul>
          
          <h4 style="margin-top: 25px; font-weight: bold; margin-bottom: 10px;">Registered Victims</h4>
          <table class="print-table">
            <thead>
              <tr>
                <th>Name</th>
                <th>Age</th>
                <th>Contact</th>
                <th>Address</th>
              </tr>
            </thead>
            <tbody>
              ${victimsTableRows}
            </tbody>
          </table>

          <h4 style="margin-top: 25px; font-weight: bold; margin-bottom: 10px;">Audit Log History & Timeline</h4>
          <table style="width: 100%; border-collapse: collapse; border: 1px solid #ccc;">
            <thead>
              <tr style="background-color: #f2f2f2; border-bottom: 1px solid #ccc;">
                <th style="padding: 6px; text-align: left; font-size: 9pt;">Timestamp</th>
                <th style="padding: 6px; text-align: left; font-size: 9pt;">Log Description</th>
              </tr>
            </thead>
            <tbody>
              ${timelineLogs}
            </tbody>
          </table>
        </div>
      `;
      
      printContent.innerHTML = html;
      window.print();
    } catch (err) {
      console.error(err);
      alert('Error printing case dossier.');
    }
  }

  // ---------------- MODAL UTILITIES ----------------
  
  openModal(modalId) {
    document.getElementById(modalId).classList.remove('hidden');
  }

  closeModal(modalId) {
    document.getElementById(modalId).classList.add('hidden');
    // Clear disabled flags if active
    if (modalId === 'modal-victim') {
      document.getElementById('victim-case-id').disabled = false;
    }
  }

  // ---------------- EVENT HANDLERS SETUP ----------------
  
  setupEventListeners() {
    // Auth Forms
    document.getElementById('login-form').addEventListener('submit', (e) => this.handleLogin(e));
    document.getElementById('register-form').addEventListener('submit', (e) => this.handleRegister(e));
    
    // Auth Screen toggle links
    document.getElementById('show-register').addEventListener('click', (e) => {
      e.preventDefault();
      document.getElementById('login-form').classList.add('hidden');
      document.getElementById('register-form').classList.remove('hidden');
      lucide.createIcons();
    });
    document.getElementById('show-login').addEventListener('click', (e) => {
      e.preventDefault();
      document.getElementById('register-form').classList.add('hidden');
      document.getElementById('login-form').classList.remove('hidden');
      lucide.createIcons();
    });
    
    // Nav Bar Item click
    document.querySelectorAll('.nav-item').forEach(item => {
      item.addEventListener('click', (e) => {
        e.preventDefault();
        const tab = item.getAttribute('data-tab');
        this.switchTab(tab);
      });
    });

    // Logout
    document.getElementById('logout-btn').addEventListener('click', () => this.logout());

    // Register Case trigger modals & submissions
    document.getElementById('btn-new-case').addEventListener('click', () => this.openNewCaseModal());
    document.getElementById('case-form').addEventListener('submit', (e) => this.handleRegisterCase(e));

    // Case Details Modal Events
    document.getElementById('btn-toggle-case-status').addEventListener('click', () => this.handleToggleCaseStatus());
    document.getElementById('add-log-form').addEventListener('submit', (e) => this.handleAddCaseLog(e));
    document.getElementById('btn-link-criminal-modal').addEventListener('click', () => this.openLinkCriminalModal());
    document.getElementById('link-criminal-form').addEventListener('submit', (e) => this.handleLinkCriminal(e));
    document.getElementById('btn-add-case-victim-modal').addEventListener('click', () => this.openAddCaseVictimModal());
    document.getElementById('btn-print-case-report').addEventListener('click', () => this.printSingleCaseReport());

    // Criminals Modal Events
    document.getElementById('btn-new-criminal').addEventListener('click', () => this.openAddCriminalModal());
    document.getElementById('criminal-form').addEventListener('submit', (e) => this.handleSaveCriminal(e));

    // Victims Modal Events
    document.getElementById('btn-new-victim').addEventListener('click', () => this.openAddVictimModal());
    document.getElementById('victim-form').addEventListener('submit', (e) => this.handleSaveVictim(e));

    // SQL Console Events
    document.getElementById('btn-run-query').addEventListener('click', () => this.handleRunQuery());

    // User Management Events
    document.getElementById('btn-new-user').addEventListener('click', () => this.openAddUserModal());
    document.getElementById('user-form').addEventListener('submit', (e) => this.handleSaveUser(e));
  }

  // ---------------- USER MODULE (ADMIN) ----------------

  async loadUsers() {
    try {
      const response = await fetch(`${this.apiUrl}/api/users`, {
        headers: { 'Authorization': `Bearer ${this.token}` }
      });
      if (!response.ok) return;
      const users = await response.json();
      this.usersList = users;
      this.renderUsersTable(users);
    } catch (err) {
      console.error(err);
    }
  }

  renderUsersTable(users) {
    const tbody = document.getElementById('users-table-body');
    tbody.innerHTML = '';

    if (users.length === 0) {
      tbody.innerHTML = `<tr><td colspan="5" class="placeholder-text" style="text-align: center; padding: 30px;">No user accounts found.</td></tr>`;
    } else {
      users.forEach(u => {
        const row = document.createElement('tr');
        const isSelf = this.user && u.user_id === this.user.user_id;

        row.innerHTML = `
          <td><strong>#${u.user_id}</strong></td>
          <td>${u.username}</td>
          <td>${u.name}</td>
          <td><span class="badge bg-cyan">${u.role.toUpperCase()}</span></td>
          <td class="actions-cell">
            ${isSelf ? '<span class="placeholder-text" style="font-size: 11px;">Current Session</span>' : `
              <button class="btn-icon delete-icon" title="Remove User" onclick="app.deleteUser(${u.user_id})">
                <i data-lucide="user-x"></i>
              </button>
            `}
          </td>
        `;
        tbody.appendChild(row);
      });
    }
    lucide.createIcons();
  }

  filterUsers() {
    const query = document.getElementById('user-search').value.toLowerCase();
    const filtered = this.usersList.filter(u => 
      u.username.toLowerCase().includes(query) || 
      u.name.toLowerCase().includes(query)
    );
    this.renderUsersTable(filtered);
  }

  openAddUserModal() {
    document.getElementById('user-form').reset();
    this.openModal('modal-user');
  }

  async handleSaveUser(e) {
    e.preventDefault();
    const username = document.getElementById('user-username').value;
    const password = document.getElementById('user-password').value;

    try {
      const response = await fetch(`${this.apiUrl}/api/auth/register`, {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
          'Authorization': `Bearer ${this.token}`
        },
        body: JSON.stringify({ username, password })
      });

      if (response.ok) {
        alert('Officer account created successfully');
        this.closeModal('modal-user');
        this.loadUsers();
      } else {
        const data = await response.json();
        alert(data.error || 'Failed to create account');
      }
    } catch (err) {
      console.error(err);
    }
  }

  async deleteUser(id) {
    if (!confirm('Are you sure you want to remove this officer account? They will lose all access to the system.')) return;

    try {
      const response = await fetch(`${this.apiUrl}/api/users/${id}`, {
        method: 'DELETE',
        headers: { 'Authorization': `Bearer ${this.token}` }
      });
      if (response.ok) {
        alert('Officer account removed');
        this.loadUsers();
      } else {
        alert('Error removing account');
      }
    } catch (err) {
      console.error(err);
    }
  }
}

// Instantiate App
const app = new AegisApp();
document.addEventListener('DOMContentLoaded', () => app.init());
