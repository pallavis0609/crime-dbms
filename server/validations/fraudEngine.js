const Transaction = require('../models/Transaction');

/**
 * Calculates fraud risk based on rules.
 * Rule:
 * - If amount > 10000 -> +50 risk
 * - If receiver not in user's history -> +30 risk
 * - If more than 3 transactions in last 1 minute -> +20 risk
 */
const calculateRisk = async (senderId, receiver, amount) => {
  let riskScore = 0;
  const messages = [];

  // Rule 1: High amount
  if (amount > 10000) {
    riskScore += 50;
    messages.push('Large transaction amount');
  }

  // Rule 2: Receiver not in history
  const pastTransactions = await Transaction.find({ sender: senderId });
  const knownReceivers = new Set(pastTransactions.map(tx => tx.receiver));
  
  if (!knownReceivers.has(receiver)) {
    riskScore += 30;
    messages.push('New unknown receiver');
  }

  // Rule 3: High frequency (more than 3 in last 1 minute)
  const oneMinuteAgo = new Date(Date.now() - 60 * 1000);
  const recentTransactions = pastTransactions.filter(tx => tx.timestamp >= oneMinuteAgo);
  
  if (recentTransactions.length > 3) {
    riskScore += 20;
    messages.push('High transaction frequency in short time');
  }

  // Determine Level
  // 0-30: Safe, 31-70: Suspicious, 71-100: High Risk
  let riskLevel = 'Low';
  if (riskScore > 30 && riskScore <= 70) {
    riskLevel = 'Medium';
  } else if (riskScore > 70) {
    riskLevel = 'High';
  }

  let finalMessage = messages.length > 0 ? messages.join(' + ') : 'Safe transaction';

  return {
    riskScore: Math.min(riskScore, 100), // Cap at 100
    riskLevel,
    message: finalMessage
  };
};

module.exports = { calculateRisk };
