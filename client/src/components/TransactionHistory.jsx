import React from 'react';
import { Download } from 'lucide-react';

const TransactionHistory = ({ transactions }) => {

  const downloadCSV = () => {
    if (transactions.length === 0) return;
    
    const headers = "ID,Timestamp,Sender,Receiver,Amount,Risk Level,Tx Hash\n";
    const rows = transactions.map(tx => 
      `${tx._id},${new Date(tx.timestamp).toLocaleString()},${tx.sender},${tx.receiver},${tx.amount},${tx.riskLevel},${tx.hash}`
    ).join("\n");

    const blob = new Blob([headers + rows], { type: 'text/csv' });
    const url = window.URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.setAttribute('hidden', '');
    a.setAttribute('href', url);
    a.setAttribute('download', 'fraudshield_transactions.csv');
    document.body.appendChild(a);
    a.click();
    document.body.removeChild(a);
  };

  return (
    <>
      <div style={{ padding: '24px', display: 'flex', justifyContent: 'space-between', alignItems: 'center', borderBottom: '1px solid #2d333b' }}>
        <h3 style={{ fontSize: '16px', color: 'var(--text-secondary)' }}>Transaction History</h3>
        <button 
          onClick={downloadCSV}
          style={{ background: 'transparent', color: 'var(--accent-cyan)', border: '1px solid var(--accent-cyan)', padding: '6px 12px', borderRadius: '4px', fontSize: '12px', display: 'flex', alignItems: 'center', gap: '6px' }}
        >
          <Download size={14} /> Export CSV
        </button>
      </div>
      
      <div style={{ overflowX: 'auto' }}>
        <table className="data-table">
          <thead>
            <tr>
              <th>Date & Time</th>
              <th>Receiver</th>
              <th>Amount (₹)</th>
              <th>Risk Level</th>
              <th>Blockchain Hash</th>
            </tr>
          </thead>
          <tbody>
            {transactions.length === 0 ? (
              <tr>
                <td colSpan="5" style={{ textAlign: 'center', padding: '30px' }}>No transactions found.</td>
              </tr>
            ) : (
              transactions.map(tx => (
                <tr key={tx._id}>
                  <td>{new Date(tx.timestamp).toLocaleString()}</td>
                  <td>@{tx.receiver}</td>
                  <td style={{ fontWeight: 600 }}>{tx.amount.toLocaleString()}</td>
                  <td>
                    <span className={`badge badge-${tx.riskLevel.toLowerCase()}`}>
                      {tx.riskLevel}
                    </span>
                  </td>
                  <td style={{ fontFamily: 'monospace', fontSize: '12px', color: 'var(--text-secondary)' }}>
                    {tx.hash.substring(0, 16)}...
                  </td>
                </tr>
              ))
            )}
          </tbody>
        </table>
      </div>
    </>
  );
};

export default TransactionHistory;
