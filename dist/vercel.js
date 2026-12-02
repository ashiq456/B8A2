
      import { createRequire } from "module";
      const require = createRequire(import.meta.url);
    

// src/app.ts
import express from "express";

// src/modules/auth/auth.route.ts
import { Router } from "express";

// src/modules/auth/auth.service.ts
import bcrypt from "bcrypt";
import jwt from "jsonwebtoken";

// src/config/db.ts
import { Pool } from "pg";

// src/config/env.ts
import dotenv from "dotenv";
dotenv.config();
if (!process.env.DATABASE_URL || !process.env.JWT_SECRET) {
  throw new Error("DATABASE_URL or JWT_SECRET is missing");
}
var env = {
  databaseUrl: process.env.DATABASE_URL,
  port: process.env.PORT,
  jwtSecret: process.env.JWT_SECRET,
  jwtExpiresIn: process.env.JWT_EXPIRES_IN
};

// src/config/db.ts
var pool = new Pool({
  connectionString: env.databaseUrl
});
var connectDB = async () => {
  await pool.query(`
    CREATE TABLE IF NOT EXISTS users (
      id SERIAL PRIMARY KEY,
      name VARCHAR(100) NOT NULL,
      email VARCHAR(255) UNIQUE NOT NULL,
      password VARCHAR(255) NOT NULL,
      role VARCHAR(20) NOT NULL DEFAULT 'attendee'
        CHECK (role IN ('attendee', 'organizer')),
      created_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
      updated_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP
    );

    CREATE TABLE IF NOT EXISTS events (
      id SERIAL PRIMARY KEY,
      title VARCHAR(255) NOT NULL,
      description TEXT NOT NULL,
      category VARCHAR(100) NOT NULL,
      date TIMESTAMP NOT NULL,
      location VARCHAR(255) NOT NULL,
      total_seats INTEGER NOT NULL CHECK (total_seats > 0),
      available_seats INTEGER NOT NULL,
      price DECIMAL(10, 2) NOT NULL CHECK (price >= 0),
      organizer_id INTEGER NOT NULL REFERENCES users(id),
      created_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
      updated_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
      CHECK (available_seats >= 0 AND available_seats <= total_seats)
    );

    CREATE TABLE IF NOT EXISTS bookings (
      id SERIAL PRIMARY KEY,
      event_id INTEGER NOT NULL REFERENCES events(id) ON DELETE CASCADE,
      attendee_id INTEGER NOT NULL REFERENCES users(id),
      tickets_booked INTEGER NOT NULL CHECK (tickets_booked > 0),
      total_price DECIMAL(10, 2) NOT NULL CHECK (total_price >= 0),
      status VARCHAR(20) NOT NULL DEFAULT 'confirmed'
        CHECK (status IN ('confirmed', 'cancelled')),
      created_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
      updated_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP
    );
  `);
  console.log("Database connected and tables created successfully!");
};
var db_default = pool;

// src/modules/auth/auth.service.ts
var signupUser = async (data) => {
  const { name, email, password, role = "attendee" } = data;
  const hashedPassword = await bcrypt.hash(password, 10);
  const result = await db_default.query(
    `INSERT INTO users (name, email, password, role)
     VALUES ($1, $2, $3, $4)
     RETURNING id, name, email, role, created_at, updated_at`,
    [name, email, hashedPassword, role]
  );
  return result.rows[0];
};
var loginUser = async (data) => {
  const { email, password } = data;
  const result = await db_default.query(
    "SELECT * FROM users WHERE email = $1",
    [email]
  );
  if (result.rows.length === 0) {
    throw new Error("Invalid email or password");
  }
  const user = result.rows[0];
  const isPasswordValid = await bcrypt.compare(
    password,
    user.password
  );
  if (!isPasswordValid) {
    throw new Error("Invalid email or password");
  }
  const token = jwt.sign(
    { id: user.id, role: user.role },
    env.jwtSecret,
    { expiresIn: env.jwtExpiresIn }
  );
  return {
    token,
    user: {
      id: user.id,
      name: user.name,
      email: user.email,
      role: user.role
    }
  };
};

