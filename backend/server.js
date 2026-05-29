const express = require('express');
const cors = require('cors');
const helmet = require('helmet');
const morgan = require('morgan');
const path = require('path');
const fs = require('fs');
const dotenv = require('dotenv');

// Load environment variables
dotenv.config();

const connectDB = require('./config/db');
const { apiLimiter } = require('./middleware/rateLimitMiddleware');
const { errorHandler, notFound } = require('./middleware/errorMiddleware');

// Import routes
const authRoutes = require('./routes/authRoutes');
const leadRoutes = require('./routes/leadRoutes');
const userRoutes = require('./routes/userRoutes');
const analyticsRoutes = require('./routes/analyticsRoutes');

// Connect to Database
connectDB();

const app = express();

// Adjust trust proxy setting (Render, Railway, Heroku require this for rate limiting)
app.set('trust proxy', 1);

// Standard HTTP Security Headers (Adjust Content Security Policy to allow Chart.js and Font Awesome CDNs)
app.use(
  helmet({
    contentSecurityPolicy: {
      directives: {
        defaultSrc: ["'self'"],
        scriptSrc: [
          "'self'",
          "'unsafe-inline'",
          "https://cdn.jsdelivr.net",
          "https://kit.fontawesome.com",
          "https://ka-f.fontawesome.com",
        ],
        styleSrc: [
          "'self'",
          "'unsafe-inline'",
          "https://cdn.jsdelivr.net",
          "https://fonts.googleapis.com",
          "https://use.fontawesome.com",
          "https://ka-f.fontawesome.com",
        ],
        fontSrc: [
          "'self'",
          "https://fonts.gstatic.com",
          "https://ka-f.fontawesome.com",
          "data:",
        ],
        imgSrc: ["'self'", "data:", "blob:", "http://localhost:*"],
        connectSrc: ["'self'", "https://ka-f.fontawesome.com"],
      },
    },
  })
);

// Logging
if (process.env.NODE_ENV === 'development') {
  app.use(morgan('dev'));
} else {
  app.use(morgan('combined'));
}

// Request parsers
app.use(express.json());
app.use(express.urlencoded({ extended: true }));

// CORS configuration - Allow local port 3000 and standard PORT configuration
const allowedOrigins = [
  process.env.FRONTEND_URL,
  'http://localhost:3000',
  'http://localhost:5000',
  'http://127.0.0.1:3000',
  'http://127.0.0.1:5000',
];
app.use(
  cors({
    origin: function (origin, callback) {
      if (!origin) return callback(null, true);
      if (allowedOrigins.indexOf(origin) !== -1) {
        callback(null, true);
      } else {
        callback(new Error('Not allowed by CORS settings'));
      }
    },
    credentials: true,
  })
);

// Serve uploads statically
const uploadDir = process.env.UPLOAD_PATH || './uploads';
if (!fs.existsSync(uploadDir)) {
  fs.mkdirSync(uploadDir, { recursive: true });
}
app.use('/uploads', express.static(path.join(__dirname, 'uploads')));

// Global API rate limiting
app.use('/api/', apiLimiter);

// Mount API REST routes
app.use('/api/auth', authRoutes);
app.use('/api/leads', leadRoutes);
app.use('/api/users', userRoutes);
app.use('/api/analytics', analyticsRoutes);

// Static frontend serving
// Point to frontend sibling folder
const frontendPath = path.join(__dirname, '../frontend');
app.use(express.static(frontendPath));

// Redirect root to main Landing Page index.html
app.get('/', (req, res) => {
  res.redirect('/pages/index.html');
});

// Capture invalid endpoints
app.use('/api/*', notFound);

// Serve static index.html fallback for SPA or undefined subpages
app.get('*', (req, res) => {
  res.sendFile(path.join(frontendPath, 'pages/index.html'));
});

// Error handling catches
app.use(errorHandler);

const PORT = process.env.PORT || 5000;

const server = app.listen(PORT, () => {
  console.log(
    `Server running in ${process.env.NODE_ENV} mode on port ${PORT}`
  );
});

// Handle unhandled promise rejections gracefully
process.on('unhandledRejection', (err, promise) => {
  console.error(`Unhandled Rejection Error: ${err.message}`);
  // Close server & exit process
  server.close(() => process.exit(1));
});
