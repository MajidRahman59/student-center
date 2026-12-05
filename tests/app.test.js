const { test, describe, before, after, beforeEach } = require("node:test");
const assert = require("node:assert/strict");
const fs = require("node:fs");
const path = require("node:path");
const http = require("node:http");

const app = require("../backend/server");

const BOOKINGS_FILE = path.join(
  __dirname,
  "..",
  "backend",
  "data",
  "bookings.json"
);

let server;
let baseUrl;
let originalBookings;

function futureDate(daysAhead = 30) {
  const dt = new Date(Date.now() + daysAhead * 86400_000);
  const y = dt.getFullYear();
  const m = String(dt.getMonth() + 1).padStart(2, "0");
  const d = String(dt.getDate()).padStart(2, "0");
  return `${y}-${m}-${d}`;
}

describe("UH Student Center Room Booking API & Pages", () => {
  before(async () => {
    originalBookings = fs.readFileSync(BOOKINGS_FILE, "utf-8");
    server = http.createServer(app);
    await new Promise((resolve) => server.listen(0, "127.0.0.1", resolve));
    const { port } = server.address();
    baseUrl = `http://127.0.0.1:${port}`;
  });

  beforeEach(() => {
    fs.writeFileSync(BOOKINGS_FILE, "[]", "utf-8");
  });

  after(async () => {
    fs.writeFileSync(BOOKINGS_FILE, originalBookings, "utf-8");
    await new Promise((resolve) => server.close(resolve));
  });

  test("serves static HTML pages", async () => {
    for (const page of ["/", "/index.html", "/booking.html", "/my-bookings.html"]) {
      const res = await fetch(`${baseUrl}${page}`);
      assert.equal(res.status, 200, `Expected 200 for ${page}`);
    }
  });

  test("GET /api/rooms and GET /api/rooms/:id", async () => {
    const resAll = await fetch(`${baseUrl}/api/rooms`);
    assert.equal(resAll.status, 200);
    const rooms = await resAll.json();
    assert.equal(rooms.length, 5);

    const resOne = await fetch(`${baseUrl}/api/rooms/r1`);
    assert.equal(resOne.status, 200);
    const room = await resOne.json();
    assert.equal(room.name, "Bayou City Room");

    const resMissing = await fetch(`${baseUrl}/api/rooms/unknown`);
    assert.equal(resMissing.status, 404);
  });

  test("POST /api/bookings validates inputs and rejects bad payloads", async () => {
    const date = futureDate(30);
    const cases = [
      { body: { roomId: "r1" }, desc: "missing fields" },
      {
        body: {
          roomId: "r1",
          clubName: "Chess",
          date: "2026-02-30",
          startTime: "14:00",
          endTime: "15:00",
        },
        desc: "invalid calendar date",
      },
      {
        body: {
          roomId: "r1",
          clubName: "Chess",
          date,
          startTime: "2pm",
          endTime: "15:00",
        },
        desc: "invalid time format",
      },
      {
        body: {
          roomId: "r1",
          clubName: "Chess",
          date,
          startTime: "15:00",
          endTime: "14:00",
        },
        desc: "endTime before startTime",
      },
      {
        body: {
          roomId: "nonexistent",
          clubName: "Chess",
          date,
          startTime: "14:00",
          endTime: "15:00",
        },
        desc: "unknown roomId",
      },
    ];

    for (const { body, desc } of cases) {
      const res = await fetch(`${baseUrl}/api/bookings`, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify(body),
      });
      assert.equal(res.status, 400, `Expected 400 for ${desc}`);
    }
  });

  test("POST /api/bookings accepts README example payload without bookedBy", async () => {
    const res = await fetch(`${baseUrl}/api/bookings`, {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({
        roomId: "r1",
        clubName: "Chess Club",
        date: "2026-10-01",
        startTime: "14:00",
        endTime: "15:00",
        purpose: "Weekly meeting",
      }),
    });
    assert.equal(res.status, 201);
    const created = await res.json();
    assert.equal(created.date, "2026-10-01");
    assert.equal(created.bookedBy, undefined);
  });

  test("POST, PUT, conflict detection, and DELETE lifecycle", async () => {
    const date = futureDate(30);

    // Create first booking
    const create1 = await fetch(`${baseUrl}/api/bookings`, {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({
        roomId: "r1",
        bookedBy: "Alex Rivera",
        clubName: "Chess Club",
        date,
        startTime: "14:00",
        endTime: "15:00",
        purpose: "Weekly practice",
      }),
    });
    assert.equal(create1.status, 201);
    const b1 = await create1.json();
    assert.ok(b1.id);
    assert.equal(b1.bookedBy, "Alex Rivera");

    // Overlapping booking on same room/date -> 409
    const conflict = await fetch(`${baseUrl}/api/bookings`, {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({
        roomId: "r1",
        clubName: "Robotics Club",
        date,
        startTime: "14:30",
        endTime: "15:30",
      }),
    });
    assert.equal(conflict.status, 409);

    // Adjacent non-overlapping booking -> 201
    const create2 = await fetch(`${baseUrl}/api/bookings`, {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({
        roomId: "r1",
        clubName: "Robotics Club",
        date,
        startTime: "15:00",
        endTime: "16:00",
      }),
    });
    assert.equal(create2.status, 201);
    const b2 = await create2.json();

    // Update b1 without conflicting with itself -> 200
    // Also verify omitting bookedBy preserves existing bookedBy
    const updateOk = await fetch(`${baseUrl}/api/bookings/${b1.id}`, {
      method: "PUT",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({
        roomId: "r1",
        clubName: "Chess Club",
        date,
        startTime: "13:30",
        endTime: "14:30",
        purpose: "Tournament prep",
      }),
    });
    assert.equal(updateOk.status, 200);
    const updated = await updateOk.json();
    assert.equal(updated.purpose, "Tournament prep");
    assert.equal(updated.bookedBy, "Alex Rivera");

    // Passing bookedBy: "" explicitly clears bookedBy
    const clearBookedBy = await fetch(`${baseUrl}/api/bookings/${b1.id}`, {
      method: "PUT",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({
        roomId: "r1",
        bookedBy: "",
        clubName: "Chess Club",
        date,
        startTime: "13:30",
        endTime: "14:30",
        purpose: "Tournament prep",
      }),
    });
    assert.equal(clearBookedBy.status, 200);
    assert.equal((await clearBookedBy.json()).bookedBy, undefined);

    // Update b1 into b2's slot -> 409
    const updateConflict = await fetch(`${baseUrl}/api/bookings/${b1.id}`, {
      method: "PUT",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({
        roomId: "r1",
        clubName: "Chess Club",
        date,
        startTime: "15:15",
        endTime: "16:00",
      }),
    });
    assert.equal(updateConflict.status, 409);

    // Update nonexistent -> 404
    const updateMissing = await fetch(`${baseUrl}/api/bookings/missing`, {
      method: "PUT",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({
        roomId: "r1",
        clubName: "Chess Club",
        date,
        startTime: "10:00",
        endTime: "11:00",
      }),
    });
    assert.equal(updateMissing.status, 404);

    // Delete both
    assert.equal(
      (await fetch(`${baseUrl}/api/bookings/${b1.id}`, { method: "DELETE" })).status,
      200
    );
    assert.equal(
      (await fetch(`${baseUrl}/api/bookings/${b2.id}`, { method: "DELETE" })).status,
      200
    );
    assert.equal(
      (await fetch(`${baseUrl}/api/bookings/${b1.id}`, { method: "DELETE" })).status,
      404
    );

    const list = await (await fetch(`${baseUrl}/api/bookings`)).json();
    assert.deepEqual(list, []);
  });

  test("returns JSON errors for malformed JSON and unknown API routes", async () => {
    const badJson = await fetch(`${baseUrl}/api/bookings`, {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: "{bad json",
    });
    assert.equal(badJson.status, 400);
    assert.match(badJson.headers.get("content-type") || "", /application\/json/);
    assert.equal((await badJson.json()).error, "Invalid JSON request body");

    const unknownApi = await fetch(`${baseUrl}/api/does-not-exist`);
    assert.equal(unknownApi.status, 404);
    assert.match(unknownApi.headers.get("content-type") || "", /application\/json/);
    assert.equal((await unknownApi.json()).error, "API endpoint not found");
  });
});
