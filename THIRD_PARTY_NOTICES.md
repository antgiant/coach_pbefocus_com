# Third-Party Notices

| Library | Version | License | Vendored file | License text |
| --- | --- | --- | --- | --- |
| [qrcode-generator](https://github.com/kazuhikoarase/qrcode-generator) | 1.4.4 | MIT | `assets/vendor/qrcode-generator.js` | `licenses/qrcode-generator/LICENSE` |
| [jsQR](https://github.com/cozmo/jsQR) | 1.4.0 | Apache-2.0 | `assets/vendor/jsQR.js` | `licenses/jsqr/LICENSE` |
| [Yjs](https://github.com/yjs/yjs) with [lib0](https://github.com/dmonad/lib0) and [y-indexeddb](https://github.com/yjs/y-indexeddb) | 13.6 | MIT | `assets/vendor/yjs-bundle.min.js` | `licenses/yjs/`, `licenses/lib0/`, `licenses/y-indexeddb/` |

Both are the same copies Score uses. jsQR loads only when scanning on a browser without built-in QR reading.
The Yjs build is the one Score uses, copied with `assets/js/teams/` from the pbefocus.com repo by `scripts/sync-teams.mjs` there. It keeps the team and block list shared with the other PBEfocus.com sites and loads after the page is up.
