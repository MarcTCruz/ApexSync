/**
 * @description
 * This script wraps the webextension-polyfill to make it available
 * to all other scripts in a non-module environment. It checks if the
 * 'browser' object already exists to avoid re-running the polyfill.
 *
 * This should be loaded BEFORE any other script in your HTML files.
 */
if (typeof browser === "undefined") {
    // If browser is not defined, it means we are in a Chrome environment
    // and the polyfill needs to be "activated".
    // In Firefox, 'browser' is already defined, so this block will be skipped.
    if (self.chrome && self.chrome.runtime) {
        const script = document.createElement('script');
        script.src = '/node_modules/webextension-polyfill/dist/browser-polyfill.min.js';
        document.head.appendChild(script);
    }
}
