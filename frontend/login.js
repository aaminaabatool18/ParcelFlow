const API_URL = "/api";

const form = document.getElementById("loginForm");
const message = document.getElementById("loginMessage");
const button = document.getElementById("loginButton");

document.getElementById("togglePassword").addEventListener("click", () => {
  const field = document.getElementById("password");
  const showing = field.type === "text";
  field.type = showing ? "password" : "text";
  document.getElementById("togglePassword").textContent = showing ? "Show" : "Hide";
});

form.addEventListener("submit", async (event) => {
  event.preventDefault();
  message.textContent = "";
  message.className = "message";

  const email = document.getElementById("email").value.trim();
  const password = document.getElementById("password").value;

  button.disabled = true;
  button.textContent = "Signing in...";

  try {
    const response = await fetch(`${API_URL}/auth/login`, {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ email, password })
    });

    const result = await response.json();
    if (!response.ok || !result.success) {
      throw new Error(result.message || "Login failed.");
    }

    sessionStorage.setItem("parcelflow_admin_token", result.data.token);
    sessionStorage.setItem("parcelflow_admin_email", result.data.admin.email);
    window.location.replace("index.html");
  } catch (error) {
    message.textContent = error.message || "Unable to connect to ParcelFlow.";
    message.className = "message error";
  } finally {
    button.disabled = false;
    button.innerHTML = 'Sign in to dashboard <span>→</span>';
  }
});

if (sessionStorage.getItem("parcelflow_admin_token")) {
  window.location.replace("index.html");
}
