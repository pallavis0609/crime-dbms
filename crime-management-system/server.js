const express = require('express');
const cors = require('cors');
const jwt = require('jsonwebtoken');
const bcrypt = require('bcryptjs');
const path = require('path');
const db = require('./database');

const app = express();
const PORT = process.env.PORT || 5000;
const JWT_SECRET = process.env.JWT_SECRET || 'crime-system-secret-key-998877';

app.use(cors());
app.use(express.json());
app.use(express.static(path.join(__dirname, 'public')));

// Promise-based SQL helpers for clean async/await
const dbRun = (sql, params = []) => new Promise((resolve, reject) => {
  db.run(sql, params, function (err) {
    if (err) reject(err);
    else resolve({ id: this.lastID, changes: this.changes });
  });
});

const dbGet = (sql, params = []) => new Promise((resolve, reject) => {
  db.get(sql, params, (err, row) => {
    if (err) reject(err);
    else resolve(row);
  });
});

const dbAll = (sql, params = []) => new Promise((resolve, reject) => {
  db.all(sql, params, (err, rows) => {
    if (err) reject(err);
    else resolve(rows);
  });
});

// Middleware: Authenticate JWT Token
const authenticateToken = (req, res, next) => {
  const authHeader = req.headers['authorization'];
  const token = authHeader && authHeader.split(' ')[1];
  
  if (!token) return res.status(401).json({ error: 'Access token required' });
  
  jwt.verify(token, JWT_SECRET, (err, user) => {
    if (err) return res.status(403).json({ error: 'Invalid or expired token' });
    req.user = user;
    next();
  });
};

// ---------------- AUTH API ROUTES ----------------

// Register User
app.post('/api/auth/register', async (req, res) => {
  const { username, password, name } = req.body;
  const finalName = name || username;
  if (!username || !password) {
    return res.status(400).json({ error: 'Please provide username and password' });
  }
  try {
    const userExists = await dbGet('SELECT * FROM users WHERE username = ?', [username]);
    if (userExists) {
      return res.status(400).json({ error: 'Username is already taken' });
    }
    const password_hash = await bcrypt.hash(password, 10);
    await dbRun('INSERT INTO users (username, password_hash, name) VALUES (?, ?, ?)', [username, password_hash, finalName]);
    res.status(201).json({ message: 'User registered successfully' });
  } catch (err) {
    console.error(err);
    res.status(500).json({ error: 'Database error' });
  }
});

// Login User
app.post('/api/auth/login', async (req, res) => {
  const { username, password } = req.body;
  if (!username || !password) {
    return res.status(400).json({ error: 'Please provide username and password' });
  }
  try {
    const user = await dbGet('SELECT * FROM users WHERE username = ?', [username]);
    if (!user) {
      return res.status(400).json({ error: 'Invalid username or password' });
    }
    const isMatch = await bcrypt.compare(password, user.password_hash);
    if (!isMatch) {
      return res.status(400).json({ error: 'Invalid username or password' });
    }
    const token = jwt.sign({ user_id: user.user_id, username: user.username, role: user.role }, JWT_SECRET, { expiresIn: '2h' });
    res.json({ token, user: { user_id: user.user_id, username: user.username, name: user.name, role: user.role } });
  } catch (err) {
    console.error(err);
    res.status(500).json({ error: 'Database error' });
  }
});

// Get User Profile
app.get('/api/auth/me', authenticateToken, async (req, res) => {
  try {
    const user = await dbGet('SELECT user_id, username, name, role FROM users WHERE user_id = ?', [req.user.user_id]);
    res.json(user);
  } catch (err) {
    res.status(500).json({ error: 'Database error' });
  }
});

// Get all users (Admin only ideally, but we keep it simple)
app.get('/api/users', authenticateToken, async (req, res) => {
  try {
    const users = await dbAll('SELECT user_id, username, name, role FROM users ORDER BY username ASC');
    res.json(users);
  } catch (err) {
    res.status(500).json({ error: 'Database error' });
  }
});

// Delete user
app.delete('/api/users/:id', authenticateToken, async (req, res) => {
  const userId = req.params.id;
  try {
    // Prevent deleting the last admin or yourself if we wanted to be safe
    await dbRun('DELETE FROM users WHERE user_id = ?', [userId]);
    res.json({ message: 'User deleted successfully' });
  } catch (err) {
    res.status(500).json({ error: 'Database error' });
  }
});

