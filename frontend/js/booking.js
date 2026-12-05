// booking.js
//
// Handles the "Book a Room" form on booking.html.
// Use rooms.js as your reference for how to fetch data and build
// HTML with template strings.

async function populateRoomSelect() {
  const select = document.getElementById("room-select");
  const statusEl = document.getElementById("form-status");
  const preselectedId = new URLSearchParams(window.location.search).get("roomId");

  try {
    const rooms = await getRooms();
    for (const room of rooms) {
      const option = document.createElement("option");
      option.value = room.id;
      option.textContent = `${room.name} (Capacity: ${room.capacity})`;
      if (preselectedId && room.id === preselectedId) {
        option.selected = true;
      }
      select.appendChild(option);
    }
  } catch (err) {
    statusEl.textContent = err.message || "Failed to load rooms.";
    statusEl.className = "status-message error";
  }
}

async function handleBookingSubmit(event) {
  event.preventDefault();

  const statusEl = document.getElementById("form-status");
  const submitBtn = event.target.querySelector('button[type="submit"]');
  statusEl.textContent = "";
  statusEl.className = "status-message";

  const bookingData = {
    roomId: document.getElementById("room-select").value.trim(),
    bookedBy: document.getElementById("booked-by").value.trim(),
    clubName: document.getElementById("club-name").value.trim(),
    date: document.getElementById("date").value,
    startTime: document.getElementById("start-time").value,
    endTime: document.getElementById("end-time").value,
    purpose: document.getElementById("purpose").value.trim(),
  };

  if (
    !bookingData.roomId ||
    !bookingData.clubName ||
    !bookingData.date ||
    !bookingData.startTime ||
    !bookingData.endTime
  ) {
    statusEl.textContent = "Please fill in all required booking fields.";
    statusEl.classList.add("error");
    return;
  }

  if (bookingData.endTime <= bookingData.startTime) {
    statusEl.textContent = "End time must be after start time.";
    statusEl.classList.add("error");
    return;
  }

  const originalLabel = submitBtn.textContent;
  submitBtn.disabled = true;
  submitBtn.textContent = "Submitting...";

  try {
    await createBooking(bookingData);
    statusEl.textContent = "Booking submitted successfully!";
    statusEl.classList.add("success");
    event.target.reset();
  } catch (err) {
    statusEl.textContent = err.message || "Could not create booking.";
    statusEl.classList.add("error");
  } finally {
    submitBtn.disabled = false;
    submitBtn.textContent = originalLabel;
  }
}

document.addEventListener("DOMContentLoaded", () => {
  populateRoomSelect();
  document
    .getElementById("booking-form")
    .addEventListener("submit", handleBookingSubmit);
});
