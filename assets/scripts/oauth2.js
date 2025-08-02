/*
 * Description: Github OAuth URL creation and redirect initiation (Cross-Browser).
 */

const GITHUB_AUTHORIZATION_URL = "https://github.com/login/oauth/authorize";
const GITHUB_CLIENT_ID = "b830fb461abeb9e53a57";
const GITHUB_REDIRECT_URL = "https://github.com/";
const GITHUB_SCOPES = ["repo", "user"];
const STORAGE_PIPE_KEY = "apexSandboxGithub_pipe";

const oAuth2 = {
  /**
   * Begins the Authentication process.
   */
  begin: () => {
    const encodedRedirectUri = encodeURIComponent(GITHUB_REDIRECT_URL);
    const encodedScopes = encodeURIComponent(GITHUB_SCOPES.join(" "));
    const state = Math.random().toString(36).substring(2, 15);

    const githubOAuthURL = `${GITHUB_AUTHORIZATION_URL}?client_id=${GITHUB_CLIENT_ID}&redirect_uri=${encodedRedirectUri}&scope=${encodedScopes}&state=${state}`;

    browser.storage.local.set({ [STORAGE_PIPE_KEY]: true })
      .then(() => {
        return browser.tabs.update({ url: githubOAuthURL });
      })
      .catch(error => {
        console.error("Error starting GitHub auth flow:", error);
        browser.storage.local.remove(STORAGE_PIPE_KEY);
      });
  },
};