// src/modules/auth/auth.validation.ts
var validateSignup = (data) => {
  const { name, email, password, role } = data;
  if (!name || !email || !password) {
    return "Name, email and password are required";
  }
  if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email)) {
    return "Invalid email format";
  }
  if (password.length < 6) {
    return "Password must be at least 6 characters";
  }
  if (role && !["attendee", "organizer"].includes(role)) {
    return "Role must be attendee or organizer";
  }
  return null;
};
var validateLogin = (data) => {
  const { email, password } = data;
  if (!email || !password) {
    return "Email and password are required";
  }
  return null;
};

// src/utils/app-error.ts
var AppError = class extends Error {
  statusCode;
  constructor(message, statusCode) {
    super(message);
    this.statusCode = statusCode;
    this.name = "AppError";
    Error.captureStackTrace(this, this.constructor);
  }
};
var app_error_default = AppError;

// src/modules/auth/auth.controller.ts
var signup = async (req, res, next) => {
  try {
    const error = validateSignup(req.body);
    if (error) {
      throw new app_error_default(error, 400);
    }
    const user = await signupUser(req.body);
    return res.status(201).json({
      success: true,
      message: "User registered successfully",
      data: user
    });
  } catch (error) {
    if (error.code === "23505") {
      return next(new app_error_default("Email already exists", 409));
    }
    return next(error);
  }
};
var login = async (req, res, next) => {
  try {
    const error = validateLogin(req.body);
    if (error) {
      throw new app_error_default(error, 400);
    }
    const result = await loginUser(req.body);
    return res.status(200).json({
      success: true,
      message: "Login successful",
      data: result
    });
  } catch (error) {
    if (error.message === "Invalid email or password") {
      return next(new app_error_default("Invalid email or password", 401));
    }
    return next(error);
  }
};

// src/modules/auth/auth.route.ts
var router = Router();
router.post("/signup", signup);
router.post("/login", login);
var auth_route_default = router;

// src/modules/event/event.route.ts
import { Router as Router2 } from "express";

