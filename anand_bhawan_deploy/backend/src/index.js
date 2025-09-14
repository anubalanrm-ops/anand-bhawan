require('dotenv').config();
const express = require('express');
const mongoose = require('mongoose');
const cors = require('cors');
const app = express();
app.use(cors());
app.use(express.json());
const PORT = process.env.PORT || 4000;

// connect
mongoose.connect(process.env.MONGO_URI, { useNewUrlParser: true, useUnifiedTopology: true })
  .then(() => console.log('MongoDB connected'))
  .catch(err => console.error(err));

const { Schema } = mongoose;

const userSchema = new Schema({
  name: String,
  email: { type: String, unique: true, sparse: true },
  phone: String,
  passwordHash: String,
  role: { type: String, enum: ['admin','staff'], default: 'staff' },
  createdAt: { type: Date, default: Date.now }
});
const User = mongoose.model('User', userSchema);

const bookingSchema = new Schema({
  guest: { name: String, phone: String, email: String },
  roomType: { type: String, enum: ['small','big'] },
  extraBeds: Number,
  checkIn: Date,
  checkOut: Date,
  nights: Number,
  totalPrice: Number,
  status: { type: String, enum: ['booked','checked-in','checked-out','cancelled'], default: 'booked' },
  staffId: { type: Schema.Types.ObjectId, ref: 'User' },
  createdAt: { type: Date, default: Date.now }
});
const Booking = mongoose.model('Booking', bookingSchema);

const roomSchema = new Schema({
  type: { type: String, enum: ['small','big'], unique: true },
  price: Number,
  totalUnits: { type: Number, default: 1 }
});
const Room = mongoose.model('Room', roomSchema);

const crypto = require('crypto');
function hashPwd(pwd) { return crypto.createHash('sha256').update(pwd).digest('hex'); }

const jwt = require('jsonwebtoken');
const SECRET = process.env.JWT_SECRET || 'change_this_secret';

function authMiddleware(requiredRoles=[]) {
  return async (req, res, next) => {
    const token = req.headers.authorization?.split(' ')[1];
    if (!token) return res.status(401).json({ error: 'missing token' });
    try {
      const payload = jwt.verify(token, SECRET);
      const user = await User.findById(payload.id);
      if (!user) return res.status(401).json({ error: 'invalid token' });
      if (requiredRoles.length && !requiredRoles.includes(user.role)) return res.status(403).json({ error: 'forbidden' });
      req.user = user; next();
    } catch (e) { console.error(e); res.status(401).json({ error: 'invalid token' }); }
  }
}

app.post('/api/auth/login', async (req, res) => {
  const { email, password } = req.body;
  const user = await User.findOne({ email });
  if (!user) return res.status(401).json({ error: 'invalid' });
  if (user.passwordHash !== hashPwd(password)) return res.status(401).json({ error: 'invalid' });
  const token = jwt.sign({ id: user._id, role: user.role }, SECRET, { expiresIn: '12h' });
  res.json({ token, user: { id: user._id, name: user.name, role: user.role } });
});

app.post('/api/admin/staff', authMiddleware(['admin']), async (req, res) => {
  const { name, email, phone, password } = req.body;
  const u = new User({ name, email, phone, passwordHash: hashPwd(password), role: 'staff' });
  await u.save();
  res.json({ ok: true, staff: { id: u._id, name: u.name } });
});

app.post('/api/bookings', async (req, res) => {
  try {
    const { guest, roomType, extraBeds, checkIn, checkOut } = req.body;
    const ci = new Date(checkIn); const co = new Date(checkOut);
    if (co <= ci) return res.status(400).json({ error: 'invalid dates' });
    const nights = Math.ceil((co - ci) / (1000*60*60*24));
    const overlapping = await Booking.countDocuments({ roomType, status: { $ne: 'cancelled' }, $or: [ { checkIn: { $lt: co }, checkOut: { $gt: ci } } ]});
    const room = await Room.findOne({ type: roomType });
    if (room && overlapping >= (room.totalUnits || 1)) return res.status(400).json({ error: 'no availability' });
    const pricePerNight = room ? room.price : (roomType === 'small' ? 800 : 1200);
    const totalPrice = nights * pricePerNight + nights * (extraBeds||0) * 200;
    const b = new Booking({ guest, roomType, extraBeds, checkIn:ci, checkOut:co, nights, totalPrice });
    await b.save();
    res.json({ ok: true, booking: b });
  } catch (err) {
    console.error(err); res.status(500).json({ error: 'server error' });
  }
});

app.get('/api/admin/bookings', authMiddleware(['admin']), async (req, res) => {
  const list = await Booking.find().sort({ createdAt: -1 }).limit(200).populate('staffId', 'name');
  res.json({ list });
});

app.get('/api/staff/bookings', authMiddleware(['staff']), async (req, res) => {
  const list = await Booking.find({ staffId: req.user._id }).sort({ checkIn: 1 });
  res.json({ list });
});

app.patch('/api/bookings/:id/status', authMiddleware(['admin','staff']), async (req, res) => {
  const { status } = req.body;
  const b = await Booking.findById(req.params.id);
  if (!b) return res.status(404).json({ error: 'not found' });
  if (req.user.role === 'staff' && b.staffId?.toString() !== req.user._id.toString()) return res.status(403).json({ error: 'forbidden' });
  b.status = status; await b.save();
  res.json({ ok: true, booking: b });
});

app.get('/api/admin/reports/revenue', authMiddleware(['admin']), async (req, res) => {
  const agg = await Booking.aggregate([
    { $match: { status: { $ne: 'cancelled' } } },
    { $group: { _id: null, total: { $sum: "$totalPrice" }, count: { $sum: 1 } } }
  ]);
  res.json({ report: agg[0] || { total: 0, count: 0 } });
});

app.post('/api/seed', async (req, res) => {
  try {
    const rooms = [ { type: 'small', price: 800, totalUnits: 3 }, { type: 'big', price: 1200, totalUnits: 2 } ];
    for (const r of rooms) { await Room.updateOne({ type: r.type }, { $set: r }, { upsert: true }); }
    const adminEmail = process.env.SEED_ADMIN_EMAIL || 'admin@anandbhawan.local';
    let admin = await User.findOne({ email: adminEmail });
    if (!admin) {
      admin = new User({ name: 'Admin', email: adminEmail, passwordHash: hashPwd(process.env.SEED_ADMIN_PWD || 'admin123'), role: 'admin' });
      await admin.save();
    }
    // seed 5 staff if not present
    const staffCount = await User.countDocuments({ role: 'staff' });
    if (staffCount < 5) {
      const staffNames = ['Ram (Manager)', 'Sita', 'Aman', 'Pooja', 'Vikram'];
      for (const n of staffNames) {
        const exists = await User.findOne({ name: n });
        if (!exists) {
          const s = new User({ name: n, passwordHash: hashPwd('staff123'), role: 'staff' });
          await s.save();
        }
      }
    }
    res.json({ ok: true });
  } catch (err) { console.error(err); res.status(500).json({ error: 'seed failed' }); }
});

app.listen(PORT, () => console.log('Server running on', PORT));
