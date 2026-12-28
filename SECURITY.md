# Security Policy

LINTEL never holds user funds. Deposits go to Orderly's vault contract on X Layer,
trading keys live only in the user's browser and cannot withdraw, and every
withdrawal needs a signature from the user's own wallet.

## Reporting a vulnerability

Please report security issues privately. Do **not** open a public issue.

- Use GitHub's **Report a vulnerability** button on the Security tab of this repository, or
- contact the team through the channels listed at https://lintel.bond.

Include the affected page or file, steps to reproduce, and the impact you expect.
We aim to acknowledge reports within 72 hours and will keep you updated until the
issue is resolved.

## Scope

- The LINTEL web app (this repository) and https://lintel.bond
- Wallet connection, signing flows, deposit, withdrawal and order placement in the app

Out of scope: Orderly Network's own contracts and APIs, X Layer itself, third-party
wallets, and LI.FI routes. Please report those to their teams directly.
