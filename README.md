# Aether CRM — Production-Grade Client Lead Management SaaS

Aether CRM is a complete, portfolio-level, deployment-ready **Client Lead Management CRM SaaS application** featuring a premium modern UI/UX, robust security middlewares, real-time advanced Chart.js analytics, role-based authorization scopes, and MongoDB Atlas database integrations.

Built entirely with standard Node.js/Express MVC on the backend, and clean Vanilla JavaScript, Bootstrap 5.3, and Font Awesome 6 on the frontend.

---

## 🚀 Key Features

*   **Premium Visual Aesthetics:** Confident whitespace, DM Sans and geometric Syne typography, dark-theme collapsible sidebar, rounded glassmorphism panels, and eased micro-animations.
*   **Role-Based Access Controls (RBAC):** Explicit boundary isolation between standard users (who see, edit, and comment on their *own* leads only) and administrators (who view system-wide leaderboards, manage team rosters, review activities logs, and delete records).
*   **Math-Based Countups:** Smooth ease-out quartic counter interpolations that animate KPI metrics (deal value currencies, total counts, and conversion percentages) on load.
*   **Interactive Analytics Reporting:** Fluid Chart.js graphics showing leads Status Doughnuts, Monthly Volume bar charts, Conversion Trends line charts, and horizontal Acquisition Channel graphs, complete with active date filters.
*   **Audit Activity Ledger:** A central security database logging all destructive and structural events (logins, creations, deactivations, deletions, and CSV downloads) with IP tracking.
*   **Filter-Aware CSV Exporter:** Generates RFC 4180 standard CSV files directly to the stream on-the-fly, adapting dynamically to active table filter settings.
*   **Brute-Force & Security Shields:** Secured headers using Helmet.js, global rate limits (100 req / 15m), strict authentication limits (10 login attempts / 1hr), sanitization, and passwords salted with 12-round bcrypt hash.

---

## 🗂️ Project Directory Structure

```
CRM project/
├── backend/
│   ├── config/
│   │   └── db.js                  # MongoDB Atlas connection with retry logic
│   ├── controllers/
│   │   ├── authController.js      # Register, Login, Get/Update Profile
│   │   ├── leadController.js      # CRUD, Search, Filter, Export, Notes
│   │   ├── userController.js      # User management, activity logs (Admin)
│   │   └── analyticsController.js # Aggregations for dashboard & charts
│   ├── middleware/
│   │   ├── authMiddleware.js       # JWT validation & user attachment
│   │   ├── adminMiddleware.js      # Admin role gatekeeper
│   │   ├── rateLimitMiddleware.js  # Brute-force & global limits
│   │   └── errorMiddleware.js      # Centralized error handler
│   ├── models/
│   │   ├── User.js                # User Schema, pre-save hashing & initials virtual
│   │   ├── Lead.js                # Lead Schema, subnotes & search indexes
│   │   └── ActivityLog.js         # Operations logs ledger
│   ├── routes/
│   │   ├── authRoutes.js
│   │   ├── leadRoutes.js
│   │   ├── userRoutes.js
│   │   └── analyticsRoutes.js
│   ├── utils/
│   │   ├── generateToken.js       # Signed JWT generator
│   │   ├── csvExporter.js         # CSV writing streams
│   │   ├── activityLogger.js      # Simple automated logs recorder
│   │   └── validators.js          # express-validator schemas
│   ├── uploads/                   # For profile images (multer storage)
│   ├── .env
│   ├── .env.example
│   └── server.js                  # Express bootstrap & static serving
│
├── frontend/
│   ├── assets/
│   │   ├── css/
│   │   │   ├── main.css           # CSS Variables & custom reset
│   │   │   ├── dashboard.css      # Grid layouts, widgets, cards
│   │   │   ├── auth.css           # Split layouts & form designs
│   │   │   └── animations.css     # Fade-ins, shakes, counters, loader keyframes
│   │   ├── js/
│   │   │   ├── api.js             # Centralized api Fetch wrapper with auth injection
│   │   │   ├── auth.js            # Login / Register forms & token checking
│   │   │   ├── dashboard.js       # Metric cards & Chart.js widgets
│   │   │   ├── leads.js           # Live search, filters, modals, CRUD operations
│   │   │   ├── analytics.js       # Deep data visualization
│   │   │   ├── admin.js           # User table & activity audit log
│   │   │   ├── profile.js         # Avatar updates & account controls
│   │   │   └── utils.js           # Toast, Skeleton, Formatter, Component loader
│   │   └── img/
│   ├── pages/
│   │   ├── index.html             # High-converting Landing page
│   │   ├── login.html             # Floating label form
│   │   ├── register.html          # Registration form
│   │   ├── dashboard.html         # Overview dashboard
│   │   ├── leads.html             # Lead management table
│   │   ├── lead-detail.html       # Full detail timeline & notes
│   │   ├── analytics.html         # Rich Chart.js statistics
│   │   ├── admin.html             # Admin interface
│   │   └── profile.html           # User profile controls
│   └── components/
│       ├── sidebar.html           # Reusable HTML layouts
│       ├── navbar.html
│       └── toast.html
│
└── README.md
```

---

## ⚙️ Environment Variables Settings (`.env`)

A default `.env` file has been pre-configured in `/backend/` with secure local development defaults:

```env
# Server
PORT=5000
NODE_ENV=development

# Database
# Replace with your actual MongoDB Atlas connection string
MONGO_URI=mongodb://localhost:27017/crm_db

# Authentication
JWT_SECRET=super_secret_crm_jwt_key_min_32_characters_long_for_security
JWT_EXPIRES_IN=7d

# Frontend Base
FRONTEND_URL=http://localhost:5000

# File Upload Settings
MAX_FILE_SIZE=5242880
UPLOAD_PATH=./uploads
```

