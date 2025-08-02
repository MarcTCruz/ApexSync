/*
 * Description: File for authorization of github and processing access token (Cross-Browser).
 * This script is injected by the manifest into the GitHub redirect URL.
 */

// --- Constants ---
const GITHUB_ACCESS_TOKEN_URL = "https://github.com/login/oauth/access_token";
const GITHUB_CLIENT_ID = "b830fb461abeb9e53a57";
const GITHUB_CLIENT_SECRET = "c6ec8aa4c160ff7c8bd45c7819629c1e0629ca1b"; // Be cautious with secrets
const GITHUB_USER_API = "https://api.github.com/user";
const STORAGE_ACCESS_TOKEN_KEY = "apexSandboxGithub_accessToken";
const STORAGE_USER_DETAILS_KEY = "apexSandboxGithub_userGithubDetails";
const STORAGE_PIPE_KEY = "apexSandboxGithub_pipe";

/**
 * Sends a message to the background script to finalize the process.
 * @param {boolean} isSuccess - Whether the authorization succeeded.
 * @param {object|null} userData - User data from GitHub API if successful.
 */
const sendAuthResultMessage = (isSuccess, userData = null) => {
  const message = {
    message: isSuccess ? 'github_oauth_success' : 'github_oauth_failed',
    userData: userData
  };
  console.log("Sending message to background:", message);
  browser.runtime.sendMessage(message)
    .catch(error => console.warn(`Error sending message to background:`, error.message));
};

/**
 * Stores GitHub user details in local storage.
 * @param {object} userData - User data object from GitHub API.
 */
const storeGithubUserDetails = async (userData) => {
  if (!userData?.login || !userData?.html_url) return;
  const userDetails = {
    repoURL: `${userData.html_url}/ApexSandbox.io-Solution`,
    githubUserName: userData.login,
    githubUserURL: userData.html_url,
  };
  try {
    await browser.storage.local.set({ [STORAGE_USER_DETAILS_KEY]: userDetails });
  } catch (error) {
    console.error("Error storing GitHub user details:", error);
  }
};

/**
 * Validates the access token by fetching user details from GitHub.
 * @param {string} accessToken - The 'token <value>' string.
 */
const validateTokenAndFinish = async (accessToken) => {
  const fetchOptions = {
    headers: {
      Accept: "application/vnd.github.v3+json",
      Authorization: accessToken,
    },
  };

  try {
    const response = await fetch(GITHUB_USER_API, fetchOptions);
    if (!response.ok) throw new Error(`GitHub API request failed: ${response.status}`);
    const userData = await response.json();

    if (userData?.login) {
      await storeGithubUserDetails(userData);
      await browser.storage.local.set({ [STORAGE_ACCESS_TOKEN_KEY]: accessToken });
      sendAuthResultMessage(true, userData);
    } else {
      throw new Error("Invalid user data received from GitHub API.");
    }
  } catch (error) {
    console.error("Error validating token:", error);
    await browser.storage.local.remove(STORAGE_ACCESS_TOKEN_KEY);
    sendAuthResultMessage(false);
  }
};

/**
 * Requests the GitHub access token.
 * @param {string} githubCode - The authorization code from GitHub's redirect.
 */
const requestAccessToken = async (githubCode) => {
  const fetchOptions = {
    method: "POST",
    headers: {
      "Content-Type": "application/json",
      Accept: "application/json",
    },
    body: JSON.stringify({
      client_id: GITHUB_CLIENT_ID,
      client_secret: GITHUB_CLIENT_SECRET,
      code: githubCode,
    }),
  };

  try {
    const response = await fetch(GITHUB_ACCESS_TOKEN_URL, fetchOptions);
    if (!response.ok) throw new Error(`Token request failed: ${response.status}`);
    const data = await response.json();

    if (data?.access_token) {
      await validateTokenAndFinish(`token ${data.access_token}`);
    } else {
      throw new Error(`Access token not found in response.`);
    }
  } catch (error) {
    console.error("Error requesting access token:", error);
    sendAuthResultMessage(false);
  }
};

/**
 * Parses the URL for 'code' or 'error' parameters.
 * @param {string} urlString - The URL to parse.
 */
const parseUrlAndProcessCode = (urlString) => {
  try {
    const url = new URL(urlString);
    const code = url.searchParams.get("code");
    const error = url.searchParams.get("error");

    if (error) {
      console.error(`GitHub OAuth Error: ${error}`);
      sendAuthResultMessage(false);
      return;
    }

    if (code) {
      requestAccessToken(code);
    }
  } catch (e) {
    console.error("Error parsing URL:", e);
    sendAuthResultMessage(false);
  }
};

// --- Execution Logic ---
browser.storage.local.get(STORAGE_PIPE_KEY).then(result => {
  if (result[STORAGE_PIPE_KEY] === true) {
    browser.storage.local.remove(STORAGE_PIPE_KEY);
    parseUrlAndProcessCode(window.location.href);
  }
});