// src/modules/event/event.service.ts
var createEvent = async (data, organizerId) => {
  const {
    title,
    description,
    category,
    date,
    location,
    total_seats,
    price
  } = data;
  const result = await db_default.query(
    `INSERT INTO events
    (title, description, category, date, location,
     total_seats, available_seats, price, organizer_id)
    VALUES ($1,$2,$3,$4,$5,$6,$6,$7,$8)
    RETURNING *`,
    [title, description, category, date, location, total_seats, price, organizerId]
  );
  return result.rows[0];
};
var getAllEvents = async (search) => {
  const result = await db_default.query(
    `SELECT * FROM events
     WHERE ($1::text IS NULL
     OR title ILIKE '%' || $1 || '%'
     OR description ILIKE '%' || $1 || '%')
     ORDER BY created_at DESC`,
    [search || null]
  );
  return result.rows;
};
var getEventById = async (id) => {
  const result = await db_default.query(
    `SELECT e.*,
      json_build_object(
        'id', u.id,
        'name', u.name,
        'email', u.email
      ) AS organizer
     FROM events e
     JOIN users u ON e.organizer_id = u.id
     WHERE e.id = $1`,
    [id]
  );
  return result.rows[0];
};
var updateEvent = async (id, data, organizerId) => {
  const allowedFields = [
    "title",
    "description",
    "category",
    "date",
    "location",
    "total_seats",
    "price"
  ];
  const fields = Object.keys(data).filter(
    (key) => allowedFields.includes(key)
  );
  if (fields.length === 0) {
    throw new Error("No valid fields provided");
  }
  const client = await db_default.connect();
  try {
    await client.query("BEGIN");
    const eventResult = await client.query(
      "SELECT * FROM events WHERE id = $1 FOR UPDATE",
      [id]
    );
    if (!eventResult.rows.length) {
      throw new Error("EVENT_NOT_FOUND");
    }
    const event = eventResult.rows[0];
    if (Number(event.organizer_id) !== organizerId) {
      throw new Error("FORBIDDEN");
    }
    const values = [];
    const updates = [];
    for (const field of fields) {
      values.push(data[field]);
      updates.push(`${field} = $${values.length}`);
    }
    if (data.total_seats !== void 0) {
      const newTotal = Number(data.total_seats);
      if (!Number.isInteger(newTotal) || newTotal <= 0) {
        throw new Error("INVALID_SEATS");
      }
      const soldResult = await client.query(
        `SELECT COALESCE(SUM(tickets_booked), 0)::int AS sold
         FROM bookings
         WHERE event_id = $1 AND status = 'confirmed'`,
        [id]
      );
      const sold = soldResult.rows[0].sold;
      if (newTotal < sold) {
        throw new Error("SEATS_BELOW_SOLD");
      }
      values.push(newTotal - sold);
      updates.push(`available_seats = $${values.length}`);
    }
    values.push(id);
    const result = await client.query(
      `UPDATE events
       SET ${updates.join(", ")},
       updated_at = CURRENT_TIMESTAMP
       WHERE id = $${values.length}
       RETURNING *`,
      values
    );
    await client.query("COMMIT");
    return result.rows[0];
  } catch (error) {
    await client.query("ROLLBACK");
    throw error;
  } finally {
    client.release();
  }
};
var deleteEvent = async (id, organizerId) => {
  const client = await db_default.connect();
  try {
    await client.query("BEGIN");
    const event = await client.query(
      "SELECT * FROM events WHERE id = $1 FOR UPDATE",
      [id]
    );
    if (!event.rows.length) {
      throw new Error("EVENT_NOT_FOUND");
    }
    if (Number(event.rows[0].organizer_id) !== organizerId) {
      throw new Error("FORBIDDEN");
    }
    const bookings = await client.query(
      `SELECT id FROM bookings
       WHERE event_id = $1 AND status = 'confirmed'`,
      [id]
    );
    if (bookings.rows.length > 0) {
      throw new Error("EVENT_HAS_BOOKINGS");
    }
    await client.query(
      "DELETE FROM events WHERE id = $1",
      [id]
    );
    await client.query("COMMIT");
  } catch (error) {
    await client.query("ROLLBACK");
    throw error;
  } finally {
    client.release();
  }
};

// src/modules/event/event.validation.ts
var validateEvent = (data) => {
  const {
    title,
    description,
    category,
    date,
    location,
    total_seats,
    price
  } = data;
  if (!title || !description || !category || !date || !location || total_seats === void 0 || price === void 0) {
    return "All event fields are required";
  }
  if (isNaN(Date.parse(date))) {
    return "Invalid event date";
  }
  if (!Number.isInteger(Number(total_seats)) || Number(total_seats) <= 0) {
    return "Total seats must be a positive integer";
  }
  if (!Number.isFinite(Number(price)) || Number(price) < 0) {
    return "Price must be zero or greater";
  }
  return null;
};

