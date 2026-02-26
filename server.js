// ------------------------------------
// 🚀 SERVER START LOG
// ------------------------------------
console.log("🔥🔥🔥 RUNNING SERVER.JS FROM:", __filename);
console.log("📌 DIRNAME:", __dirname);
console.log("🟢 VERSION: TEMESGEN-TEST-V5");

// ------------------------------------
// 📦 IMPORTS
// ------------------------------------
const express = require('express');
const dotenv = require('dotenv');
const cors = require('cors');
const helmet = require('helmet');
const rateLimit = require('express-rate-limit');
const hpp = require('hpp');
const compression = require('compression');
const morgan = require('morgan');
const cookieParser = require('cookie-parser');
const path = require('path');

// Auth-related
const bcrypt = require('bcryptjs');
const jwt = require('jsonwebtoken');
const User = require('./models/User');
const Ride = require('./models/Ride');
const { protect, requireRole } = require('./middleware/auth');

// API routes
const usersRoutes = require('./routes/users');
const ridesRoutes = require('./routes/rides');
const messagesRoutes = require('./routes/messages');

// DB Connection
dotenv.config();
const { connectDB } = require('./config/db');
connectDB();

// ------------------------------------
// 🚀 EXPRESS APP INITIALIZATION
// ------------------------------------
const app = express();

// ------------------------------------
// 🎨 VIEW ENGINE (EJS)
// ------------------------------------
app.set('view engine', 'ejs');
app.set('views', path.join(__dirname, 'views'));

// ------------------------------------
// 📂 STATIC FILES
// ------------------------------------
app.use(express.static(path.join(__dirname, 'public')));

// Alias for styles.css
app.get('/styles.css', (req, res) => {
  res.sendFile(path.join(__dirname, 'public', 'css', 'style.css'));
});

// ------------------------------------
// 🔒 SECURITY + CORE MIDDLEWARES
// ------------------------------------
app.use(
  helmet({
    contentSecurityPolicy: false,
  })
);

app.use(cors({ origin: true, credentials: true }));

app.use(
  rateLimit({
    windowMs: 15 * 60 * 1000,
    max: 300,
  })
);

app.use(hpp());
app.use(compression());
app.use(express.json());
app.use(express.urlencoded({ extended: true }));
app.use(cookieParser());
app.use(morgan('dev'));

// ------------------------------------
// 🔑 ATTACH req.user USING JWT
// ------------------------------------
app.use(protect);

// ------------------------------------
// 🌎 GLOBAL EJS VARIABLES
// ------------------------------------
app.use((req, res, next) => {
  res.locals.isLoggedIn = !!req.user;
  res.locals.user = req.user || null;
  next();
});

// ------------------------------------
// 🌐 BASIC PAGES
// ------------------------------------

app.get('/', (req, res) => {
  res.redirect('/login');
});

// Login
app.get('/login', (req, res) => {
  res.render('auth/login', {
    title: 'Login - Mustang RideShare',
    error: req.query.error || '',
    message: req.query.registered ? 'Account created. Please log in.' : '',
  });
});

// Register
app.get('/register', (req, res) => {
  res.render('auth/register', {
    title: 'Register - Mustang RideShare',
    error: '',
    formData: {},
  });
});

// Logout
app.get('/logout', (req, res) => {
  res.clearCookie('authToken');
  res.redirect('/login');
});

// ------------------------------------
// 🧑‍💻 LOGIN FUNCTION
// ------------------------------------
app.post('/login', async (req, res) => {
  try {
    const { email, password } = req.body;

    const user = await User.findOne({ email: email.toLowerCase() });
    if (!user) return res.redirect('/login?error=Invalid+email+or+password');

    const isMatch = await bcrypt.compare(password, user.passwordHash);
    if (!isMatch) return res.redirect('/login?error=Invalid+email+or+password');

    const token = jwt.sign(
      { id: user._id, role: user.role },
      process.env.JWT_SECRET || 'devsecret',
      { expiresIn: '7d' }
    );

    res.cookie('authToken', token, {
      httpOnly: true,
      secure: false,
      maxAge: 7 * 24 * 60 * 60 * 1000,
    });

    if (user.role === 'student') return res.redirect('/dashboard/student');
    if (user.role === 'driver') return res.redirect('/dashboard/driver');
    return res.redirect('/dashboard/admin');

  } catch (err) {
    console.error('Login error:', err);
    res.redirect('/login?error=Something+went+wrong');
  }
});

