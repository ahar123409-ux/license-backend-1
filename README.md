# Paddle Billing v2 checkout for a Chrome extension

This project implements the transaction-based Paddle Billing v2 flow for two plans:

- `lifetime`
- `yearly`

The end-to-end flow is:

1. The Chrome extension sends `{ "plan": "lifetime" }` or `{ "plan": "yearly" }` to the backend.
2. The backend creates a Paddle transaction with the matching `price_id`.
3. Paddle returns a transaction checkout URL in the form `https://focuspluz.com/pay?_ptxn=txn_xxx`.
4. The hosted `/pay` page reads `_ptxn` and opens Paddle Checkout automatically.

## Environment variables

Use placeholders only:

```env
PADDLE_API_KEY=YOUR_PADDLE_API_KEY
PADDLE_CLIENT_TOKEN=YOUR_CLIENT_TOKEN

LIFETIME_PRICE_ID=pri_01kq962e74gqyvnm6m3r34v1xym
YEARLY_PRICE_ID=pri_yearly_replace

DEFAULT_PAYMENT_LINK=https://focuspluz.com/pay
```

Optional variables:

```env
PORT=3000
PUBLIC_BASE_URL=http://localhost:3000
PADDLE_ENVIRONMENT=sandbox
PADDLE_VERSION=1
```

## Install and run

```bash
npm install
npm start
```

Routes:

- `POST /create-transaction`
- `GET /pay`

## Backend

The Express backend lives in `server.js`.

Request:

```json
{
  "plan": "lifetime"
}
```

Plan mapping:

```js
const plans = {
  lifetime: process.env.LIFETIME_PRICE_ID,
  yearly: process.env.YEARLY_PRICE_ID
};
```

The backend sends this request to Paddle:

```json
{
  "items": [
    {
      "price_id": "SELECTED_PRICE_ID",
      "quantity": 1
    }
  ],
  "collection_mode": "automatic",
  "checkout": {
    "url": "https://focuspluz.com/pay"
  }
}
```

Response:

```json
{
  "checkout_url": "https://focuspluz.com/pay?_ptxn=txn_xxx"
}
```

## Hosted `/pay` page

`public/pay/index.html`:

- loads `https://cdn.paddle.com/paddle/v2/paddle.js`
- initializes Paddle with `PADDLE_CLIENT_TOKEN`
- reads `_ptxn` from the URL
- opens checkout with:

```js
Paddle.Checkout.open({
  transactionId: txn
});
```

## Chrome extension

The example extension lives in `extension/`.

Buttons:

```html
<button id="buyLifetime">Buy Lifetime</button>
<button id="buyYearly">Buy Yearly</button>
```

Purchase flow:

```js
function buy(plan) {
  fetch("https://your-backend.com/create-transaction", {
    method: "POST",
    headers: {
      "Content-Type": "application/json"
    },
    body: JSON.stringify({ plan })
  })
    .then((res) => res.json())
    .then((data) => {
      window.open(data.checkout_url, "_blank");
    });
}
```

Before loading the extension, replace:

- `https://your-backend.com/*` in `extension/manifest.json`
- `https://your-backend.com/create-transaction` in `extension/popup.js`

## Paddle setup

1. Set your default payment link to `https://focuspluz.com/pay`.
2. Make sure `focuspluz.com` is approved in Paddle Checkout.
3. Use Paddle Billing v2 only.
4. Use transaction-based checkout only.
5. Do not use static payment links.

## Notes

- Sandbox accounts can use the sandbox API base URL automatically with `PADDLE_ENVIRONMENT=sandbox`.
- Live accounts use `https://api.paddle.com`.
- The backend returns Paddle's generated `_ptxn` checkout link, which is the required flow for this integration.
