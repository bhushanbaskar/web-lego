# Privacy Policy — Web Lego

**Effective Date:** December 14, 2026  
**Creator:** Bhushan Baskar ([https://bhushan.engineer/](https://bhushan.engineer/))

## Overview

**Web Lego** is a visual webpage-editing browser extension designed with strict local-first privacy. We do not collect, transmit, track, sell, or share personal or browsing data.

## Data Collection & External Servers

- **No Personal Data Collected:** Web Lego does not collect names, email addresses, account credentials, browsing history, IP addresses, analytics, or telemetry.
- **No External Servers:** Web Lego makes zero network requests to external servers, APIs, or third-party tracking services. All scripts, styles, and fonts run strictly inside your browser.

## Local Storage (`storage.local`)

When you explicitly click **Save** inside Web Lego, your visual customizations for that webpage (CSS property overrides, moved/resized layout metadata, hidden element selectors, sibling swap order, and chosen theme preset) are stored **only locally on your device** using the browser's `storage.local` API under keys prefixed with `weblego_page:`.

- Saved data never leaves your browser profile.
- You can inspect or clear saved customizations for any page at any time via **Settings → Reset Page**, or remove all stored extension data by uninstalling Web Lego.

## Permissions Used

- **`storage`**: Stores your per-page visual edits locally so customizations persist across page reloads.
- **`activeTab`**: Activates Web Lego on your currently active tab when you click the extension icon or press `Alt+Shift+L`.
- **`scripting`**: Injects Web Lego's bundled content script into an already-open active tab when triggered manually before a page refresh.
- **Content Script Access (`<all_urls>`)**: Automatically restores your previously saved visual edits when you revisit webpages you customized.

## Contact

For privacy questions regarding Web Lego, contact Bhushan Baskar via [https://bhushan.engineer/](https://bhushan.engineer/).
