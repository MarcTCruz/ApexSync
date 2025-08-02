/*
 * Description: Landing page after GitHub auth. Creates repo, stores details, and redirects (Cross-Browser).
 */

// --- Constants ---
const STORAGE_ACCESS_TOKEN_KEY = "apexSandboxGithub_accessToken";
const STORAGE_USER_DETAILS_KEY = "apexSandboxGithub_userGithubDetails";
const GITHUB_REPO_NAME = "ApexSandbox.io-Solution";
const GITHUB_USER_API = "https://api.github.com/user";
const GITHUB_USER_REPOS_API = "https://api.github.com/user/repos";

// --- DOM Elements ---
const statusDiv = document.getElementById("status");

/**
 * Updates the status message on the page.
 * @param {string} message - Text to display.
 * @param {'info' | 'success' | 'error'} type - Message type for styling.
 */
const updateStatus = (message, type = "info") => {
  if (statusDiv) {
    statusDiv.textContent = message;
    statusDiv.className = `status-message status-${type}`;
  }
  console.log(`Welcome Page Status (${type}): ${message}`);
};

/**
 * Stores final GitHub user details.
 * @param {object} userData - User data from GitHub API.
 * @param {string} repoHtmlUrl - The URL of the repository.
 */
const storeFinalUserDetails = async (userData, repoHtmlUrl) => {
  if (!userData?.login || !repoHtmlUrl) return;
  const userDetails = {
    repoURL: repoHtmlUrl,
    githubUserName: userData.login,
    githubUserURL: userData.html_url,
  };
  await browser.storage.local.set({ [STORAGE_USER_DETAILS_KEY]: userDetails });
};

/**
 * Redirects the user to the main site.
 */
const performRedirect = async () => {
  updateStatus("Redirecting back...", "info");
  const redirectURL = "https://www.apexsandbox.io/";
  try {
    const currentTab = await browser.tabs.getCurrent();
    await browser.tabs.create({ url: redirectURL, active: true });
    if (currentTab?.id) {
      await browser.tabs.remove(currentTab.id);
    }
  } catch (error) {
    console.error("Error during redirect:", error);
    // Fallback for safety
    window.location.href = redirectURL;
  }
};

/**
 * Fetches user details from GitHub.
 * @param {string} accessToken - The 'token <value>' string.
 * @returns {Promise<object|null>} User data object or null.
 */
const fetchGithubUserDetails = async (accessToken) => {
  updateStatus("Fetching your GitHub profile...", "info");
  try {
    const response = await fetch(GITHUB_USER_API, { headers: { Authorization: accessToken } });
    if (!response.ok) throw new Error("Failed to fetch user details");
    const userData = await response.json();
    if (!userData?.login) throw new Error("Invalid user data");
    updateStatus(`Welcome, ${userData.login}!`, "success");
    return userData;
  } catch (error) {
    console.error("Error fetching GitHub user details:", error);
    updateStatus(`Error: ${error.message}`, "error");
    await browser.storage.local.remove(STORAGE_ACCESS_TOKEN_KEY);
    return null;
  }
};

/**
 * Checks if the target repository exists.
 * @param {string} userName - The GitHub username.
 * @param {string} accessToken - The 'token <value>' string.
 * @returns {Promise<string|null>} The repo's html_url or null.
 */
const checkRepoExists = async (userName, accessToken) => {
  updateStatus(`Checking for repository '${GITHUB_REPO_NAME}'...`, "info");
  const repoApiUrl = `https://api.github.com/repos/${userName}/${GITHUB_REPO_NAME}`;
  try {
    const response = await fetch(repoApiUrl, { headers: { Authorization: accessToken } });
    if (response.ok) {
      const repoData = await response.json();
      updateStatus("Repository found.", "success");
      return repoData.html_url;
    }
    if (response.status === 404) return null; // Not found is expected
    throw new Error(`Repo check failed: ${response.status}`);
  } catch (error) {
    console.error(`Error checking repository:`, error);
    updateStatus(`Error: ${error.message}`, "error");
    return null;
  }
};

/**
 * Creates the GitHub repository.
 * @param {string} accessToken - The 'token <value>' string.
 * @returns {Promise<string|null>} The new repo's html_url or null.
 */
const createGithubRepo = async (accessToken) => {
  updateStatus(`Creating repository '${GITHUB_REPO_NAME}'...`, "info");
  const repoData = {
    name: GITHUB_REPO_NAME,
    description: "Apex code solutions for ApexSandbox.io problems.",
    private: false,
    auto_init: true,
  };
  try {
    const response = await fetch(GITHUB_USER_REPOS_API, {
      method: "POST",
      headers: { Authorization: accessToken, "Content-Type": "application/json" },
      body: JSON.stringify(repoData),
    });
    const responseData = await response.json();
    if (response.status === 201) {
      updateStatus("Repository created successfully!", "success");
      return responseData.html_url;
    }
    // Handle case where repo exists but check failed
    if (response.status === 422 && responseData.message?.includes("name already exists")) {
      const user = await fetchGithubUserDetails(accessToken);
      if (user) return `https://github.com/${user.login}/${GITHUB_REPO_NAME}`;
    }
    throw new Error(`Repo creation failed: ${responseData.message}`);
  } catch (error) {
    console.error("Error creating GitHub repository:", error);
    updateStatus(`Error: ${error.message}`, "error");
    return null;
  }
};

/**
 * Main setup orchestration.
 */
const runSetup = async () => {
  try {
    const { [STORAGE_ACCESS_TOKEN_KEY]: accessToken } = await browser.storage.local.get(STORAGE_ACCESS_TOKEN_KEY);
    if (!accessToken) throw new Error("Access token not found.");

    const userDetails = await fetchGithubUserDetails(accessToken);
    if (!userDetails) return;

    let repoUrl = await checkRepoExists(userDetails.login, accessToken);
    if (!repoUrl) {
      repoUrl = await createGithubRepo(accessToken);
    }

    if (repoUrl) {
      await storeFinalUserDetails(userDetails, repoUrl);
      setTimeout(performRedirect, 2000); // Delay for user to see status
    } else {
      updateStatus("Setup failed: Could not verify or create the repository.", "error");
    }
  } catch (error) {
    console.error("Error during setup:", error);
    updateStatus(`Setup Error: ${error.message}`, "error");
  }
};

document.addEventListener("DOMContentLoaded", runSetup);
