**IPvFoo** is a Chrome/Firefox extension that adds an icon to indicate whether the current page was fetched using IPv4 or IPv6. When you click the icon, a pop-up appears, listing the IP address for each domain that served the page elements.

Everything is captured privately using the webRequest API, without creating any additional network traffic.

## Screenshots
![Screenshot](/misc/screenshot_webstore_1_640x400.png?raw=true)

![Screenshot](/misc/screenshot_options.png?raw=true)

## Add to Chrome
https://chrome.google.com/webstore/detail/ipvfoo/ecanpcehffngcegjmadlcijfolapggal

<picture><img src="https://badgen.net/chrome-web-store/v/ecanpcehffngcegjmadlcijfolapggal"></picture>
<picture><img src="https://badgen.net/chrome-web-store/users/ecanpcehffngcegjmadlcijfolapggal"></picture>
<picture><img src="https://badgen.net/chrome-web-store/rating/ecanpcehffngcegjmadlcijfolapggal"></picture>

## Add to Firefox
https://addons.mozilla.org/addon/ipvfoo/  

<picture><img src="https://badgen.net/amo/v/ipvfoo"></picture>
<picture><img src="https://badgen.net/amo/users/ipvfoo"></picture>
<picture><img src="https://badgen.net/amo/rating/ipvfoo"></picture>

To use IPvFoo with Firefox's default search engine, uncheck **Settings > Search > Show search terms in the address bar on results pages**

## Add to Edge
https://microsoftedge.microsoft.com/addons/detail/ipvfoo/dphnkggpaicipkljebciobedeiaiofod  

<picture><img src="https://badgen.net/edge-addons/v/dphnkggpaicipkljebciobedeiaiofod"></picture>
<picture><img src="https://badgen.net/edge-addons/users/dphnkggpaicipkljebciobedeiaiofod"></picture>
<picture><img src="https://badgen.net/edge-addons/rating/dphnkggpaicipkljebciobedeiaiofod"></picture>

*(You can also run the Chrome version on Edge, as they are identical.)*

## Safari?

IPvFoo cannot be [ported to Safari](https://github.com/pmarks-net/ipvfoo/issues/39) because the `webRequest` API does not report IP addresses.  In theory, a Safari extension could do its own DNS lookups, but this would create additional network traffic, and may disagree with the browser's address selection.

## Building from source

The repository uses a Node.js build pipeline with esbuild. Node.js 20 or newer is required.

Install dependencies and build both browser packages:

```sh
npm install
npm run build
```

The build is deterministic and does not modify the source tree. It produces:

- `dist/chrome/` and `build/ipvfoo-chrome-v2.36.zip` for Chrome and Chromium-based browsers.
- `dist/firefox/` and `build/ipvfoo-firefox-v2.36.xpi` for Firefox, including Firefox for Android.

Build one browser only with `npm run build:chrome` or `npm run build:firefox`. Run `npm run check` to validate the browser manifests, `npm test` to run the parser tests, and `npm run clean` to remove generated output.

The Chrome and Firefox manifests are kept separately in `src/manifest/`. The generated JavaScript bundles each extension page and background entry point, so the packaged extensions do not depend on HTML script ordering or a mutable `src/manifest.json`.

<br><br><br>
Donate: https://liberapay.com/pmarks