// ------------------------------------
// 🧑‍🎓 REGISTER FUNCTION
// ------------------------------------
app.post('/register', async (req, res) => {
  try {
    const { fullName, email, password, role } = req.body;

    const existing = await User.findOne({ email: email.toLowerCase() });
    if (existing) {
      return res.render('auth/register', {
        title: 'Register - Mustang RideShare',
        error: 'An account with this email already exists.',
        formData: { fullName, email, role },
      });
    }

    const passwordHash = await bcrypt.hash(password, 10);

    const user = await User.create({
      fullName,
      email: email.toLowerCase(),
      passwordHash,
      role: role || 'student',
    });

    res.render('auth/register-success', {
      title: 'Registration Complete - Mustang RideShare',
      name: user.fullName,
      email: user.email,
      role: user.role,
    });

  } catch (err) {
    console.error('Register error:', err);
    res.render('auth/register', {
      title: 'Register - Mustang RideShare',
      error: 'Something went wrong. Please try again.',
      formData: req.body,
    });
  }
});

// ------------------------------------
// 🧭 DASHBOARDS
// ------------------------------------
app.get('/dashboard/student', (req, res) => {
  if (!req.user) return res.redirect('/login');
  if (req.user.role !== 'student') return res.status(403).send('Access denied');

  res.render('dashboard/student', {
    title: 'Student Dashboard',
    user: req.user
  });
});

app.get('/dashboard/driver', protect, requireRole('driver'), async (req, res) => {
  const rides = await Ride.find({ driver: req.user.id }).sort({ departureTime: 1 });

  res.render('dashboard/driver', {
    title: 'Driver Dashboard',
    user: req.user,
    rides
  });
});

app.get('/dashboard/admin', (req, res) => {
  if (!req.user) return res.redirect('/login');
  if (req.user.role !== 'admin') return res.status(403).send('Access denied');

  res.render('dashboard/admin', { title: 'Admin Dashboard', user: req.user });
});

// ------------------------------------
// 🚗 RIDES FORM ROUTES
// ------------------------------------
app.get('/rides/new', protect, requireRole('driver'), (req, res) => {
  res.render('rides/new', {
    title: 'Post New Ride - Mustang RideShare',
    user: req.user
  });
});

app.post('/rides/new', protect, requireRole('driver'), async (req, res) => {
  try {
    const { from, to, date, time, seats, notes } = req.body;
    const departureTime = new Date(`${date}T${time}`);

    await Ride.create({
      driver: req.user.id,
      from,
      to,
      departureTime,
      availableSeats: seats,
      notes,
    });

    res.redirect('/dashboard/driver?success=Ride+posted');
  } catch (err) {
    console.error('Ride creation error:', err);
    res.redirect('/dashboard/driver?error=Could+not+save+ride');
  }
});

// ------------------------------------
// 🚀 API ROUTES (CORRECT ROUTE HERE)
// ------------------------------------
app.use('/api/rides', ridesRoutes);    // <-- Your POST /request lives here
app.use('/api/users', usersRoutes);
app.use('/api/messages', messagesRoutes);

// ------------------------------------
// ⚠️ GLOBAL ERROR HANDLER
// ------------------------------------
const errorHandler = require('./middleware/errorHandler');
app.use(errorHandler);

// ------------------------------------
// 🚀 START SERVER
// ------------------------------------
const port = process.env.PORT || 5000;
app.listen(port, () => {
  console.log(`Website + API running on http://localhost:${port}`);
});