// ---------------- DASHBOARD DATA ROUTE ----------------

app.get('/api/dashboard/stats', authenticateToken, async (req, res) => {
  try {
    const totalCases = await dbGet('SELECT COUNT(*) as count FROM cases');
    const activeCases = await dbGet("SELECT COUNT(*) as count FROM cases WHERE status = 'Active'");
    const closedCases = await dbGet("SELECT COUNT(*) as count FROM cases WHERE status = 'Closed'");
    const totalCriminals = await dbGet('SELECT COUNT(*) as count FROM criminals');
    const totalVictims = await dbGet('SELECT COUNT(*) as count FROM victims');
    
    const recentReports = await dbAll('SELECT * FROM cases ORDER BY date_reported DESC LIMIT 5');
    const recentLogs = await dbAll('SELECT cl.*, c.crime_type FROM case_logs cl JOIN cases c ON cl.case_id = c.case_id ORDER BY cl.date_logged DESC LIMIT 8');
    
    // Aggregations for statistics charts
    const crimeStats = await dbAll('SELECT crime_type, COUNT(*) as count FROM cases GROUP BY crime_type');
    const statusStats = await dbAll('SELECT status, COUNT(*) as count FROM cases GROUP BY status');

    res.json({
      stats: {
        totalCases: totalCases.count,
        activeCases: activeCases.count,
        closedCases: closedCases.count,
        totalCriminals: totalCriminals.count,
        totalVictims: totalVictims.count
      },
      recentReports,
      recentLogs,
      charts: {
        crimeStats,
        statusStats
      }
    });
  } catch (err) {
    console.error(err);
    res.status(500).json({ error: 'Database error' });
  }
});

// ---------------- CASES ENDPOINTS ----------------

// Get all cases with join to get associated criminals
app.get('/api/cases', authenticateToken, async (req, res) => {
  const { search } = req.query;
  try {
    let query = `
      SELECT c.*, 
             GROUP_CONCAT(cr.name, ', ') as criminal_names,
             GROUP_CONCAT(cr.criminal_id, ',') as criminal_ids
      FROM cases c
      LEFT JOIN case_criminals cc ON c.case_id = cc.case_id
      LEFT JOIN criminals cr ON cc.criminal_id = cr.criminal_id
    `;
    
    let params = [];
    if (search) {
      query += ` WHERE c.case_id LIKE ? OR cr.name LIKE ? OR c.crime_type LIKE ? `;
      const searchParam = `%${search}%`;
      params = [searchParam, searchParam, searchParam];
    }
    
    query += ` GROUP BY c.case_id ORDER BY c.date_reported DESC`;
    
    const cases = await dbAll(query, params);
    
    // Process list to make criminal ids an array
    const formattedCases = cases.map(c => ({
      ...c,
      criminal_ids: c.criminal_ids ? c.criminal_ids.split(',').map(Number) : []
    }));
    
    res.json(formattedCases);
  } catch (err) {
    console.error(err);
    res.status(500).json({ error: 'Database error' });
  }
});

// Get a single case file detailed information
app.get('/api/cases/:id', authenticateToken, async (req, res) => {
  const caseId = req.params.id;
  try {
    const caseDetails = await dbGet('SELECT * FROM cases WHERE case_id = ?', [caseId]);
    if (!caseDetails) return res.status(404).json({ error: 'Case not found' });
    
    const criminals = await dbAll(`
      SELECT cr.* FROM criminals cr
      JOIN case_criminals cc ON cr.criminal_id = cc.criminal_id
      WHERE cc.case_id = ?
    `, [caseId]);
    
    const victims = await dbAll('SELECT * FROM victims WHERE case_id = ?', [caseId]);
    const logs = await dbAll('SELECT * FROM case_logs WHERE case_id = ? ORDER BY date_logged DESC', [caseId]);
    
    res.json({
      ...caseDetails,
      criminals,
      victims,
      logs
    });
  } catch (err) {
    console.error(err);
    res.status(500).json({ error: 'Database error' });
  }
});

