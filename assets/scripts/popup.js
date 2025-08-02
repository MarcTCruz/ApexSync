/*
 * Script for Popup.html (Cross-Browser)
 */

// --- Constants ---
const STORAGE_ACCESS_TOKEN_KEY = "apexSandboxGithub_accessToken";
const STORAGE_USER_DETAILS_KEY = "apexSandboxGithub_userGithubDetails";

// --- DOM Elements ---
const authModeDiv = document.getElementById("auth_mode");
const commitModeDiv = document.getElementById("commit_mode");
const authenticateButton = document.getElementById("authenticate");
const logoutButton = document.getElementById("logout");
const userDetailsDiv = document.getElementById("githubUserName");

/**
 * Safely creates a paragraph with a link.
 * @param {string} label - The text label for the link.
 * @param {string} url - The URL for the link's href attribute.
 * @param {string} textPrefix - Text to appear before the link.
 * @returns {HTMLParagraphElement}
 */
const createLinkedParagraph = (label, url, textPrefix) => {
  const p = document.createElement("p");
  p.className = "githubDetails slds-text-body_small";
  p.textContent = `${textPrefix} `;

  const a = document.createElement("a");
  a.href = url;
  a.textContent = label;
  a.target = "_blank"; // Open in new tab

  p.appendChild(a);
  return p;
};

/**
 * Updates the popup UI based on authentication status.
 * @param {boolean} isLoggedIn - Is the user logged in?
 * @param {object|null} userDetails - User details from storage.
 */
const updatePopupUI = (isLoggedIn, userDetails) => {
  authModeDiv.style.display = isLoggedIn ? "none" : "block";
  commitModeDiv.style.display = isLoggedIn ? "block" : "none";

  // Clear previous details
  userDetailsDiv.innerHTML = "";

  if (isLoggedIn && userDetails) {
    const userP = createLinkedParagraph(userDetails.githubUserName, userDetails.githubUserURL, "GitHub User:");
    const repoP = createLinkedParagraph("ApexSync Repo", userDetails.repoURL, "Sync Repository:");
    userDetailsDiv.append(userP, repoP);
  }
};

/**
 * Initiates the GitHub authentication flow.
 */
const handleAuthenticate = () => {
  if (typeof oAuth2 !== 'undefined') {
    oAuth2.begin();
    window.close();
  } else {
    console.error("oAuth2 object not found.");
  }
};

/**
 * Handles the logout process.
 */
const handleLogout = () => {
  browser.storage.local.remove([STORAGE_ACCESS_TOKEN_KEY, STORAGE_USER_DETAILS_KEY, "apexSandboxGithub_shaList"])
    .then(() => {
      updatePopupUI(false, null);
      return browser.tabs.query({ active: true, currentWindow: true });
    })
    .then(tabs => {
      if (tabs[0]?.id && tabs[0].url?.includes("apexsandbox.io")) {
        return browser.tabs.sendMessage(tabs[0].id, { message: "logoutGithub" });
      }
    })
    .catch(error => console.warn("Could not send logout message:", error.message));
};

/**
 * Initializes the popup.
 */
const initializePopup = async () => {
  authenticateButton.addEventListener("click", handleAuthenticate);
  logoutButton.addEventListener("click", handleLogout);

  try {
    const result = await browser.storage.local.get([STORAGE_ACCESS_TOKEN_KEY, STORAGE_USER_DETAILS_KEY]);
    const accessToken = result[STORAGE_ACCESS_TOKEN_KEY];
    const userDetails = result[STORAGE_USER_DETAILS_KEY];
    updatePopupUI(!!accessToken, userDetails);
  } catch (error) {
    console.error("Error getting initial auth state:", error);
    updatePopupUI(false, null);
  }
};

document.addEventListener("DOMContentLoaded", initializePopup);
