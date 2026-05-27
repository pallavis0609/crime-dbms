const express = require('express');
const mongoose = require('mongoose');
const cors = require('cors');
const dotenv = require('dotenv');

dotenv.config();

const app = express();
app.use(cors());
app.use(express.json());

// Import Routes
const authController = require('./controllers/authController');
const transactionController = require('./controllers/transactionController');
const auth = require('./middleware/auth');

// Routes
// Auth
app.post('/api/auth/register', authController.register);
app.post('/api/auth/login', authController.login);
app.get('/api/auth/user', auth, authController.getUser);

// Transactions
app.post('/api/analyze-transaction', auth, transactionController.analyzeTransaction);
app.post('/api/transactions/send', auth, transactionController.sendMoney);
app.get('/api/transactions', auth, transactionController.getTransactions);

// MongoDB connection
mongoose.connect(process.env.MONGO_URI)
  .then(() => console.log('MongoDB connection established.'))
  .catch(err => console.error('MongoDB connection error:', err));

const PORT = process.env.PORT || 5000;
app.listen(PORT, () => {
  console.log(`Server started on port ${PORT}`);
});