// Register new case
app.post('/api/cases', authenticateToken, async (req, res) => {
  const { crime_details, crime_type, status, criminal_ids, victim_details } = req.body;
  if (!crime_details || !crime_type) {
    return res.status(400).json({ error: 'Crime details and type are required' });
  }
  
  // Generate a unique sequential-like Case ID: CASE-XXXXXX
  const caseId = 'CASE-' + Math.floor(100000 + Math.random() * 900000);
  
  try {
    // 1. Insert Case
    await dbRun(
      'INSERT INTO cases (case_id, crime_details, crime_type, status) VALUES (?, ?, ?, ?)',
      [caseId, crime_details, crime_type, status || 'Active']
    );
    
    // 2. Associate criminals if provided
    if (Array.isArray(criminal_ids) && criminal_ids.length > 0) {
      const stmt = db.prepare('INSERT INTO case_criminals (case_id, criminal_id) VALUES (?, ?)');
      criminal_ids.forEach(cid => stmt.run([caseId, cid]));
      stmt.finalize();
    }
    
    // 3. Create victim if details provided
    if (victim_details && victim_details.name) {
      await dbRun(
        'INSERT INTO victims (case_id, name, age, contact, address) VALUES (?, ?, ?, ?, ?)',
        [caseId, victim_details.name, victim_details.age || null, victim_details.contact || '', victim_details.address || '']
      );
    }
    
    // 4. Create initial log
    await dbRun(
      'INSERT INTO case_logs (case_id, note) VALUES (?, ?)',
      [caseId, 'Case registered in system. Initial report entered.']
    );
    
    res.status(201).json({ message: 'Case registered successfully', case_id: caseId });
  } catch (err) {
    console.error(err);
    res.status(500).json({ error: 'Database error occurred during case registration' });
  }
});

// Update Case Status / Details (triggers database status log trigger)
app.put('/api/cases/:id', authenticateToken, async (req, res) => {
  const caseId = req.params.id;
  const { crime_details, crime_type, status } = req.body;
  try {
    const existing = await dbGet('SELECT * FROM cases WHERE case_id = ?', [caseId]);
    if (!existing) return res.status(404).json({ error: 'Case not found' });
    
    await dbRun(
      'UPDATE cases SET crime_details = ?, crime_type = ?, status = ? WHERE case_id = ?',
      [
        crime_details !== undefined ? crime_details : existing.crime_details,
        crime_type !== undefined ? crime_type : existing.crime_type,
        status !== undefined ? status : existing.status,
        caseId
      ]
    );
    
    res.json({ message: 'Case updated successfully' });
  } catch (err) {
    console.error(err);
    res.status(500).json({ error: 'Database error' });
  }
});

// Add manual investigation log / note to Case
app.post('/api/cases/:id/logs', authenticateToken, async (req, res) => {
  const caseId = req.params.id;
  const { note } = req.body;
  if (!note) return res.status(400).json({ error: 'Log note cannot be empty' });
  try {
    await dbRun('INSERT INTO case_logs (case_id, note) VALUES (?, ?)', [caseId, note]);
    res.status(201).json({ message: 'Log added successfully' });
  } catch (err) {
    console.error(err);
    res.status(500).json({ error: 'Database error' });
  }
});

// Link additional criminal to existing case
app.post('/api/cases/:id/criminals', authenticateToken, async (req, res) => {
  const caseId = req.params.id;
  const { criminal_id } = req.body;
  try {
    await dbRun('INSERT OR IGNORE INTO case_criminals (case_id, criminal_id) VALUES (?, ?)', [caseId, criminal_id]);
    
    const criminal = await dbGet('SELECT name FROM criminals WHERE criminal_id = ?', [criminal_id]);
    const crimName = criminal ? criminal.name : 'Unknown';
    await dbRun('INSERT INTO case_logs (case_id, note) VALUES (?, ?)', [caseId, `Criminal ${crimName} (ID: ${criminal_id}) linked to case`]);
    
    res.json({ message: 'Criminal associated successfully' });
  } catch (err) {
    console.error(err);
    res.status(500).json({ error: 'Database error' });
  }
});

// ---------------- CRIMINALS ENDPOINTS ----------------

// Get all criminals
app.get('/api/criminals', authenticateToken, async (req, res) => {
  try {
    const criminals = await dbAll('SELECT * FROM criminals ORDER BY name ASC');
    res.json(criminals);
  } catch (err) {
    res.status(500).json({ error: 'Database error' });
  }
});

