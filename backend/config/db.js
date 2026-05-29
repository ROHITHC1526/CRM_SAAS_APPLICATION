const mongoose = require('mongoose');

/**
 * Connects to MongoDB Atlas using the MONGO_URI environment variable.
 * Includes automatic retry logic on initial failure.
 */
const connectDB = async () => {
  const connString = process.env.MONGO_URI;
  if (!connString) {
    console.error('MONGO_URI environment variable is missing.');
    process.exit(1);
  }

  const options = {
    autoIndex: true,
  };

  let retries = 5;
  while (retries > 0) {
    try {
      const conn = await mongoose.connect(connString, options);
      console.log(`MongoDB Connected: ${conn.connection.host}`);
      break;
    } catch (err) {
      retries -= 1;
      console.error(`Database connection failed. Retries remaining: ${retries}. Error: ${err.message}`);
      if (retries === 0) {
        console.error('Failed to connect to database after multiple retries. Exiting.');
        process.exit(1);
      }
      // Wait for 5 seconds before retrying
      await new Promise((resolve) => setTimeout(resolve, 5000));
    }
  }
};

module.exports = connectDB;