---

## 🛠️ Step-by-Step Installation & Local Execution

### Prerequisites
*   Node.js (v18+)
*   MongoDB running locally (at port 27017) or a MongoDB Atlas Connection string.

### 1. Database Start (If Local)
Ensure your local MongoDB daemon is active:
```bash
# Windows command prompt
mongod
```

### 2. Dependency Resolution
Navigate into the `/backend/` directory and verify package structures are installed:
```bash
cd backend
npm install
```
*(Note: If you run into PowerShell execution policies blocking npm wrappers on Windows, invoke `npm.cmd install` instead).*

### 3. Running the Server
Launch the backend. The server serves **both the Express REST APIs and the static frontend pages simultaneously**:
```bash
npm start
```
Once booted, open your browser and navigate to:
```
http://localhost:5000/
```
The root `/` path automatically redirects users directly to our animated Landing Page at `http://localhost:5000/pages/index.html`.

---

## 👥 Setup Demo Accounts & Roles

To ensure zero-setup testing of role configurations, **the very first profile registered on the Sign Up page is automatically promoted to the `admin` role**. Subsequent registrations are default assigned as `user`.

1.  **Create Admin Profile:** Visit the Register screen, create a profile. It becomes the Admin.
2.  **Inspect Admin Panel:** Check out the **Admin Panel** tab in the sidebar, observe users lists, and logs directories.
3.  **Create User Profile:** Log out, register a second profile. This account defaults to the standard `user` role.
4.  **Inspect Boundary Controls:** Observe that the **Admin Panel** sidebar link is completely hidden for this user, and direct URI navigations to `/pages/admin.html` are locked and redirect back to the Dashboard. Standard users can only view leads they created or are assigned to.

---

## 🔌 API Endpoints Documentation

### 1. Authentication (`/api/auth`)
| Method | Endpoint | Auth | Description |
| :--- | :--- | :--- | :--- |
| `POST` | `/register` | ❌ | Registers user. First registrant is promoted to Admin. |
| `POST` | `/login` | ❌ | Matches credentials and returns signed JWT (7 days). |
| `GET` | `/profile` | ✅ | Returns active user profile structure. |
| `PUT` | `/profile` | ✅ | Updates name, phone, dept, password, and avatar file (Multer). |

### 2. Client Leads Operations (`/api/leads`)
| Method | Endpoint | Auth | Description |
| :--- | :--- | :--- | :--- |
| `GET` | `/` | ✅ | Paginated leads grid (user sees own, admin sees all). |
| `POST` | `/` | ✅ | Registers new lead in the database. |
| `GET` | `/:id` | ✅ | Deep-fetch lead information + note subnotes. |
| `PUT` | `/:id` | ✅ | Modify deal values, tags, followup dates, or assignees. |
| `DELETE`| `/:id` | ✅ Admin | Permanently delete client card. |
| `POST` | `/:id/notes`| ✅ | Append threaded comment note to lead timeline. |
| `GET` | `/export/csv`| ✅ Admin | Export all filtered leads matching active queries as CSV. |

### 3. User Administration (`/api/users`)
| Method | Endpoint | Auth | Description |
| :--- | :--- | :--- | :--- |
| `GET` | `/` | ✅ Admin | Lists all user directory records. |
| `GET` | `/activity` | ✅ Admin | Searchable, paginated audit log of security history. |
| `GET` | `/:id` | ✅ Admin | Retrieves user details + counts of assigned/converted leads. |
| `PUT` | `/:id` | ✅ Admin | Modify active flags or toggle admin/user roles. |
| `DELETE`| `/:id` | ✅ Admin/Self| Remove representative profile. Reassigns leads to admin. |

### 4. Advanced Analytics Aggregations (`/api/analytics`)
| Method | Endpoint | Auth | Description |
| :--- | :--- | :--- | :--- |
| `GET` | `/summary` | ✅ | Dashboard KPI card scores + last 10 audit logs. |
| `GET` | `/leads-by-status`| ✅ | Leads status distributions counts for Doughnut charts. |
| `GET` | `/leads-by-month` | ✅ | Timelines volumes for last 12 months with auto zero-fills. |
| `GET` | `/leads-by-source`| ✅ | Acquisition breakdowns for horizontal charts. |
| `GET` | `/conversion-rate`| ✅ | Monthly ratios progress lines. |
| `GET` | `/top-users` | ✅ Admin | Sales performance leaderboard. |

---

## 🛡️ Production Deployment Checklist

### Backend Deployment (Render / Railway / Heroku)
1.  Set active environment variables (`MONGO_URI`, `JWT_SECRET`, `NODE_ENV=production`) inside your hosting dashboard.
2.  Enable **trust proxy** settings (Pre-configured in `server.js` to protect express-rate-limit).
3.  Set `FRONTEND_URL` in backend configurations if separating hosting domains (or keep default relative hosting).

### Frontend Deployment (Vercel / Netlify / Cloudflare Pages)
*   Ensure asset loading routes continue to map statically if hosted on identical servers (handled out-of-the-box by our `server.js` asset pipeline mapping).
*   Add a standard `vercel.json` or `_redirects` standard if deploying page redirects on SPA pipelines.

---

## 📋 Code Quality Standards Checked

*   [x] **Robust Error Boundary Handling:** Centralized Express `errorMiddleware.js` catcher formatting clean JSON strings.
*   [x] **Database Sanitation:** Mongoose ODM schemas sanitizing injections out-of-the-box.
*   [x] **Client-Side Validations:** Fields validated on forms in `auth.js` and `leads.js` BEFORE sending requests.
*   [x] **Memory-Safe File Exporter:** CSV files built dynamically inside memory buffers, ensuring speed without writing temporary cache files.