// src/modules/event/event.controller.ts
var createEventController = async (req, res, next) => {
  try {
    const error = validateEvent(req.body);
    if (error) {
      throw new app_error_default(error, 400);
    }
    const user = req.user;
    const event = await createEvent(req.body, user.id);
    return res.status(201).json({
      success: true,
      message: "Event created successfully",
      data: event
    });
  } catch (error) {
    return next(error);
  }
};
var getAllEventsController = async (req, res, next) => {
  try {
    const search = req.query.search;
    const events = await getAllEvents(search);
    return res.status(200).json({
      success: true,
      message: "Events retrieved successfully",
      data: events
    });
  } catch (error) {
    return next(error);
  }
};
var getEventByIdController = async (req, res, next) => {
  try {
    const id = Number(req.params.id);
    if (!Number.isInteger(id) || id <= 0) {
      throw new app_error_default("Invalid event ID", 400);
    }
    const event = await getEventById(id);
    if (!event) {
      throw new app_error_default("Event not found", 404);
    }
    return res.status(200).json({
      success: true,
      message: "Event retrieved successfully",
      data: event
    });
  } catch (error) {
    return next(error);
  }
};
var updateEventController = async (req, res, next) => {
  try {
    const id = Number(req.params.id);
    if (!Number.isInteger(id) || id <= 0) {
      throw new app_error_default("Invalid event ID", 400);
    }
    const user = req.user;
    const event = await updateEvent(id, req.body, user.id);
    return res.status(200).json({
      success: true,
      message: "Event updated successfully",
      data: event
    });
  } catch (error) {
    const errors = {
      EVENT_NOT_FOUND: {
        status: 404,
        message: "Event not found"
      },
      FORBIDDEN: {
        status: 403,
        message: "You do not own this event"
      },
      INVALID_SEATS: {
        status: 400,
        message: "Invalid total seats"
      },
      SEATS_BELOW_SOLD: {
        status: 400,
        message: "Total seats cannot be less than booked seats"
      }
    };
    if (error.message === "No valid fields provided") {
      return next(new app_error_default(error.message, 400));
    }
    const known = errors[error.message];
    if (known) {
      return next(new app_error_default(known.message, known.status));
    }
    return next(error);
  }
};
var deleteEventController = async (req, res, next) => {
  try {
    const id = Number(req.params.id);
    if (!Number.isInteger(id) || id <= 0) {
      throw new app_error_default("Invalid event ID", 400);
    }
    const user = req.user;
    await deleteEvent(id, user.id);
    return res.status(200).json({
      success: true,
      message: "Event deleted successfully",
      data: null
    });
  } catch (error) {
    const errors = {
      EVENT_NOT_FOUND: {
        status: 404,
        message: "Event not found"
      },
      FORBIDDEN: {
        status: 403,
        message: "You do not own this event"
      },
      EVENT_HAS_BOOKINGS: {
        status: 400,
        message: "Cannot delete event with confirmed bookings"
      }
    };
    const known = errors[error.message];
    if (known) {
      return next(new app_error_default(known.message, known.status));
    }
    return next(error);
  }
};

// src/middleware/auth.middleware.ts
import jwt2 from "jsonwebtoken";
var authenticate = (req, res, next) => {
  try {
    const authHeader = req.headers.authorization;
    if (!authHeader) {
      return res.status(401).json({
        success: false,
        message: "Authentication required"
      });
    }
    const token = authHeader.startsWith("Bearer ") ? authHeader.slice(7) : authHeader;
    const decoded = jwt2.verify(token, env.jwtSecret);
    req.user = decoded;
    next();
  } catch {
    return res.status(401).json({
      success: false,
      message: "Invalid or expired token"
    });
  }
};
var authorizeOrganizer = (req, res, next) => {
  if (req.user?.role !== "organizer") {
    return res.status(403).json({
      success: false,
      message: "Only organizers can perform this action"
    });
  }
  next();
};

// src/modules/event/event.route.ts
var router2 = Router2();
router2.post("/", authenticate, authorizeOrganizer, createEventController);
router2.get("/", getAllEventsController);
router2.get("/:id", getEventByIdController);
router2.patch("/:id", authenticate, authorizeOrganizer, updateEventController);
router2.delete("/:id", authenticate, authorizeOrganizer, deleteEventController);
var event_route_default = router2;

// src/modules/booking/booking.route.ts
import { Router as Router3 } from "express";

