// Stage 2: Bookings API
//
// Endpoints to implement in this file:
//   GET    /api/bookings       -> return the full list of bookings
//   POST   /api/bookings       -> create a new booking, save it to bookings.json
//   DELETE /api/bookings/:id   -> remove a booking by id
//
// A booking object looks like this:
// {
//   "id": "b1",              // generate with Date.now().toString()
//   "roomId": "r1",
//   "clubName": "Chess Club",
//   "date": "2026-10-01",
//   "startTime": "14:00",
//   "endTime": "15:00",
//   "purpose": "Weekly meeting"
// }

const express = require("express");
const router = express.Router();
const { readData, writeData } = require("../utils/jsonStore");

const DATE_RE = /^\d{4}-\d{2}-\d{2}$/;
const TIME_RE = /^([01]\d|2[0-3]):[0-5]\d$/;

function isValidCalendarDate(dateStr) {
  if (!DATE_RE.test(dateStr)) return false;
  const [year, month, day] = dateStr.split("-").map(Number);
  const dt = new Date(year, month - 1, day);
  return (
    dt.getFullYear() === year &&
    dt.getMonth() === month - 1 &&
    dt.getDate() === day
  );
}

/**
 * Validates and normalizes a booking payload for both creation and updates.
 * Returns { status, error } on failure, or { data } on success.
 */
function validateBookingPayload(body, existingBookings, excludeId = null) {
  const raw = body || {};
  const roomId = typeof raw.roomId === "string" ? raw.roomId.trim() : "";
  const bookedBy = typeof raw.bookedBy === "string" ? raw.bookedBy.trim() : "";
  const clubName = typeof raw.clubName === "string" ? raw.clubName.trim() : "";
  const date = typeof raw.date === "string" ? raw.date.trim() : "";
  const startTime = typeof raw.startTime === "string" ? raw.startTime.trim() : "";
  const endTime = typeof raw.endTime === "string" ? raw.endTime.trim() : "";
  const purpose = typeof raw.purpose === "string" ? raw.purpose.trim() : "";

  if (!roomId || !clubName || !date || !startTime || !endTime) {
    return {
      status: 400,
      error: "roomId, clubName, date, startTime, and endTime are required",
    };
  }

  if (!isValidCalendarDate(date)) {
    return { status: 400, error: "date must be a valid YYYY-MM-DD date" };
  }

  if (!TIME_RE.test(startTime) || !TIME_RE.test(endTime)) {
    return { status: 400, error: "startTime and endTime must be valid HH:MM times" };
  }

  if (endTime <= startTime) {
    return { status: 400, error: "endTime must be after startTime" };
  }

  const rooms = readData("rooms.json");
  if (!rooms.some((r) => r.id === roomId)) {
    return { status: 400, error: "Invalid roomId" };
  }

  const hasConflict = existingBookings.some(
    (b) =>
      b.id !== excludeId &&
      b.roomId === roomId &&
      b.date === date &&
      b.startTime < endTime &&
      startTime < b.endTime
  );
  if (hasConflict) {
    return {
      status: 409,
      error: "That room is already booked during the selected time.",
    };
  }

  return {
    data: { roomId, bookedBy, clubName, date, startTime, endTime, purpose },
  };
}

// GET /api/bookings
router.get("/", (req, res) => {
  const bookings = readData("bookings.json");
  res.json(bookings);
});

// POST /api/bookings
router.post("/", (req, res) => {
  const bookings = readData("bookings.json");
  const result = validateBookingPayload(req.body, bookings);

  if (result.error) {
    return res.status(result.status).json({ error: result.error });
  }

  let id = Date.now().toString();
  while (bookings.some((b) => b.id === id)) {
    id = `${Date.now()}-${Math.random().toString(36).slice(2, 6)}`;
  }

  const newBooking = {
    id,
    roomId: result.data.roomId,
    clubName: result.data.clubName,
    date: result.data.date,
    startTime: result.data.startTime,
    endTime: result.data.endTime,
    purpose: result.data.purpose,
    ...(result.data.bookedBy ? { bookedBy: result.data.bookedBy } : {}),
  };
  bookings.push(newBooking);
  writeData("bookings.json", bookings);

  res.status(201).json(newBooking);
});

// PUT /api/bookings/:id
router.put("/:id", (req, res) => {
  const bookings = readData("bookings.json");
  const index = bookings.findIndex((b) => b.id === req.params.id);

  if (index === -1) {
    return res.status(404).json({ error: "Booking not found" });
  }

  const result = validateBookingPayload(req.body, bookings, req.params.id);
  if (result.error) {
    return res.status(result.status).json({ error: result.error });
  }

  const hasBookedByField =
    req.body !== null &&
    typeof req.body === "object" &&
    Object.prototype.hasOwnProperty.call(req.body, "bookedBy");

  const finalBookedBy = hasBookedByField
    ? result.data.bookedBy
    : bookings[index].bookedBy || "";

  const updatedBooking = {
    id: bookings[index].id,
    roomId: result.data.roomId,
    clubName: result.data.clubName,
    date: result.data.date,
    startTime: result.data.startTime,
    endTime: result.data.endTime,
    purpose: result.data.purpose,
    ...(finalBookedBy ? { bookedBy: finalBookedBy } : {}),
  };

  bookings[index] = updatedBooking;
  writeData("bookings.json", bookings);

  res.json(updatedBooking);
});

// DELETE /api/bookings/:id
router.delete("/:id", (req, res) => {
  const bookings = readData("bookings.json");
  const filtered = bookings.filter((b) => b.id !== req.params.id);

  if (filtered.length === bookings.length) {
    return res.status(404).json({ error: "Booking not found" });
  }

  writeData("bookings.json", filtered);
  res.status(200).json({ message: "Booking canceled" });
});

module.exports = router;
