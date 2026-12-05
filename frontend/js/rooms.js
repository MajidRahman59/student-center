// rooms.js
//
// Renders and filters the list of rooms on index.html.

let allRooms = [];

function escapeHtml(text) {
  const div = document.createElement("div");
  div.textContent = text ?? "";
  return div.innerHTML;
}

async function loadRooms() {
  const container = document.getElementById("room-list");

  try {
    allRooms = await getRooms();
    renderFilteredRooms();
  } catch (err) {
    container.innerHTML = `<p class="status-message error">${escapeHtml(
      err.message || "Failed to load rooms."
    )}</p>`;
  }
}

function renderFilteredRooms() {
  const container = document.getElementById("room-list");
  const searchQuery = (document.getElementById("search-filter")?.value || "")
    .trim()
    .toLowerCase();
  const minCapacity = Number(
    document.getElementById("capacity-filter")?.value || 0
  );

  const filtered = allRooms.filter((room) => {
    const matchesCapacity = !minCapacity || room.capacity >= minCapacity;
    const matchesSearch =
      !searchQuery ||
      room.name.toLowerCase().includes(searchQuery) ||
      room.equipment.some((item) => item.toLowerCase().includes(searchQuery));
    return matchesCapacity && matchesSearch;
  });

  if (filtered.length === 0) {
    container.innerHTML =
      "<p>No rooms match your filter. Try lowering the capacity or clearing the search.</p>";
    return;
  }

  container.innerHTML = filtered.map(roomToCardHtml).join("");
}

function roomToCardHtml(room) {
  const equipmentList = room.equipment
    .map((item) => `<li>${escapeHtml(item)}</li>`)
    .join("");

  const foodBadge = room.foodAllowed
    ? `<span class="badge food-yes">Food Allowed</span>`
    : `<span class="badge food-no">No Food</span>`;

  return `
    <div class="room-card">
      <h3>${escapeHtml(room.name)}</h3>
      <p><strong>Capacity:</strong> ${escapeHtml(String(room.capacity))} people</p>
      <p><strong>Equipment:</strong></p>
      <ul>${equipmentList}</ul>
      <div class="room-card-footer">
        ${foodBadge}
        <a class="book-link" href="booking.html?roomId=${encodeURIComponent(room.id)}">Book Room</a>
      </div>
    </div>
  `;
}

document.addEventListener("DOMContentLoaded", () => {
  loadRooms();

  document
    .getElementById("search-filter")
    ?.addEventListener("input", renderFilteredRooms);
  document
    .getElementById("capacity-filter")
    ?.addEventListener("input", renderFilteredRooms);
  document.getElementById("clear-filters")?.addEventListener("click", () => {
    document.getElementById("search-filter").value = "";
    document.getElementById("capacity-filter").value = "";
    renderFilteredRooms();
  });
});
