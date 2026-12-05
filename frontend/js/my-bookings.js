// my-bookings.js
//
// Renders the list of bookings on my-bookings.html and lets the
// user edit or cancel a booking.

let cachedRooms = [];
let cachedBookings = [];

function escapeHtml(text) {
  const div = document.createElement("div");
  div.textContent = text ?? "";
  return div.innerHTML;
}

function formatTime(time24) {
  const [hStr, mStr] = (time24 || "").split(":");
  const hour = Number(hStr);
  if (Number.isNaN(hour) || !mStr) return time24;
  const period = hour >= 12 ? "PM" : "AM";
  const displayHour = hour % 12 || 12;
  return `${displayHour}:${mStr} ${period}`;
}

function showInlineError(container, message) {
  container.querySelectorAll(".bookings-error-banner").forEach((el) => el.remove());
  const errEl = document.createElement("p");
  errEl.className = "status-message error bookings-error-banner";
  errEl.textContent = message;
  container.prepend(errEl);
}

async function renderBookings() {
  const container = document.getElementById("bookings-list");

  try {
    const bookings = await getBookings();
    let rooms = [];
    try {
      rooms = await getRooms();
    } catch {
      // Fall back to showing roomId if the rooms list fails to load
    }

    cachedRooms = rooms;
    cachedBookings = [...(bookings || [])].sort((a, b) =>
      `${a.date} ${a.startTime}`.localeCompare(`${b.date} ${b.startTime}`)
    );

    if (cachedBookings.length === 0) {
      container.innerHTML =
        '<p>No bookings yet. <a href="booking.html">Book a room</a> to get started.</p>';
      return;
    }

    const roomNames = new Map(rooms.map((r) => [r.id, r.name]));

    container.innerHTML = cachedBookings
      .map((booking) => {
        const roomName = roomNames.get(booking.roomId) || booking.roomId;
        const bookedByLine = booking.bookedBy
          ? `<p><strong>Booked by:</strong> ${escapeHtml(booking.bookedBy)}</p>`
          : "";
        const purposeLine = booking.purpose
          ? `<p><strong>Purpose:</strong> ${escapeHtml(booking.purpose)}</p>`
          : "";

        return `
          <div class="booking-item" data-booking-id="${escapeHtml(booking.id)}">
            <div class="booking-details">
              <h3>${escapeHtml(roomName)}</h3>
              <p><strong>Club:</strong> ${escapeHtml(booking.clubName)}</p>
              ${bookedByLine}
              <p><strong>When:</strong> ${escapeHtml(booking.date)}, ${escapeHtml(
          formatTime(booking.startTime)
        )} – ${escapeHtml(formatTime(booking.endTime))}</p>
              ${purposeLine}
            </div>
            <div class="booking-actions">
              <button type="button" class="btn-danger cancel-btn" data-id="${escapeHtml(
                booking.id
              )}">Cancel</button>
              <button type="button" class="btn-secondary edit-btn" data-edit-id="${escapeHtml(
                booking.id
              )}">Edit</button>
            </div>
          </div>
        `;
      })
      .join("");

    container.querySelectorAll(".edit-btn").forEach((button) => {
      button.addEventListener("click", () => openEditForm(button.dataset.editId));
    });

    container.querySelectorAll(".cancel-btn").forEach((button) => {
      button.addEventListener("click", () => handleCancelClick(button));
    });
  } catch (err) {
    container.innerHTML = `<p class="status-message error">${escapeHtml(
      err.message || "Failed to load bookings."
    )}</p>`;
  }
}

function openEditForm(bookingId) {
  const booking = cachedBookings.find((b) => b.id === bookingId);
  const card = document.querySelector(
    `.booking-item[data-booking-id="${CSS.escape(bookingId)}"]`
  );
  if (!booking || !card) return;

  const roomOptions = (cachedRooms.length > 0
    ? cachedRooms
    : [{ id: booking.roomId, name: booking.roomId }]
  )
    .map(
      (r) =>
        `<option value="${escapeHtml(r.id)}" ${
          r.id === booking.roomId ? "selected" : ""
        }>${escapeHtml(r.name)}</option>`
    )
    .join("");

  card.classList.add("is-editing");
  card.innerHTML = `
    <form class="inline-edit-form">
      <h3>Edit Booking</h3>
      <div class="edit-grid">
        <div>
          <label>Room</label>
          <select name="roomId" required>${roomOptions}</select>
        </div>
        <div>
          <label>Your Name</label>
          <input type="text" name="bookedBy" value="${escapeHtml(
            booking.bookedBy || ""
          )}" placeholder="e.g. Alex Rivera" />
        </div>
        <div>
          <label>Club Name</label>
          <input type="text" name="clubName" value="${escapeHtml(
            booking.clubName
          )}" required />
        </div>
        <div>
          <label>Date</label>
          <input type="date" name="date" value="${escapeHtml(
    booking.date
  )}" required />
        </div>
        <div>
          <label>Start Time</label>
          <input type="time" name="startTime" value="${escapeHtml(
            booking.startTime
          )}" required />
        </div>
        <div>
          <label>End Time</label>
          <input type="time" name="endTime" value="${escapeHtml(
            booking.endTime
          )}" required />
        </div>
      </div>
      <label>Purpose</label>
      <textarea name="purpose" rows="2">${escapeHtml(
        booking.purpose || ""
      )}</textarea>
      <p class="status-message edit-status"></p>
      <div class="booking-actions">
        <button type="submit" class="save-edit-btn">Save</button>
        <button type="button" class="btn-secondary cancel-edit-btn">Back</button>
      </div>
    </form>
  `;

  const form = card.querySelector(".inline-edit-form");
  const statusEl = form.querySelector(".edit-status");
  const saveBtn = form.querySelector(".save-edit-btn");

  form.querySelector(".cancel-edit-btn").addEventListener("click", renderBookings);

  form.addEventListener("submit", async (event) => {
    event.preventDefault();
    statusEl.textContent = "";
    statusEl.className = "status-message edit-status";

    const updatedData = {
      roomId: form.roomId.value.trim(),
      bookedBy: form.bookedBy.value.trim(),
      clubName: form.clubName.value.trim(),
      date: form.date.value,
      startTime: form.startTime.value,
      endTime: form.endTime.value,
      purpose: form.purpose.value.trim(),
    };

    if (
      !updatedData.roomId ||
      !updatedData.clubName ||
      !updatedData.date ||
      !updatedData.startTime ||
      !updatedData.endTime
    ) {
      statusEl.textContent = "Please fill in all required booking fields.";
      statusEl.classList.add("error");
      return;
    }

    if (updatedData.endTime <= updatedData.startTime) {
      statusEl.textContent = "End time must be after start time.";
      statusEl.classList.add("error");
      return;
    }

    saveBtn.disabled = true;
    saveBtn.textContent = "Saving...";

    try {
      await updateBooking(bookingId, updatedData);
      await renderBookings();
    } catch (err) {
      statusEl.textContent = err.message || "Failed to update booking.";
      statusEl.classList.add("error");
      saveBtn.disabled = false;
      saveBtn.textContent = "Save";
    }
  });
}

async function handleCancelClick(button) {
  const bookingId = button.dataset.id;
  const container = document.getElementById("bookings-list");
  const originalText = button.textContent;

  button.disabled = true;
  button.textContent = "Canceling...";

  try {
    await deleteBooking(bookingId);
    await renderBookings();
  } catch (err) {
    button.disabled = false;
    button.textContent = originalText;
    showInlineError(container, err.message || "Failed to cancel booking.");
  }
}

document.addEventListener("DOMContentLoaded", renderBookings);
