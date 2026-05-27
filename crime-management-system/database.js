const sqlite3 = require('sqlite3').verbose();
const path = require('path');
const bcrypt = require('bcryptjs');

const dbPath = path.join(__dirname, 'database.sqlite');
const db = new sqlite3.Database(dbPath, (err) => {
  if (err) {
    console.error('Error opening database:', err);
  } else {
    console.log('Connected to SQLite database at:', dbPath);
    db.run('PRAGMA foreign_keys = ON;', (err) => {
      if (err) console.error('Failed to enable foreign keys:', err);
    });
    initializeDatabase();
  }
});

function initializeDatabase() {
  db.serialize(() => {
    // 1. Users table (for Auth)
    db.run(`
      CREATE TABLE IF NOT EXISTS users (
        user_id INTEGER PRIMARY KEY AUTOINCREMENT,
        username TEXT UNIQUE NOT NULL,
        password_hash TEXT NOT NULL,
        name TEXT NOT NULL,
        role TEXT DEFAULT 'admin'
      )
    `);

    // 2. Criminals table
    db.run(`
      CREATE TABLE IF NOT EXISTS criminals (
        criminal_id INTEGER PRIMARY KEY AUTOINCREMENT,
        name TEXT NOT NULL,
        age INTEGER,
        address TEXT,
        crime_type TEXT NOT NULL
      )
    `);

    // 3. Cases table
    db.run(`
      CREATE TABLE IF NOT EXISTS cases (
        case_id TEXT PRIMARY KEY,
        crime_details TEXT NOT NULL,
        crime_type TEXT NOT NULL,
        date_reported DATETIME DEFAULT CURRENT_TIMESTAMP,
        status TEXT CHECK(status IN ('Active', 'Closed')) DEFAULT 'Active'
      )
    `);

    // 4. Case-Criminal junction table (Many-to-Many)
    db.run(`
      CREATE TABLE IF NOT EXISTS case_criminals (
        case_id TEXT,
        criminal_id INTEGER,
        PRIMARY KEY (case_id, criminal_id),
        FOREIGN KEY (case_id) REFERENCES cases(case_id) ON DELETE CASCADE,
        FOREIGN KEY (criminal_id) REFERENCES criminals(criminal_id) ON DELETE CASCADE
      )
    `);

    // 5. Victims table
    db.run(`
      CREATE TABLE IF NOT EXISTS victims (
        victim_id INTEGER PRIMARY KEY AUTOINCREMENT,
        case_id TEXT,
        name TEXT NOT NULL,
        age INTEGER,
        contact TEXT,
        address TEXT,
        FOREIGN KEY (case_id) REFERENCES cases(case_id) ON DELETE CASCADE
      )
    `);

    // 6. Case Logs table for triggers / auditing
    db.run(`
      CREATE TABLE IF NOT EXISTS case_logs (
        log_id INTEGER PRIMARY KEY AUTOINCREMENT,
        case_id TEXT,
        note TEXT NOT NULL,
        date_logged DATETIME DEFAULT CURRENT_TIMESTAMP,
        FOREIGN KEY (case_id) REFERENCES cases(case_id) ON DELETE CASCADE
      )
    `);

    // 7. Database Trigger for Case Status Updates
    db.run(`
      CREATE TRIGGER IF NOT EXISTS log_case_status_update 
      AFTER UPDATE OF status ON cases
      BEGIN
        INSERT INTO case_logs (case_id, note)
        VALUES (NEW.case_id, 'Case status changed from ' || OLD.status || ' to ' || NEW.status);
      END;
    `);

    // Seed Data
    seedData();
  });
}

