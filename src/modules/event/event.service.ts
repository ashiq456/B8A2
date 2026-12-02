
import pool from "../../config/db";

export const createEvent = async (data: any, organizerId: number) => {
  const {
    title,
    description,
    category,
    date,
    location,
    total_seats,
    price,
  } = data;

  const result = await pool.query(
    `INSERT INTO events
    (title, description, category, date, location,
     total_seats, available_seats, price, organizer_id)
    VALUES ($1,$2,$3,$4,$5,$6,$6,$7,$8)
    RETURNING *`,
    [title, description, category, date, location, total_seats, price, organizerId]
  );

  return result.rows[0];
};

export const getAllEvents = async (search?: string) => {
  const result = await pool.query(
    `SELECT * FROM events
     WHERE ($1::text IS NULL
     OR title ILIKE '%' || $1 || '%'
     OR description ILIKE '%' || $1 || '%')
     ORDER BY created_at DESC`,
    [search || null]
  );

  return result.rows;
};

export const getEventById = async (id: number) => {
  const result = await pool.query(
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

export const updateEvent = async (
  id: number,
  data: any,
  organizerId: number
) => {
  const allowedFields = [
    "title", "description", "category",
    "date", "location", "total_seats", "price",
  ];

  const fields = Object.keys(data).filter((key) =>
    allowedFields.includes(key)
  );

  if (fields.length === 0) {
    throw new Error("No valid fields provided");
  }

  const client = await pool.connect();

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

    const values: any[] = [];
    const updates: string[] = [];

    for (const field of fields) {
      values.push(data[field]);
      updates.push(`${field} = $${values.length}`);
    }

    if (data.total_seats !== undefined) {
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

export const deleteEvent = async (
  id: number,
  organizerId: number
) => {
  const client = await pool.connect();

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
