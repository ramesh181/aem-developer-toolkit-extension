# AEM Developer Toolkit

A standalone Chrome extension (Manifest V3) that acts as an Adobe Experience Manager (AEM) console launcher and best-effort discovery helper. It runs entirely in the browser using your existing signed-in AEM session—no backend server, build step, or third-party service required.

## Features

- **Multi-environment management:** Configure and switch between multiple AEM Author, Publish, and Dispatcher instances from the Settings page.
- **Built-in AEM console catalog:** Quick links for Sites, Assets, Experience Fragments, Templates, Projects, CRXDE Lite, Package Manager, CRX Explorer, OSGi Web Console, Bundles, ConfigMgr, Sling Logs, Query Builder, Workflows, User Manager, Replication, Content Fragment Models, ClientLib Debugger, and more.
- **On-demand best-effort discovery:** Probes known AEM console paths and Granite navigation/Sling JSON endpoints on the selected instance using your active browser session.
- **Reachability status & report:** Flags each console as `Reachable`, `Restricted`, `Redirected`, `Not found`, `Timed out`, `HTTP error`, or `Unverified`, with a collapsible discovery summary report.
- **Fast filtering & favorites:** Search consoles by name, path, category, or status; filter by category chips; and star frequently used consoles.
- **Local-only storage & minimal permissions:** Stores all settings and cached catalogs in `chrome.storage.local` and requests host access only for the specific origins you configure.

## Project Structure

```text
.
├── manifest.json          # Chrome Extension Manifest V3 configuration
├── popup.html             # Extension popup UI (console launcher & discovery report)
├── options.html           # Settings UI for managing AEM instances
├── privacy-policy.html    # Static privacy policy page (for GitHub Pages / Chrome Web Store)
├── icons/
│   ├── icon16.png
│   ├── icon32.png
│   ├── icon48.png
│   └── icon128.png
└── src/
    ├── background.js      # Initializes default local storage keys on install
    ├── discovery.js       # Known AEM catalog, Granite probes, and reachability checks
    ├── options.js         # Instance CRUD and per-origin host permission requests
    ├── popup.js           # Popup state, search, category/favorite filters, and launcher
    └── styles.css         # Dark UI styling for popup and options pages
```

## Installation (Local Development)

1. Clone this repository:
   ```bash
   git clone https://github.com/ramesh181/aem-developer-toolkit-extension.git
   cd <aem-developer-toolkit-extension>
   ```
2. Open Chrome and navigate to `chrome://extensions/`.
3. Enable **Developer mode** in the top-right corner.
4. Click **Load unpacked** and select the repository root folder (the folder containing `manifest.json`).

## Usage

1. Click the **AEM Developer Toolkit** toolbar icon and select **＋** (or **Manage instances**) to open Settings.
2. Enter a **Display name**, **Base URL** (`http://` or `https://`), and **Environment type** (`Author`, `Publish`, or `Dispatcher`), then click **Save instance**.
3. Approve Chrome's one-time host permission prompt for that origin.
4. Reopen the extension popup, click **↻ Discover** to check console reachability, and use search, category chips, or **Favorites only** to launch consoles in a new tab.

## Permissions & Privacy

- **`storage`:** Saves configured AEM instances, active instance selection, favorite console paths, and cached discovery catalogs/reports locally via `chrome.storage.local`.
- **`optional_host_permissions` (`http://*/*`, `https://*/*`):** No broad site access is granted on install. Access is requested per origin (`<origin>/*`) only when you add an AEM instance so the extension can send direct `GET` requests during discovery.
- **No external tracking or remote code:** All scripts are bundled locally. No credentials, cookies, or browsing data are sent to any third-party or developer server.

See the [Privacy Policy](https://ramesh181.github.io/aem-developer-toolkit-extension/privacy-policy.html) for full details.

## Packaging for Chrome Web Store

To create a clean release ZIP without macOS or IDE metadata:

```bash
COPYFILE_DISABLE=1 zip -r ../aem-developer-toolkit-extension-release.zip \
  manifest.json popup.html options.html icons/ src/ \
  -x "*.DS_Store" "*__MACOSX*" "._*" "*/._*"
```

## Known Limitations

- Discovery is best-effort and limited to paths accessible to the currently signed-in browser user.
- An HTTP `200` status indicates reachability, not a guarantee that a console is functional or authorized for all actions.
- AEM as a Cloud Service (AEMaaCS), Publish, and Dispatcher setups may intentionally block or redirect administrative paths.

## Disclaimer

AEM Developer Toolkit is an independent open-source utility and is not affiliated with, endorsed by, or sponsored by Adobe Inc. Adobe and Adobe Experience Manager are trademarks of Adobe Inc.
