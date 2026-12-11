# Security policy

Security fixes target the latest code in the default branch. No response time or security certification is promised.

## Reporting a vulnerability

Please do not publish exploit details, credentials, personal information or real files in a public Issue or pull request.

If GitHub's **Security → Advisories → Report a vulnerability** is available, use that private channel. If the button is absent, post only a request for a private reporting channel, without vulnerability details. The maintainer will arrange one.

Include the affected version, browser/OS, a minimal reproduction using fictional folders, the observed impact and any suggested fix. Do not test against other people's deployments, accounts or data. Permission to test someone else's instance must come from its operator.

## Scope and limitations

FDC is a static client application. It reads the names, locations and modified times of the files in the folder you choose, and keeps them in memory only. It does not open file contents and does not send, log or persist those names or times. A Service Worker caches the app's own static assets. The CSP (`connect-src 'none'`) blocks page-initiated network connections.

Hosting providers may process ordinary access logs for the page and its assets. HTTPS, response headers, deployment access rules and cache updates must be checked for each deployed instance. A successful source review does not certify every deployment.

Known limitation: the exported CSV prefixes cells that start with formula characters, but it has not been verified in every spreadsheet application or locale (for example, locales that use `;` as the list separator). The CSV contains your folder paths; handle it accordingly.
