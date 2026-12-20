
const API_URL = "/api";
const authToken = sessionStorage.getItem("parcelflow_admin_token");

if (!authToken) {
  window.location.replace("login.html");
}

document.getElementById("logoutButton")?.addEventListener("click", () => {
  sessionStorage.removeItem("parcelflow_admin_token");
  sessionStorage.removeItem("parcelflow_admin_email");
  window.location.replace("login.html");
});

// Safely display text received from the API.
function escapeHTML(value) {
  return String(value ?? "").replace(/[&<>"']/g, (char) => ({
    "&": "&amp;",
    "<": "&lt;",
    ">": "&gt;",
    '"': "&quot;",
    "'": "&#39;"
  })[char]);
}

function showMessage(elementId, message, type) {
  const element = document.getElementById(elementId);
  element.textContent = message;
  element.className = `message ${type}`;
}

function clearMessage(elementId) {
  const element = document.getElementById(elementId);
  element.textContent = "";
  element.className = "message";
}

async function apiRequest(endpoint, options = {}) {
  const response = await fetch(`${API_URL}${endpoint}`, {
    ...options,
    headers: {
      "Content-Type": "application/json",
      "Authorization": `Bearer ${authToken}`,
      ...(options.headers || {})
    }
  });

  const result = await response.json();

  if (!response.ok || result.success === false) {
    throw new Error(result.message || "Something went wrong.");
  }

  return result;
}

// Load customer and branch dropdowns.
async function loadDropdowns() {
  try {
    const branchResult = await apiRequest("/branches");
    const branches = branchResult.data || [];
    const branchOptions = branches.map(branch => `
      <option value="${escapeHTML(branch._id)}">${escapeHTML(branch.name)}</option>
    `).join("");

    document.getElementById("currentBranchId").innerHTML =
      '<option value="">Select branch</option>' + branchOptions;
    document.getElementById("updateBranchId").innerHTML =
      '<option value="">Select branch</option>' + branchOptions;
  } catch (error) {
    console.error("Branch loading error:", error);
    showMessage("registerMessage", "Could not load branches. Check the backend connection.", "error");
  }
}

// Load dashboard statistics.
async function loadDashboard() {
  try {
    const result = await apiRequest("/statistics");
    const stats = result.data;

    document.getElementById("totalParcels").textContent =
      stats.totalParcels;

    document.getElementById("pendingParcels").textContent =
      stats.pending;

    document.getElementById("transitParcels").textContent =
      stats.inTransit;

    document.getElementById("deliveredParcels").textContent =
      stats.delivered;

  } catch (error) {
    console.error("Statistics error:", error);

    document.getElementById("totalParcels").textContent = "—";
    document.getElementById("pendingParcels").textContent = "—";
    document.getElementById("transitParcels").textContent = "—";
    document.getElementById("deliveredParcels").textContent = "—";
  }
}

// Register a new parcel.
document.getElementById("registerForm").addEventListener("submit", async (event) => {
  event.preventDefault();
  clearMessage("registerMessage");

  const parcelData = {
    senderName: document.getElementById("senderName").value.trim(),
    senderPhone: document.getElementById("senderPhone").value.trim(),
    receiverName: document.getElementById("receiverName").value.trim(),
    receiverPhone: document.getElementById("receiverPhone").value.trim(),
    currentBranchId: document.getElementById("currentBranchId").value,
    weight: Number(document.getElementById("weight").value),
    category: document.getElementById("category").value,
    description: document.getElementById("description").value.trim()
  };

  if (parcelData.senderPhone === parcelData.receiverPhone) {
    showMessage(
      "registerMessage",
      "Sender and receiver must have different phone numbers.",
      "error"
    );
    return;
  }

  const submitButton = event.submitter;
  submitButton.disabled = true;
  submitButton.textContent = "Registering...";

  try {
    const result = await apiRequest("/parcels", {
      method: "POST",
      body: JSON.stringify(parcelData)
    });

    const trackingNumber = result.data.trackingNumber;

    showMessage(
      "registerMessage",
      `Parcel registered successfully! Tracking Number: ${trackingNumber}`,
      "success"
    );

    document.getElementById("registerForm").reset();

    document.getElementById("trackingNumber").value = trackingNumber;

    await loadDashboard();
    await trackParcel(trackingNumber);

  } catch (error) {
    showMessage("registerMessage", error.message, "error");
  } finally {
    submitButton.disabled = false;
    submitButton.innerHTML = 'Register Parcel <span>→</span>';
  }
});

// Search parcel by tracking number.
document.getElementById("trackingForm").addEventListener("submit", async (event) => {
  event.preventDefault();

  const trackingNumber = document
    .getElementById("trackingNumber")
    .value.trim();

  await trackParcel(trackingNumber);
});

