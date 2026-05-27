import React from 'react';
import { ArrowUpRight, ArrowDownRight, Activity } from 'lucide-react';

const WalletSummary = ({ user, transactions }) => {
  // Aggregate real outcomes
  const outcomeArr = transactions.filter(t => t.sender === user?.id || t.amount);
  const totalOutcome = outcomeArr.reduce((sum, t) => sum + t.amount, 0);

  const mockIncoming = 14400; // Fake incoming base salary
  const outcomeThisWeek = transactions.slice(0, 3).reduce((sum, t) => sum + t.amount, 0);

  return (
    <div>
      <div className="section-header" style={{ marginBottom: 15 }}>
        <h3 className="section-title">Wallet Summary</h3>
        <ArrowUpRight size={18} color="var(--text-secondary)" />
      </div>
      
      <div style={{ display: 'flex', gap: 15, marginBottom: 15 }}>
        <div className="wallet-stat-card" style={{ flex: 1, display: 'flex', alignItems: 'center', gap: 10, padding: 15 }}>
          <div className="stat-icon icon-orange" style={{ width: 30, height: 30, marginBottom: 0 }}>
            <ArrowUpRight size={14} color="white" />
          </div>
          <div>
            <div className="stat-label" style={{ marginBottom: 0 }}>Outcome</div>
            <div className="stat-value" style={{ fontSize: 13 }}>₹{totalOutcome.toLocaleString()}</div>
          </div>
        </div>
        <div className="wallet-stat-card" style={{ flex: 1, display: 'flex', alignItems: 'center', gap: 10, padding: 15 }}>
          <div className="stat-icon icon-purple" style={{ width: 30, height: 30, marginBottom: 0 }}>
            <ArrowDownRight size={14} color="white" />
          </div>
          <div>
            <div className="stat-label" style={{ marginBottom: 0 }}>Income</div>
            <div className="stat-value" style={{ fontSize: 13 }}>₹{mockIncoming.toLocaleString()}</div>
          </div>
        </div>
      </div>

      <div className="wallet-grid">
        <div className="wallet-stat-card">
          <div className="stat-icon icon-purple"><Activity size={16} color="white" /></div>
          <div className="stat-label">Spent This Wk</div>
          <div className="stat-value">₹{(outcomeThisWeek / 1000).toFixed(1)}k</div>
          <div className="stat-change text-danger">+ 2.4%</div>
        </div>
        <div className="wallet-stat-card">
          <div className="stat-icon icon-blue"><ArrowDownRight size={16} color="white" /></div>
          <div className="stat-label">Saved Month</div>
          <div className="stat-value">₹12.9k</div>
          <div className="stat-change text-success">+ 4.2%</div>
        </div>
      </div>
    </div>
  );
};

export default WalletSummary;
