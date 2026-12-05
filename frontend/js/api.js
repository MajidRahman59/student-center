// api.js
//
// This file is the ONLY place that talks to the backend.
// rooms.js / booking.js / my-bookings.js all call the functions below -
// they never use fetch() directly. This keeps things organized and
// makes Stage 3 (integration) simple: you only edit this one file.
//
// STAGE 1 (Frontend only, no backend yet):
//   Leave this file as-is. The functions below return hardcoded
//   "mock" data so you can build and style your pages first.
//
// STAGE 3 (Integration):
//   Replace the body of each function with a real fetch() call to
//   your Express server, started with "npm start" at http://localhost:3000.
//   Examples are shown in the comments below each function.

// ---------- Helpers ----------

async function fetchJson(url, options) {
  const response = await fetch(url, options);
  const data = await response.json().catch(() => ({}));
  if (!response.ok) {
    throw new Error(data.error || `Request failed (${response.status})`);
  }
  return data;
}

// ---------- Rooms ----------

async function getRooms() {
  return fetchJson("/api/rooms");
}

async function getRoomById(id) {
  return fetchJson(`/api/rooms/${encodeURIComponent(id)}`);
}

// ---------- Bookings ----------

async function getBookings() {
  return fetchJson("/api/bookings");
}

async function createBooking(bookingData) {
  return fetchJson("/api/bookings", {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify(bookingData),
  });
}

async function updateBooking(id, bookingData) {
  return fetchJson(`/api/bookings/${encodeURIComponent(id)}`, {
    method: "PUT",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify(bookingData),
  });
}

async function deleteBooking(id) {
  return fetchJson(`/api/bookings/${encodeURIComponent(id)}`, {
    method: "DELETE",
  });
}
