require("dotenv").config();

const express = require("express");
const fs = require("node:fs/promises");
const path = require("node:path");

const app = express();
const PORT = Number(process.env.PORT || 3000);
const PUBLIC_BASE_URL = process.env.PUBLIC_BASE_URL || `http://localhost:${PORT}`;
const PADDLE_ENVIRONMENT = (process.env.PADDLE_ENVIRONMENT || "production").toLowerCase();
const PADDLE_API_BASE_URL =
  process.env.PADDLE_API_BASE_URL ||
  (PADDLE_ENVIRONMENT === "sandbox"
    ? "https://sandbox-api.paddle.com"
    : "https://api.paddle.com");
const PADDLE_VERSION = process.env.PADDLE_VERSION || "1";
const PADDLE_API_KEY = process.env.PADDLE_API_KEY || "";
const PADDLE_CLIENT_TOKEN = process.env.PADDLE_CLIENT_TOKEN || "";
const DEFAULT_PAYMENT_LINK =
  process.env.DEFAULT_PAYMENT_LINK || process.env.PADDLE_DEFAULT_PAYMENT_LINK || "";
const PAY_TEMPLATE_PATH = path.join(__dirname, "public", "pay", "index.html");

const plans = {
  lifetime: process.env.LIFETIME_PRICE_ID || "",
  yearly: process.env.YEARLY_PRICE_ID || "",
};

app.use(express.json());
app.use((req, res, next) => {
  res.setHeader("Access-Control-Allow-Origin", "*");
  res.setHeader("Access-Control-Allow-Methods", "GET,POST,OPTIONS");
  res.setHeader("Access-Control-Allow-Headers", "Content-Type, Authorization");

  if (req.method === "OPTIONS") {
    res.sendStatus(204);
    return;
  }

  next();
});

app.get("/", (req, res) => {
  res.json({
    ok: true,
    pay_url: `${PUBLIC_BASE_URL}/pay`,
    create_transaction_url: `${PUBLIC_BASE_URL}/create-transaction`,
    supported_plans: Object.keys(plans),
  });
});

app.get(["/pay", "/pay/"], async (req, res) => {
  try {
    const html = await renderPayPage();
    res.type("html").send(html);
  } catch (error) {
    res.status(500).type("text").send(`Unable to render /pay: ${error.message}`);
  }
});

app.post("/create-transaction", async (req, res) => {
  const plan = normalizePlan(req.body?.plan);

  if (!plan) {
    res.status(400).json({
      error: "Invalid plan. Use 'lifetime' or 'yearly'.",
    });
    return;
  }

  if (!PADDLE_API_KEY) {
    res.status(500).json({
      error: "Missing PADDLE_API_KEY.",
    });
    return;
  }

  if (!DEFAULT_PAYMENT_LINK) {
    res.status(500).json({
      error: "Missing DEFAULT_PAYMENT_LINK.",
    });
    return;
  }

  const priceId = plans[plan];

  if (!priceId) {
    res.status(500).json({
      error: `Missing price ID for '${plan}'.`,
    });
    return;
  }

  try {
    const paddleResult = await createPaddleTransaction(priceId);
    const checkoutUrl = paddleResult.body?.data?.checkout?.url;

    if (!paddleResult.ok) {
      res.status(paddleResult.status).json({
        error: "Failed to create Paddle transaction.",
        paddle: paddleResult.body,
      });
      return;
    }

    if (!checkoutUrl) {
      res.status(502).json({
        error: "Paddle did not return checkout.url.",
        paddle: paddleResult.body,
      });
      return;
    }

    res.json({
      checkout_url: checkoutUrl,
    });
  } catch (error) {
    res.status(500).json({
      error: "Unexpected error while creating transaction.",
      message: error.message,
    });
  }
});

app.use((req, res) => {
  res.status(404).json({
    error: "Not found.",
  });
});

app.listen(PORT, () => {
  console.log(`Paddle checkout server listening on ${PUBLIC_BASE_URL}`);
});

function normalizePlan(plan) {
  if (typeof plan !== "string") {
    return "";
  }

  const normalized = plan.trim().toLowerCase();
  return Object.prototype.hasOwnProperty.call(plans, normalized) ? normalized : "";
}

async function renderPayPage() {
  const template = await fs.readFile(PAY_TEMPLATE_PATH, "utf8");
  const config = JSON.stringify({
    clientToken: PADDLE_CLIENT_TOKEN,
    environment: PADDLE_ENVIRONMENT,
  });

  return template.replace("__PADDLE_PAY_CONFIG__", config);
}

async function createPaddleTransaction(priceId) {
  const response = await fetch(`${PADDLE_API_BASE_URL}/transactions`, {
    method: "POST",
    headers: {
      Authorization: `Bearer ${PADDLE_API_KEY}`,
      "Content-Type": "application/json",
      "Paddle-Version": PADDLE_VERSION,
    },
    body: JSON.stringify({
      items: [
        {
          price_id: priceId,
          quantity: 1,
        },
      ],
      collection_mode: "automatic",
      checkout: {
        url: DEFAULT_PAYMENT_LINK,
      },
    }),
  });

  const body = await response.json().catch(() => ({
    error: {
      message: "Paddle returned a non-JSON response.",
    },
  }));

  return {
    ok: response.ok,
    status: response.status,
    body,
  };
}
