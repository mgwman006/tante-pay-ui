# Tante Pay UI

## Environment configuration

- `VITE_TANTE_PAY_API_URL`: backend base URL, without `/v1`. Defaults to
  `http://localhost:8085`.
- `VITE_AUTH_URL`: auth-manager UI URL used for wallet sign-in, for example
  `http://localhost:4174` for local development.

Restart the development server after changing these values. Vite exposes
`VITE_` variables to the browser, so do not put secrets in them.

Wallet checkout uses auth-manager's account ID and sends its bearer token to
the wallet endpoints. Provider checkout remains available without signing in.
The payment API or its gateway must validate the token and enforce wallet
ownership for lookup, creation, and payment. Frontend sign-in alone cannot
authorize wallet access or prevent unauthorized debits.
The simulated top-up control is not available; it requires a supported funding
integration.
