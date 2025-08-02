/*
 * Description: Main file injected into apexsandbox.io (Cross-Browser).
 */

// --- Constants & State ---
const STORAGE_ACCESS_TOKEN_KEY = "apexSandboxGithub_accessToken";
const STORAGE_USER_DETAILS_KEY = "apexSandboxGithub_userGithubDetails";
const STORAGE_SHA_LIST_KEY = "apexSandboxGithub_shaList";
const GITHUB_REPO_NAME = "ApexSandbox.io-Solution";

let state = {
  accessToken: null,
  shaMap: new Map(),
  githubUserDetails: null,
  isUIInjected: false,
  currentProblemId: null,
  currentFileName: null
};

// --- UI Elements ---
const ui = {
  mainContainer: null,
  statusMessage: null,
  retrieveButton: null,
  resetButton: null
};

/**
 * Generates a file name from a problem ID.
 * @param {string} problemId - The problem ID string.
 * @returns {string} A filename ending in .cls.
 */
const generateFileName = (problemId) => {
  if (!problemId) return "unknown-problem.cls";
  const safeId = problemId.replace(/[^a-zA-Z0-9_-]/g, '');
  return `${safeId}.cls`;
};

/**
 * Gets the current problem ID from the URL.
 * @returns {string | null} The problem ID or null.
 */
const getCurrentProblemId = () => {
  const match = window.location.pathname.match(/\/problem\/([a-zA-Z0-9_-]+)/);
  return (match && match[1]) ? match[1] : null;
};

/**
 * Loads the extension's state from storage.
 */
const loadStateFromStorage = async () => {
  try {
    const result = await browser.storage.local.get([
      STORAGE_ACCESS_TOKEN_KEY,
      STORAGE_USER_DETAILS_KEY,
      STORAGE_SHA_LIST_KEY
    ]);
    state.accessToken = result[STORAGE_ACCESS_TOKEN_KEY] || null;
    state.githubUserDetails = result[STORAGE_USER_DETAILS_KEY] || null;
    state.shaMap = new Map(Object.entries(result[STORAGE_SHA_LIST_KEY] || {}));
  } catch (error) {
    console.error("Error loading state from storage:", error);
  }
};

/**
 * Updates the UI status message safely.
 * @param {string} text - The message text.
 * @param {'info' | 'success' | 'error'} type - Message type for styling.
 * @param {object|null} link - Optional object with {url, text} for a link.
 */
const updateStatusMessage = (text, type = 'info', link = null) => {
  if (!ui.statusMessage) return;
  // Clear previous content
  ui.statusMessage.innerHTML = '';
  ui.statusMessage.className = `status-message status-${type}`;

  // Add text content
  ui.statusMessage.textContent = text;

  // Add link if provided
  if (link && link.url && link.text) {
    const a = document.createElement('a');
    a.href = link.url;
    a.textContent = link.text;
    a.target = '_blank';
    // Add a space before the link
    ui.statusMessage.append(' ', a);
  }
};

/**
 * Creates and injects the UI onto the page.
 */
const injectUI = () => {
  if (state.isUIInjected) return;

  ui.mainContainer = document.createElement("div");
  ui.statusMessage = document.createElement("div");
  ui.retrieveButton = document.createElement("button");
  ui.resetButton = document.createElement("button");

  ui.mainContainer.className = "apeasync-container slds-box slds-theme_shade slds-m-vertical_medium";
  ui.statusMessage.className = "status-message slds-m-bottom_small";

  ui.retrieveButton.className = "slds-button slds-button_neutral slds-m-right_small";
  ui.retrieveButton.innerHTML = `Retrieve from GitHub`;
  ui.retrieveButton.onclick = handleRetrieveCode;

  ui.resetButton.className = "slds-button slds-button_neutral";
  ui.resetButton.innerHTML = `Reset Editor`;
  ui.resetButton.onclick = handleResetEditor;

  ui.mainContainer.append(ui.statusMessage, ui.retrieveButton, ui.resetButton);

  const targetContainer = document.querySelector(".slds-page-header__row_controls .slds-button-group");
  if (targetContainer) {
    targetContainer.prepend(ui.mainContainer);
    state.isUIInjected = true;
    updateUI();
  } else {
    console.error("Could not find target container to inject UI.");
  }
};

/**
 * Updates the UI based on the current state.
 */
const updateUI = () => {
  if (!state.isUIInjected) return;
  const isLoggedIn = !!state.accessToken && !!state.githubUserDetails;

  ui.retrieveButton.style.display = isLoggedIn ? 'inline-block' : 'none';
  ui.resetButton.style.display = 'inline-block';

  if (isLoggedIn) {
    updateStatusMessage(`Connected as ${state.githubUserDetails.githubUserName}.`, 'success');
  } else {
    updateStatusMessage('Not connected. Click the extension icon to authenticate.', 'error');
  }
};

/**
 * Stores the SHA checksum for a file.
 * @param {string} fileName - The name of the file.
 * @param {string} sha - The SHA checksum from GitHub.
 */
