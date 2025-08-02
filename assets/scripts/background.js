/*
 * Description: Background processing (Cross-Browser).
 * Uses browser.* APIs via webextension-polyfill.
 */

// For service workers, import the polyfill script.
try {
  importScripts('/node_modules/webextension-polyfill/dist/browser-polyfill.min.js');
} catch (e) {
  console.error('Failed to import browser-polyfill:', e);
}


/**
 * Stores essential GitHub user details.
 * @param {object} githubData - User data from GitHub API.
 */
const setGithubUserDetails = (githubData) => {
  if (!githubData?.login || !githubData?.html_url) return;

  const userDetails = {
    repoURL: `${githubData.html_url}/ApexSandbox.io-Solution`,
    githubUserName: githubData.login,
    githubUserURL: githubData.html_url,
  };

  browser.storage.local.set({ apexSandboxGithub_userGithubDetails: userDetails })
    .catch(error => console.error("Error storing GitHub user details:", error));
};

/**
 * Handles messages from other extension parts.
 */
const handleMessage = (request, sender, sendResponse) => {
  if (request?.message === 'github_oauth_success') {
    setGithubUserDetails(request.userData);
    if (sender?.tab?.id) {
      browser.tabs.remove(sender.tab.id);
    }
    browser.tabs.create({ url: browser.runtime.getURL("welcome.html"), active: true });
    browser.storage.local.remove("apexSandboxGithub_pipe");
    return true;
  }

  if (request?.message === 'github_oauth_failed') {
    browser.notifications.create({
      type: "basic",
      iconUrl: browser.runtime.getURL("assets/icons/icon48.png"),
      title: "ApexSync Auth Failed",
      message: "Could not authenticate with GitHub. Please try again."
    });
    if (sender?.tab?.id) {
      browser.tabs.remove(sender.tab.id);
    }
    browser.storage.local.remove("apexSandboxGithub_pipe");
    return true;
  }

  if (request?.message === 'logoutGithub') {
    if (sender?.tab?.id && sender?.tab?.url) {
      browser.tabs.reload(sender.tab.id);
    }
    return true;
  }
  return false;
};

/**
 * Injects content script and CSS into pages.
 */
const injectForegroundIfNeeded = (tabId, changeInfo, tab) => {
  if (changeInfo.status !== 'complete' || !tab?.url?.startsWith("https://www.apexsandbox.io/problem/")) return;
  if (tab.url.includes("/problem/edit") || tab.url.includes("/problem/create")) return;

  browser.scripting.insertCSS({
    target: { tabId: tabId },
    files: ["/assets/css/foreground_styles.css", "/assets/css/salesforce-lightning-design-system.css"],
  })
    .then(() => {
      return browser.scripting.executeScript({
        target: { tabId: tabId },
        files: ["/node_modules/webextension-polyfill/dist/browser-polyfill.min.js", "/scripts/foreground.js"],
      });
    })
    .catch((err) => console.error(`Failed to inject foreground script:`, err));
};

// --- Event Listeners ---
browser.runtime.onMessage.addListener(handleMessage);
browser.tabs.onUpdated.addListener(injectForegroundIfNeeded);

browser.runtime.onInstalled.addListener(details => {
  if (details.reason === "install") {
    console.log("Extension installed.");
  }
});
