# Retriever Directory

This directory contains the logic for retrieving and syncing code between ApexSandbox.io and GitHub. It is designed to be injected into the ApexSandbox.io problem pages as a content script.

## Contents

- `foreground.js`: The main JavaScript file that is injected into the webpage. It handles:
    -   Checking for GitHub authentication.
    -   Retrieving code from GitHub for the current problem.
    -   Syncing (uploading) code to GitHub when the "Run" button is clicked.
    -   Resetting the editor.
    -   Manipulating the DOM to add UI elements (buttons, status messages).
- `foreground_styles.css`: The CSS file used to style the injected UI elements.

## Functionality

### Injection

The files in this directory are injected by the background script (`assets/scripts/background.js`) when the user navigates to an ApexSandbox.io problem page (`https://www.apexsandbox.io/problem/*`).

### Key Features

1.  **Retrieve Code**:
    -   Fetches the solution for the current problem from the user's GitHub repository (`ApexSandbox.io-Solution`).
    -   Updates the local storage with the retrieved code, effectively populating the editor.
    -   Handles sha updating for future commits.

2.  **Sync Code**:
    -   Listens for clicks on the "Run" button.
    -   Uploads the current code in the editor to the GitHub repository.
    -   Creates or updates the file in the repository.

3.  **Reset Editor**:
    -   Allows the user to reset the editor to the state before any retrieval, clearing local storage for the problem.

### Dependencies

-   **Chrome Storage API**: Used to store and retrieve the GitHub access token (`apexSandboxGithub_accessToken`), user details, and problem metadata.
-   **GitHub API**: Used to fetch file contents (`GET /repos/{owner}/{repo}/contents/{path}`) and update files (`PUT /repos/{owner}/{repo}/contents/{path}`).
-   **DOM Manipulation**: The script directly interacts with the ApexSandbox.io DOM to identify the problem ID and inject buttons.

## Usage

This module is intended to be part of the ApexSync Chrome Extension. It relies on the extension's background script for injection and the popup for authentication.

To move this to a separate repository or package, ensure that the dependencies on `chrome.storage` and the specific DOM structure of ApexSandbox.io are handled or mocked.
