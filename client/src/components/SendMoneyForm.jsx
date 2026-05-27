import React, { useState } from 'react';
import api from '../api/axios';
import { AlertCircle, ShieldCheck, AlertTriangle } from 'lucide-react';

const SendMoneyForm = ({ onTransactionSuccess }) => {
  const [receiver, setReceiver] = useState('');
  const [amount, setAmount] = useState('');
  const [riskData, setRiskData] = useState(null);
  const [showConfirmPopup, setShowConfirmPopup] = useState(false);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState(null);

  const handleAnalyze = async (e) => {
    e.preventDefault();
    setError(null);
    if (!receiver || !amount) {
      setError('Please fill both fields');
      return;
    }
    setLoading(true);
    try {
      const res = await api.post('/analyze-transaction', { receiver, amount });
      setRiskData(res.data);
      if (res.data.riskLevel !== 'Low') {
        setShowConfirmPopup(true);
      } else {
        await executeTransaction(false);
      }
    } catch (err) {
      setError(err.response?.data?.message || 'Error analyzing transaction');
    }
    setLoading(false);
  };

  const executeTransaction = async (confirmedRisk) => {
    try {
      const res = await api.post('/transactions/send', {
        receiver,
        amount,
        confirmedRisk
      });
      setShowConfirmPopup(false);
      setRiskData(null);
      setReceiver('');
      setAmount('');
      onTransactionSuccess(res.data.newBalance);
    } catch (err) {
      setError(err.response?.data?.message || 'Transaction failed');
      setShowConfirmPopup(false);
    }
  };

  return (
    <div className="card">
      <h3 className="card-title">Send Money</h3>
      {error && <div className="alert alert-danger" style={{marginBottom: 10}}>{error}</div>}
      
      {riskData && riskData.riskLevel === 'Low' && (
        <div className="alert alert-success" style={{marginBottom: 10, display: 'flex', alignItems: 'center', gap: 8}}>
          <ShieldCheck size={20} /> Safe Transaction ({riskData.riskScore}/100)
        </div>
      )}

      <form onSubmit={handleAnalyze}>
        <div className="form-group">
          <label>Receiver Username</label>
          <input 
            type="text" 
            value={receiver} 
            onChange={(e) => setReceiver(e.target.value)} 
            placeholder="@username"
          />
        </div>
        <div className="form-group">
          <label>Amount (₹)</label>
          <input 
            type="number" 
            value={amount} 
            onChange={(e) => setAmount(e.target.value)} 
            placeholder="0.00"
          />
        </div>
        <button type="submit" className="btn-primary" disabled={loading}>
          {loading ? 'Analyzing...' : 'Send securely'}
        </button>
      </form>

      {/* Confirmation Popup */}
      {showConfirmPopup && riskData && (
        <div className="popup-overlay">
          <div className="popup-content">
            <AlertTriangle size={48} color={riskData.riskLevel === 'High' ? 'var(--danger-color)' : 'var(--warning-color)'} style={{ margin: '0 auto 16px' }} />
            <h3>Transaction is {riskData.riskLevel} Risk!</h3>
            <p style={{ margin: '12px 0', color: 'var(--text-secondary)' }}>
              Risk Score: <strong>{riskData.riskScore}/100</strong><br/>
              Reason: {riskData.message}
            </p>
            <p>Do you still want to continue?</p>
            <div className="popup-actions">
              <button className="btn-secondary" onClick={() => setShowConfirmPopup(false)}>Cancel</button>
              <button className="btn-danger" onClick={() => executeTransaction(true)}>Proceed Anyway</button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
};

export default SendMoneyForm;
