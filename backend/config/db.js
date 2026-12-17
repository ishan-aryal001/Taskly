// Connects to MongoDB. Exits with a clear message if the connection string is wrong.
const mongoose = require('mongoose');

async function connectDB() {
  const uri = process.env.MONGO_URI;
  if (!uri) {
    console.error('ERROR: MONGO_URI is missing. Copy .env.example to .env and set MONGO_URI.');
    process.exit(1);
  }
  try {
    await mongoose.connect(uri, { serverSelectionTimeoutMS: 8000 });
    console.log('MongoDB connected');
  } catch (err) {
    console.error('ERROR: Could not connect to MongoDB. Check MONGO_URI in backend/.env');
    console.error('Details: ' + err.message);
    process.exit(1);
  }
}

module.exports = connectDB;
