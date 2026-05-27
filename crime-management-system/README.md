# AEGIS - Crime Management System (DBMS Project)

Aegis is a responsive, full-stack **Crime Management System (CMS)** designed for police departments and federal investigation bureaus. It is built as a complete database systems project, highlighting direct relational database operations, foreign key constraints, automated status logs (via database triggers), and printable reports.

## Key Features

1. **Secure Officer Auth**: Single-page application login and registration for investigation officers.
2. **Dynamic Operations Dashboard**:
   - Live metrics summary of Active vs. Closed cases, total criminals, and victims.
   - Dynamic data visualization utilizing **Chart.js** CDN (Crime Type breakdown, Case Resolution ratios).
   - Real-time recent reports list.
   - **System Audit Trail**: Feed logging system-wide modifications.
3. **Criminal profiles (CRUD)**: Add, edit, delete, and browse criminal records.
4. **Victim Registry**: Register victim contacts and link them securely to incident ID files.
5. **Incident Cases Ledger**:
   - Auto-generates unique sequential Case IDs (e.g. `CASE-894723`).
   - Associate multiple suspects/criminals to an incident.
   - Register associated victims.
   - Search by Case ID or Criminal Name using relational SQL JOINs.
   - Status Toggle: Active/Closed toggles automatically fire a SQLite Database Trigger.
6. **Print-Ready Briefings**: Generates printable dossiers, criminal registers, and case lists using tailored CSS `@media print` stylesheets.
7. **Interactive SQL Terminal**: A built-in developer console allowing evaluators to write raw SQL commands against the active database and render results in real-time tables.

---

## Technical Stack & DBMS Architecture

- **Database RDBMS**: **SQLite** (creates a local file: `database.sqlite`).
- **Backend API**: **Node.js** + **Express** server. Uses raw SQL commands via the `sqlite3` driver (no ORMs) to demonstrate database principles (JOINS, Aggregations, Triggers, Cascades).
- **Frontend SPA**: HTML5, Vanilla CSS3 (Dark Theme, Glassmorphism, animations), and JavaScript.
- **Libraries (via CDN)**: Chart.js (analytics), Lucide Icons (design vectors).

### DBMS Relational Schema

```
Users Table (Officer Authentications)
Criminals Table (Criminal Records Directory)
Cases Table (Incidents Ledger)
Case_Criminals Table (Junction table linking Cases M:N Criminals)
Victims Table (Victim Particulars linked 1:N to Cases)
Case_Logs Table (History logs updated manually or via Schema Trigger)
```

---

## Database Schema Highlights

### Database Trigger: Case Status Log
We enforce database-level logging utilizing an SQL Trigger:
```sql
CREATE TRIGGER IF NOT EXISTS log_case_status_update 
AFTER UPDATE OF status ON cases
BEGIN
  INSERT INTO case_logs (case_id, note)
  VALUES (NEW.case_id, 'Case status changed from ' || OLD.status || ' to ' || NEW.status);
END;
```

---

## Installation & Running Locally

1. Ensure you have [Node.js](https://nodejs.org/) installed (v18+ recommended).
2. Open your terminal in the `crime-management-system` folder.
3. Run the start command:
   ```bash
   npm start
   ```
4. Open your web browser and navigate to:
   ```
   http://localhost:5000
   ```
5. Log in with the pre-seeded admin credentials:
   - **Username**: `admin`
   - **Password**: `admin123`
