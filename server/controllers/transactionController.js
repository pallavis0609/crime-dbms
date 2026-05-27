const Transaction = require('../models/Transaction');
const User = require('../models/User');
const { calculateRisk } = require('../validations/fraudEngine');
const crypto = require('crypto');

exports.analyzeTransaction = async (req, res) => {
  try {
    const { receiver, amount } = req.body;
    const senderId = req.user.id;

    if (!receiver || !amount) {
      return res.status(400).json({ message: 'Receiver and amount are required.' });
    }

    const numericAmount = Number(amount);
    
    const analysis = await calculateRisk(senderId, receiver, numericAmount);
    
    res.json(analysis);
  } catch (err) {
    res.status(500).json({ error: err.message });
  }
};

exports.sendMoney = async (req, res) => {
  try {
    const { receiver, amount, confirmedRisk } = req.body;
    const senderId = req.user.id;

    if (!receiver || !amount) {
      return res.status(400).json({ message: 'Receiver and amount are required.' });
    }

    const numericAmount = Number(amount);

    const sender = await User.findById(senderId);
    if (!sender) {
      return res.status(404).json({ message: 'Sender not found' });
    }

    if (sender.balance < numericAmount) {
      return res.status(400).json({ message: 'Insufficient balance' });
    }

    // Recalculate risk on server to ensure it wasn't bypassed
    const analysis = await calculateRisk(senderId, receiver, numericAmount);

    if (analysis.riskLevel !== 'Low' && !confirmedRisk) {
      return res.status(400).json({ 
        message: 'High risk transaction requires confirmation', 
        analysis 
      });
    }

    // Blockchain simulation: Hash generation
    const lastTx = await Transaction.findOne().sort({ createdAt: -1 });
    const previousHash = lastTx ? lastTx.hash : '0000000000000000000000000000000000000000000000000000000000000000';

    const timestamp = new Date();
    
    // Hash data: previousHash + senderId + receiver + amount + timestamp
    const dataToHash = previousHash + senderId.toString() + receiver + numericAmount.toString() + timestamp.toISOString();
    const hash = crypto.createHash('sha256').update(dataToHash).digest('hex');

    const newTx = new Transaction({
      sender: senderId,
      receiver,
      amount: numericAmount,
      riskScore: analysis.riskScore,
      riskLevel: analysis.riskLevel,
      message: analysis.message,
      timestamp,
      hash,
      previousHash
    });

    const savedTx = await newTx.save();

    // Deduct balance
    sender.balance -= numericAmount;
    await sender.save();

    // If receiver is a registered user, add balance
    const receiverUser = await User.findOne({ username: receiver });
    if (receiverUser) {
      receiverUser.balance += numericAmount;
      await receiverUser.save();
    }

    res.status(201).json({
      message: 'Transaction successful',
      transaction: savedTx,
      newBalance: sender.balance
    });

  } catch (err) {
    res.status(500).json({ error: err.message });
  }
};

exports.getTransactions = async (req, res) => {
  try {
    const senderId = req.user.id;
    const transactions = await Transaction.find({ sender: senderId }).sort({ createdAt: -1 });
    res.json(transactions);
  } catch (err) {
    res.status(500).json({ error: err.message });
  }
};