// Add criminal
app.post('/api/criminals', authenticateToken, async (req, res) => {
  const { name, age, address, crime_type } = req.body;
  if (!name || !crime_type) {
    return res.status(400).json({ error: 'Name and crime type are required' });
  }
  try {
    const result = await dbRun(
      'INSERT INTO criminals (name, age, address, crime_type) VALUES (?, ?, ?, ?)',
      [name, age || null, address || '', crime_type]
    );
    res.status(201).json({ message: 'Criminal record added successfully', criminal_id: result.id });
  } catch (err) {
    console.error(err);
    res.status(500).json({ error: 'Database error' });
  }
});

// Edit criminal
app.put('/api/criminals/:id', authenticateToken, async (req, res) => {
  const criminalId = req.params.id;
  const { name, age, address, crime_type } = req.body;
  try {
    const existing = await dbGet('SELECT * FROM criminals WHERE criminal_id = ?', [criminalId]);
    if (!existing) return res.status(404).json({ error: 'Criminal record not found' });
    
    await dbRun(
      'UPDATE criminals SET name = ?, age = ?, address = ?, crime_type = ? WHERE criminal_id = ?',
      [
        name !== undefined ? name : existing.name,
        age !== undefined ? age : existing.age,
        address !== undefined ? address : existing.address,
        crime_type !== undefined ? crime_type : existing.crime_type,
        criminalId
      ]
    );
    res.json({ message: 'Criminal record updated successfully' });
  } catch (err) {
    console.error(err);
    res.status(500).json({ error: 'Database error' });
  }
});

// Delete criminal
app.delete('/api/criminals/:id', authenticateToken, async (req, res) => {
  const criminalId = req.params.id;
  try {
    await dbRun('DELETE FROM criminals WHERE criminal_id = ?', [criminalId]);
    res.json({ message: 'Criminal record deleted successfully' });
  } catch (err) {
    console.error(err);
    res.status(500).json({ error: 'Database error' });
  }
});

// ---------------- VICTIMS ENDPOINTS ----------------

// Get all victims
app.get('/api/victims', authenticateToken, async (req, res) => {
  try {
    const victims = await dbAll('SELECT v.*, c.crime_type, c.status as case_status FROM victims v LEFT JOIN cases c ON v.case_id = c.case_id ORDER BY v.victim_id DESC');
    res.json(victims);
  } catch (err) {
    res.status(500).json({ error: 'Database error' });
  }
});

// Add victim
app.post('/api/victims', authenticateToken, async (req, res) => {
  const { case_id, name, age, contact, address } = req.body;
  if (!name || !case_id) {
    return res.status(400).json({ error: 'Victim name and Case ID are required' });
  }
  try {
    const caseExists = await dbGet('SELECT case_id FROM cases WHERE case_id = ?', [case_id]);
    if (!caseExists) return res.status(400).json({ error: 'Invalid Case ID. Case does not exist' });
    
    const result = await dbRun(
      'INSERT INTO victims (case_id, name, age, contact, address) VALUES (?, ?, ?, ?, ?)',
      [case_id, name, age || null, contact || '', address || '']
    );
    
    await dbRun('INSERT INTO case_logs (case_id, note) VALUES (?, ?)', [case_id, `Victim details for ${name} registered in system`]);
    
    res.status(201).json({ message: 'Victim record added successfully', victim_id: result.id });
  } catch (err) {
    console.error(err);
    res.status(500).json({ error: 'Database error' });
  }
});

// ---------------- SQL CONSOLE (DBMS SHOWCASE) ----------------

app.post('/api/db/query', authenticateToken, async (req, res) => {
  const { sql } = req.body;
  if (!sql) return res.status(400).json({ error: 'SQL query cannot be empty' });
  
  const cleanSql = sql.trim();
  const isSelect = cleanSql.toLowerCase().startsWith('select') || cleanSql.toLowerCase().startsWith('explain') || cleanSql.toLowerCase().startsWith('pragma');
  
  try {
    if (isSelect) {
      const rows = await dbAll(cleanSql);
      res.json({ type: 'select', data: rows, count: rows.length });
    } else {
      // DDL or DML query (e.g. update, insert, delete, create)
      const result = await dbRun(cleanSql);
      res.json({ type: 'write', message: 'Query executed successfully', changes: result.changes, lastID: result.id });
    }
  } catch (err) {
    res.status(400).json({ error: err.message });
  }
});

// Handle React/SPA Routing - serve frontend index.html for all other routes
app.get('*', (req, res) => {
  res.sendFile(path.join(__dirname, 'public', 'index.html'));
});

app.listen(PORT, () => {
  console.log(`Crime Management Server running on port ${PORT}: http://localhost:${PORT}`);
});