const storeSha = async (fileName, sha) => {
  if (!fileName) return;
  if (sha) {
    state.shaMap.set(fileName, sha);
  } else {
    state.shaMap.delete(fileName);
  }
  await browser.storage.local.set({ [STORAGE_SHA_LIST_KEY]: Object.fromEntries(state.shaMap) });
};

/**
 * Resets the code editor content.
 */
const handleResetEditor = async () => {
  const localStorageKey = `problem/${state.currentProblemId}`;
  if (window.localStorage.getItem(localStorageKey)) {
    window.localStorage.removeItem(localStorageKey);
    updateStatusMessage(`Editor reset. Reloading...`, 'success');
    setTimeout(() => window.location.reload(), 1000);
  } else {
    updateStatusMessage(`Editor is already clear.`, 'info');
  }
};

/**
 * Retrieves code from GitHub and updates the editor.
 */
const handleRetrieveCode = async () => {
  if (!state.accessToken || !state.githubUserDetails) return;
  const { githubUserName } = state.githubUserDetails;
  const apiUrl = `https://api.github.com/repos/${githubUserName}/${GITHUB_REPO_NAME}/contents/${state.currentFileName}`;

  updateStatusMessage(`Retrieving from GitHub...`, 'info');
  ui.retrieveButton.disabled = true;

  try {
    const response = await fetch(apiUrl, { headers: { Authorization: state.accessToken } });
    if (response.status === 404) throw new Error("File not found in repository.");
    if (!response.ok) throw new Error(`API request failed: ${response.status}`);

    const data = await response.json();
    if (data?.content) {
      const decodedContent = atob(data.content);
      const editorData = { code: decodedContent, timestamp: Date.now() };
      window.localStorage.setItem(`problem/${state.currentProblemId}`, JSON.stringify(editorData));
      await storeSha(state.currentFileName, data.sha);
      updateStatusMessage(`Code retrieved! Reloading...`, 'success');
      setTimeout(() => window.location.reload(), 1500);
    } else {
      throw new Error("Invalid content in response.");
    }
  } catch (error) {
    console.error("Error retrieving code:", error);
    updateStatusMessage(`Error: ${error.message}`, "error");
  } finally {
    ui.retrieveButton.disabled = false;
  }
};

/**
 * Uploads code to GitHub.
 */
const handleUploadCode = async () => {
  if (!state.accessToken || !state.githubUserDetails) return;

  const solutionString = window.localStorage.getItem(`problem/${state.currentProblemId}`);
  if (!solutionString) return;
  const codeToUpload = JSON.parse(solutionString)?.code;
  if (!codeToUpload) return;

  const { githubUserName } = state.githubUserDetails;
  const apiUrl = `https://api.github.com/repos/${githubUserName}/${GITHUB_REPO_NAME}/contents/${state.currentFileName}`;
  const currentSha = state.shaMap.get(state.currentFileName);

  updateStatusMessage(`Syncing with GitHub...`, 'info');

  const requestBody = {
    message: `Sync solution for problem ${state.currentProblemId}`,
    content: btoa(unescape(encodeURIComponent(codeToUpload))),
    branch: "main",
    ...(currentSha && { sha: currentSha })
  };

  try {
    const response = await fetch(apiUrl, {
      method: "PUT",
      headers: { Authorization: state.accessToken, "Content-Type": "application/json" },
      body: JSON.stringify(requestBody),
    });

    if (response.status === 409) throw new Error("Conflict. Retrieve latest from GitHub first.");
    if (!response.ok) throw new Error(`API PUT request failed: ${response.status}`);

    const data = await response.json();
    if (data?.content?.sha) {
      await storeSha(state.currentFileName, data.content.sha);
      updateStatusMessage(`✅ Synced successfully.`, 'success', { url: data.content.html_url, text: 'View file' });
    } else {
      throw new Error("Invalid response after upload.");
    }
  } catch (error) {
    console.error("Error uploading code:", error);
    updateStatusMessage(`Sync Error: ${error.message}`, "error");
  }
};

/**
 * Main initialization function.
 */
const initialize = async () => {
  state.currentProblemId = getCurrentProblemId();
  if (!state.currentProblemId) return;
  state.currentFileName = generateFileName(state.currentProblemId);

  await loadStateFromStorage();
  injectUI();

  const runButton = document.querySelector("button.slds-button.slds-button_brand[type='button']");
  if (runButton) {
    runButton.addEventListener("click", () => setTimeout(handleUploadCode, 500));
  }
};

// Listen for messages (e.g., logout)
browser.runtime.onMessage.addListener((request) => {
  if (request.message === 'logoutGithub') {
    state.accessToken = null;
    state.githubUserDetails = null;
    state.shaMap.clear();
    browser.storage.local.remove([STORAGE_ACCESS_TOKEN_KEY, STORAGE_USER_DETAILS_KEY, STORAGE_SHA_LIST_KEY])
      .then(() => updateUI());
    return true;
  }
  return false;
});

// Start execution
if (document.readyState === 'loading') {
  document.addEventListener('DOMContentLoaded', initialize);
} else {
  initialize();
}
