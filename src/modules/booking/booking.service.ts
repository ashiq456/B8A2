
import pool from "../../config/db";

export const createBooking = async (
  data: any,
  attendeeId: number
) => {
  const client = await pool.connect();

  try {
    await client.query("BEGIN");

    const { event_id, tickets_booked } = data;

    // Lock event row to prevent simultaneous overbooking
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
export const getMyBookings = async (attendeeId: number) => {
  const result = await pool.query(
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

export const cancelBooking = async (
  bookingId: number,
  attendeeId: number
) => {
  const client = await pool.connect();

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
      status: "cancelled",
    };

  } catch (error) {
    await client.query("ROLLBACK");
    throw error;
  } finally {
    client.release();
  }
};