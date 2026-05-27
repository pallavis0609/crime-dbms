import React, { useContext, useEffect, useState } from 'react';
import { AuthContext } from '../context/AuthContext';
import { useNavigate } from 'react-router-dom';
import api from '../api/axios';
import { LogOut, Wallet, Bell, AlertTriangle } from 'lucide-react';

import AnalyticsChart from '../components/AnalyticsChart';
import TransactionHistory from '../components/TransactionHistory';
import SendMoneyForm from '../components/SendMoneyForm';

const Dashboard = () => {
  const { user, logout, fetchUser } = useContext(AuthContext);
  const [transactions, setTransactions] = useState([]);
  const [recentAlerts, setRecentAlerts] = useState([]);

  useEffect(() => {
    fetchTransactions();
  }, []);

  const fetchTransactions = async () => {
    try {
      const res = await api.get('/transactions');
      setTransactions(res.data);
      // Extra alerts processing
      const alerts = res.data.filter(t => t.riskLevel !== 'Low').slice(0, 5);
      setRecentAlerts(alerts);
    } catch (err) {
      console.error('Failed to fetch transactions', err);
    }
  };

  const handleTransactionSuccess = async (newBalance) => {
    await fetchUser(); 
    fetchTransactions(); 
  };

  return (
    <div className="dashboard-container">
      <header className="dashboard-header">
        <h1>FraudShield</h1>
        <div className="user-info">
          <span>Welcome, @{user?.username}</span>
          <button className="logout-btn" onClick={logout}>
            <LogOut size={16} /> Logout
          </button>
        </div>
      </header>

      <div className="dashboard-grid">
        {/* Balance Card */}
        <div className="dashboard-card">
          <div className="card-title">
            <Wallet size={18} /> Total Balance
          </div>
          <div className="balance-amount">
            ₹{user?.balance?.toLocaleString() || 0}
          </div>
          <p style={{ color: 'var(--text-secondary)', fontSize: 14 }}>
            Available and secure balance
          </p>
        </div>

        {/* Analytics Card */}
        <div className="dashboard-card" style={{ height: '220px' }}>
          <div className="card-title">Analytics</div>
          <div style={{ height: '150px' }}>
             <AnalyticsChart transactions={transactions} />
          </div>
        </div>

        {/* Send Money Form */}
        <div className="dashboard-card">
          <SendMoneyForm onTransactionSuccess={handleTransactionSuccess} />
        </div>

        {/* Recent Alerts */}
        <div className="dashboard-card">
          <div className="card-title">
            <Bell size={18} /> Recent Security Alerts
          </div>
          {recentAlerts.length === 0 ? (
            <p style={{ color: 'var(--text-secondary)' }}>No recent alerts. Your account is secure.</p>
          ) : (
            recentAlerts.map((alert, index) => (
              <div key={index} className={`alert-box alert-${alert.riskLevel.toLowerCase()}`}>
                <div style={{ display: 'flex', alignItems: 'center', gap: 8 }}>
                  <AlertTriangle size={16} />
                  <strong>{alert.riskLevel} Risk</strong>
                </div>
                <div style={{ marginTop: 4, color: 'var(--text-secondary)' }}>
                  {alert.message || `Suspicious transfer of ₹${alert.amount}`}
                </div>
              </div>
            ))
          )}
        </div>
      </div>

      {/* Transaction History */}
      <div className="dashboard-card" style={{ padding: '0' }}>
        <TransactionHistory transactions={transactions} />
      </div>
    </div>
  );
};

export default Dashboard;