async function trackParcel(trackingNumber) {
  const resultContainer = document.getElementById("trackingResult");
  const historyContainer = document.getElementById("historyResult");

  if (!trackingNumber) return;

  resultContainer.innerHTML = `
    <div class="empty-state">
      <p>Searching for parcel...</p>
    </div>
  `;

  try {
    const result = await apiRequest(
      `/parcels/${encodeURIComponent(trackingNumber)}`
    );

    const parcel = result.data;

    const currentBranch =
      parcel.currentBranchId?.name ||
      parcel.currentBranchName ||
      "See tracking history";

    resultContainer.innerHTML = `
      <div class="parcel-info">
        <div class="parcel-info-top">
          <strong>${escapeHTML(parcel.trackingNumber)}</strong>
          <span class="status-pill">${escapeHTML(parcel.status)}</span>
        </div>

        <div class="parcel-details">
          <div>
            <span class="detail-label">Sender</span>
            <span class="detail-value">${escapeHTML(parcel.sender?.name || "—")}</span>
          </div>
          <div>
            <span class="detail-label">Receiver</span>
            <span class="detail-value">${escapeHTML(parcel.receiver?.name || "—")}</span>
          </div>
          <div>
            <span class="detail-label">Current Branch</span>
            <span class="detail-value">${escapeHTML(parcel.currentBranch?.name || "—")}</span>
          </div>
          <div>
            <span class="detail-label">Category</span>
            <span class="detail-value">
              ${escapeHTML(parcel.parcelDetails?.category)}
            </span>
          </div>

          <div>
            <span class="detail-label">Weight</span>
            <span class="detail-value">
              ${escapeHTML(parcel.parcelDetails?.weight)} kg
            </span>
          </div>

          <div>
            <span class="detail-label">Description</span>
            <span class="detail-value">
              ${escapeHTML(parcel.parcelDetails?.description || "—")}
            </span>
          </div>

          <div>
            <span class="detail-label">Last Updated</span>
            <span class="detail-value">
              ${parcel.updatedAt
                ? escapeHTML(new Date(parcel.updatedAt).toLocaleString())
                : "—"}
            </span>
          </div>
        </div>
      </div>
    `;

    document.getElementById("updateTrackingNumber").value =
      parcel.trackingNumber;

    await loadHistory(trackingNumber);

  } catch (error) {
    resultContainer.innerHTML = `
      <div class="empty-state">
        <span>!</span>
        <p>${escapeHTML(error.message || "Parcel not found.")}</p>
      </div>
    `;

    historyContainer.innerHTML = `
      <div class="empty-state">
        <p>No tracking history available.</p>
      </div>
    `;
  }
}

// Load tracking history.
async function loadHistory(trackingNumber) {
  const container = document.getElementById("historyResult");

  try {
    const result = await apiRequest(
      `/parcels/${encodeURIComponent(trackingNumber)}/history`
    );

    const history = result.data || [];

    if (history.length === 0) {
      container.innerHTML = `
        <div class="empty-state">
          <p>No tracking events recorded yet.</p>
        </div>
      `;
      return;
    }

    container.innerHTML = `
      <div class="history-list">
        ${history.map(item => `
          <div class="history-item">
            <div class="history-marker"></div>
            <div class="history-content">
              <strong>${escapeHTML(item.status)}</strong>
              <p>
                ${escapeHTML(item.branchNameSnapshot || "Branch unavailable")}
                ${item.remarks ? " · " + escapeHTML(item.remarks) : ""}
              </p>
              <small>
                ${item.timestamp
                  ? escapeHTML(new Date(item.timestamp).toLocaleString())
                  : ""}
              </small>
            </div>
          </div>
        `).join("")}
      </div>
    `;

  } catch (error) {
    container.innerHTML = `
      <div class="empty-state">
        <p>${escapeHTML(error.message)}</p>
      </div>
    `;
  }
}

// Update delivery status and branch.
document.getElementById("updateForm").addEventListener("submit", async (event) => {
  event.preventDefault();
  clearMessage("updateMessage");

  const trackingNumber = document
    .getElementById("updateTrackingNumber")
    .value.trim();

  const updateData = {
    status: document.getElementById("newStatus").value,
    branchId: document.getElementById("updateBranchId").value,
    remarks: document.getElementById("remarks").value.trim()
  };

  const submitButton = event.submitter;
  submitButton.disabled = true;
  submitButton.textContent = "Updating...";

  try {
    await apiRequest(
      `/parcels/${encodeURIComponent(trackingNumber)}/status`,
      {
        method: "PATCH",
        body: JSON.stringify(updateData)
      }
    );

    showMessage(
      "updateMessage",
      "Delivery status and location updated successfully!",
      "success"
    );

    await loadDashboard();
    await trackParcel(trackingNumber);

    document.getElementById("newStatus").value = "";
    document.getElementById("remarks").value = "";

  } catch (error) {
    showMessage("updateMessage", error.message, "error");
  } finally {
    submitButton.disabled = false;
    submitButton.innerHTML = 'Update Shipment <span>→</span>';
  }
});

// Set today's date.
document.getElementById("todayDate").textContent =
  new Date().toLocaleDateString("en-PK", {
    day: "numeric",
    month: "short",
    year: "numeric"
  });

// Initial dashboard setup.
async function initializeDashboard() {
  try {
    await apiRequest("/auth/me");
    await Promise.all([loadDashboard(), loadDropdowns()]);
  } catch (error) {
    sessionStorage.removeItem("parcelflow_admin_token");
    sessionStorage.removeItem("parcelflow_admin_email");
    window.location.replace("login.html");
  }
}

initializeDashboard();