// src/modules/booking/booking.validation.ts
var validateBooking = (data) => {
  const { event_id, tickets_booked } = data;
  if (!event_id || !tickets_booked) {
    return "Event ID and tickets booked are required";
  }
  if (!Number.isInteger(Number(event_id)) || Number(event_id) <= 0) {
    return "Event ID must be a positive integer";
  }
  if (!Number.isInteger(Number(tickets_booked)) || Number(tickets_booked) <= 0) {
    return "Tickets booked must be a positive integer";
  }
  return null;
};

// src/modules/booking/booking.service.ts
var createBooking = async (data, attendeeId) => {
  const client = await db_default.connect();
  try {
    await client.query("BEGIN");
    const { event_id, tickets_booked } = data;
    const eventResult = await client.query(
      "SELECT * FROM events WHERE id = $1 FOR UPDATE",
      [event_id]
    );
    if (eventResult.rows.length === 0) {
      throw new Error("EVENT_NOT_FOUND");
    }
    const event = eventResult.rows[0];
    if (Number(event.organizer_id) === attendeeId) {
      throw new Error("CANNOT_BOOK_OWN_EVENT");
    }
    if (new Date(event.date).getTime() <= Date.now()) {
      throw new Error("EVENT_DATE_PASSED");
    }
    if (Number(event.available_seats) < tickets_booked) {
      throw new Error("INSUFFICIENT_SEATS");
    }
    const totalPrice = Number(event.price) * tickets_booked;
    await client.query(
      `UPDATE events
       SET available_seats = available_seats - $1,
           updated_at = CURRENT_TIMESTAMP
       WHERE id = $2`,
      [tickets_booked, event_id]
    );
    const bookingResult = await client.query(
      `INSERT INTO bookings
       (event_id, attendee_id, tickets_booked, total_price, status)
       VALUES ($1, $2, $3, $4, 'confirmed')
       RETURNING *`,
      [event_id, attendeeId, tickets_booked, totalPrice]
    );
    await client.query("COMMIT");
    return bookingResult.rows[0];
  } catch (error) {
    await client.query("ROLLBACK");
    throw error;
  } finally {
    client.release();
  }
};
var getMyBookings = async (attendeeId) => {
  const result = await db_default.query(
    `SELECT
      b.*,
      json_build_object(
        'id', e.id,
        'title', e.title,
        'date', e.date,
        'location', e.location
      ) AS event
    FROM bookings b
    JOIN events e ON b.event_id = e.id
    WHERE b.attendee_id = $1
    ORDER BY b.created_at DESC`,
    [attendeeId]
  );
  return result.rows;
};
var cancelBooking = async (bookingId, attendeeId) => {
  const client = await db_default.connect();
  try {
    await client.query("BEGIN");
    const bookingResult = await client.query(
      `SELECT * FROM bookings
       WHERE id = $1
       FOR UPDATE`,
      [bookingId]
    );
    if (bookingResult.rows.length === 0) {
      throw new Error("BOOKING_NOT_FOUND");
    }
    const booking = bookingResult.rows[0];
    if (Number(booking.attendee_id) !== attendeeId) {
      throw new Error("FORBIDDEN");
    }
    if (booking.status === "cancelled") {
      throw new Error("ALREADY_CANCELLED");
    }
    const eventResult = await client.query(
      `SELECT * FROM events
       WHERE id = $1
       FOR UPDATE`,
      [booking.event_id]
    );
    const event = eventResult.rows[0];
    if (new Date(event.date).getTime() <= Date.now()) {
      throw new Error("EVENT_DATE_PASSED");
    }
    await client.query(
      `UPDATE bookings
       SET status = 'cancelled',
           updated_at = CURRENT_TIMESTAMP
       WHERE id = $1`,
      [bookingId]
    );
    await client.query(
      `UPDATE events
       SET available_seats = available_seats + $1,
           updated_at = CURRENT_TIMESTAMP
       WHERE id = $2`,
      [booking.tickets_booked, booking.event_id]
    );
    await client.query("COMMIT");
    return {
      ...booking,
      status: "cancelled"
    };
  } catch (error) {
    await client.query("ROLLBACK");
    throw error;
  } finally {
    client.release();
  }
};

