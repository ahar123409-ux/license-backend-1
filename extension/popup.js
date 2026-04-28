const BACKEND_URL = "https://your-backend.com/create-transaction";

const buttons = [
  document.getElementById("buyLifetime"),
  document.getElementById("buyYearly"),
];
const statusElement = document.getElementById("status");

function setStatus(message) {
  statusElement.textContent = message;
}

function setButtonsDisabled(disabled) {
  buttons.forEach((button) => {
    button.disabled = disabled;
  });
}

async function buy(plan) {
  setStatus(`Creating ${plan} transaction...`);
  setButtonsDisabled(true);

  try {
    const response = await fetch(BACKEND_URL, {
      method: "POST",
      headers: {
        "Content-Type": "application/json",
      },
      body: JSON.stringify({ plan }),
    });

    const data = await response.json();

    if (!response.ok) {
      throw new Error(data.error || "Backend request failed.");
    }

    if (!data.checkout_url) {
      throw new Error("Backend did not return checkout_url.");
    }

    window.open(data.checkout_url, "_blank", "noopener");
    setStatus("Checkout opened in a new tab.");
  } catch (error) {
    setStatus(error.message);
  } finally {
    setButtonsDisabled(false);
  }
}

document.getElementById("buyLifetime").onclick = () => buy("lifetime");
document.getElementById("buyYearly").onclick = () => buy("yearly");