function seedData() {
  // Check if admin user exists, if not seed one
  db.get('SELECT COUNT(*) as count FROM users', (err, row) => {
    if (err) return console.error('Error seeding users:', err);
    if (row.count === 0) {
      const adminPassHash = bcrypt.hashSync('admin123', 10);
      db.run(
        'INSERT INTO users (username, password_hash, name, role) VALUES (?, ?, ?, ?)',
        ['admin', adminPassHash, 'Administrator', 'admin'],
        (err) => {
          if (err) console.error('Error seeding admin user:', err);
          else console.log('Admin user seeded (admin / admin123)');
        }
      );
    }
  });

  // Seed sample criminals if table is empty
  db.get('SELECT COUNT(*) as count FROM criminals', (err, row) => {
    if (err) return console.error('Error seeding criminals:', err);
    if (row.count === 0) {
      const sampleCriminals = [
        ['Marcus Vance', 34, '142 Elm St, New York', 'Grand Theft'],
        ['Sarah Jenkins', 28, '789 Oak Ave, Brooklyn', 'Cyber Fraud'],
        ['Derrick Cole', 45, '55 Pine Rd, Queens', 'Armed Robbery'],
        ['Elena Rostova', 31, '202 Birch Blvd, Manhattan', 'Forgery']
      ];

      const stmt = db.prepare('INSERT INTO criminals (name, age, address, crime_type) VALUES (?, ?, ?, ?)');
      sampleCriminals.forEach(c => stmt.run(c));
      stmt.finalize((err) => {
        if (err) console.error('Error seeding criminals:', err);
        else {
          console.log('Sample criminals seeded.');
          seedCasesAndVictims();
        }
      });
    }
  });
}

function seedCasesAndVictims() {
  db.get('SELECT COUNT(*) as count FROM cases', (err, row) => {
    if (err) return console.error('Error seeding cases:', err);
    if (row.count === 0) {
      // Create cases
      const cases = [
        ['CASE-1001', 'Bank vault breach and safe theft of $250k.', 'Armed Robbery', 'Active'],
        ['CASE-1002', 'Phishing attack resulting in identity theft of over 100 corporate employees.', 'Cyber Fraud', 'Active'],
        ['CASE-1003', 'Counterfeit art ring selling fake paintings.', 'Forgery', 'Closed']
      ];

      const caseStmt = db.prepare('INSERT INTO cases (case_id, crime_details, crime_type, status) VALUES (?, ?, ?, ?)');
      cases.forEach(c => caseStmt.run(c));
      caseStmt.finalize((err) => {
        if (err) return console.error('Error seeding cases:', err);
        console.log('Sample cases seeded.');

        // Link cases to criminals in junction table
        db.run('INSERT INTO case_criminals (case_id, criminal_id) VALUES (?, ?)', ['CASE-1001', 3]); // Derrick Cole -> Armed Robbery
        db.run('INSERT INTO case_criminals (case_id, criminal_id) VALUES (?, ?)', ['CASE-1002', 2]); // Sarah Jenkins -> Cyber Fraud
        db.run('INSERT INTO case_criminals (case_id, criminal_id) VALUES (?, ?)', ['CASE-1003', 4]); // Elena Rostova -> Forgery

        // Seed victims
        const victims = [
          ['CASE-1001', 'First National Bank', 0, '212-555-0199', '100 Wall St, Manhattan'],
          ['CASE-1002', 'Jonathan Miller', 42, '718-555-0144', '342 Maple Dr, Brooklyn'],
          ['CASE-1003', 'Grace Gallery', 0, '212-555-0177', '58 Gallery Row, Manhattan']
        ];

        const victimStmt = db.prepare('INSERT INTO victims (case_id, name, age, contact, address) VALUES (?, ?, ?, ?, ?)');
        victims.forEach(v => victimStmt.run(v));
        victimStmt.finalize((err) => {
          if (err) console.error('Error seeding victims:', err);
          else console.log('Sample victims seeded.');
        });

        // Seed initial activity logs
        db.run('INSERT INTO case_logs (case_id, note) VALUES (?, ?)', ['CASE-1001', 'Case file opened. Primary suspect identified.']);
        db.run('INSERT INTO case_logs (case_id, note) VALUES (?, ?)', ['CASE-1002', 'Forensic digital logs retrieved. Internal firewall logs analyzed.']);
        db.run('INSERT INTO case_logs (case_id, note) VALUES (?, ?)', ['CASE-1003', 'Case resolved. Counterfeit art recovered and suspect convicted.']);
      });
    }
  });
}

module.exports = db;