// src/modules/booking/booking.controller.ts
var createBookingController = async (req, res, next) => {
  try {
    const error = validateBooking(req.body);
    if (error) {
      throw new app_error_default(error, 400);
    }
    const attendeeId = req.user.id;
    const booking = await createBooking(req.body, attendeeId);
    return res.status(201).json({
      success: true,
      message: "Booking created successfully",
      data: booking
    });
  } catch (error) {
    const errors = {
      EVENT_NOT_FOUND: { status: 404, message: "Event not found" },
      CANNOT_BOOK_OWN_EVENT: { status: 403, message: "Organizer cannot book their own event" },
      EVENT_DATE_PASSED: { status: 400, message: "Cannot book a past event" },
      INSUFFICIENT_SEATS: { status: 400, message: "Not enough available seats" }
    };
    const knownError = errors[error.message];
    if (knownError) {
      return next(new app_error_default(knownError.message, knownError.status));
    }
    return next(error);
  }
};
var getMyBookingsController = async (req, res, next) => {
  try {
    const attendeeId = req.user.id;
    const bookings = await getMyBookings(attendeeId);
    return res.status(200).json({
      success: true,
      message: "Bookings retrieved successfully",
      data: bookings
    });
  } catch (error) {
    return next(error);
  }
};
var cancelBookingController = async (req, res, next) => {
  try {
    const bookingId = Number(req.params.id);
    const attendeeId = req.user.id;
    if (!Number.isInteger(bookingId) || bookingId <= 0) {
      throw new app_error_default("Invalid booking ID", 400);
    }
    const booking = await cancelBooking(bookingId, attendeeId);
    return res.status(200).json({
      success: true,
      message: "Booking cancelled successfully",
      data: booking
    });
  } catch (error) {
    const errors = {
      BOOKING_NOT_FOUND: { status: 404, message: "Booking not found" },
      FORBIDDEN: { status: 403, message: "You are not allowed to cancel this booking" },
      ALREADY_CANCELLED: { status: 409, message: "Booking is already cancelled" },
      EVENT_DATE_PASSED: { status: 400, message: "Cannot cancel booking after event date" }
    };
    const knownError = errors[error.message];
    if (knownError) {
      return next(new app_error_default(knownError.message, knownError.status));
    }
    return next(error);
  }
};

// src/modules/booking/booking.route.ts
var router3 = Router3();
router3.post("/", authenticate, createBookingController);
router3.get("/", authenticate, getMyBookingsController);
router3.patch("/:id/cancel", authenticate, cancelBookingController);
var booking_route_default = router3;

// src/middleware/error.middleware.ts
var errorMiddleware = (error, req, res, next) => {
  if (res.headersSent) {
    return next(error);
  }
  const statusCode = error.statusCode || 500;
  return res.status(statusCode).json({
    success: false,
    message: statusCode === 500 ? "Internal server error" : error.message,
    errors: error.errors || []
  });
};
var error_middleware_default = errorMiddleware;

// src/app.ts
var app = express();
app.use(express.json());
app.use("/api/v1/auth", auth_route_default);
app.use("/api/v1/events", event_route_default);
app.use("/api/v1/bookings", booking_route_default);
app.use(error_middleware_default);
var app_default = app;

// src/vercel.ts
var dbReady = null;
var handler = async (req, res) => {
  try {
    if (!dbReady) {
      dbReady = connectDB();
    }
    await dbReady;
    return app_default(req, res);
  } catch (error) {
    console.error("Database connection failed:", error);
    dbReady = null;
    return res.status(500).json({
      success: false,
      message: "Database connection failed"
    });
  }
};
var vercel_default = handler;
export {
  vercel_default as default
};
//# sourceMappingURL=vercel.js.map