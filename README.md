# PrivacyGuard – Smart Document Privacy Protection

PrivacyGuard is a web-based document privacy protection application designed to detect and securely redact sensitive information from PDF documents.

## Features

- **PDF Upload:** Upload PDF documents for privacy analysis.
- **Sensitive Information Detection:** Identify potentially sensitive information.
- **Visual Masking:** Preview detected information before redaction.
- **Secure PDF Redaction:** Permanently redact selected areas from PDF documents.
- **Audit Report:** Generate downloadable JSON reports containing document analysis details.
- **Execution Transparency:** Maintain logs of completed operations.
- **Privacy-focused Processing:** Protect sensitive information during document processing.

## Tech Stack

### Frontend
- React.js
- Vite
- JavaScript
- CSS

### Backend
- Node.js
- Express.js
- Python 3
- PyMuPDF

### Deployment
- Vercel – Frontend
- Render – Backend

## Live Application

- Frontend: Add your Vercel deployment URL here.
- Backend: https://privacyguard-9ywg.onrender.com/

## Run Locally

### 1. Clone the repository

```bash
git clone https://github.com/Khushi1409-spec/PrivacyGuard.git
cd PrivacyGuard
```

### 2. Install dependencies

```bash
npm install
```

### 3. Install Python dependencies

```bash
pip install -r backend/requirements.txt
```

### 4. Start the backend

```bash
node backend/server.js
```

### 5. Start the frontend

Open another terminal and run:

```bash
npm run dev
```

Open the local URL provided by Vite in your browser.

## Project Structure

```text
PrivacyGuard/
├── backend/
│   ├── server.js
│   ├── uploadRoutes.js
│   ├── redactionRoutes.js
│   ├── remoteAnalysisRoutes.js
│   └── Python processing files
├── src/
│   ├── services/
│   ├── App.jsx
│   └── App.css
├── public/
├── package.json
└── README.md
```

## Future Improvements

- Advanced sensitive information detection
- Improved document analysis
- Enhanced privacy and security controls
- Support for additional document formats

## Author

Developed as a document privacy protection project.

**PrivacyGuard – Your Documents, Your Privacy.**
## System Architecture

```mermaid
flowchart TD
    A[User] --> B[React + Vite Frontend]
    B --> C[Upload PDF]
    C --> D[PDF Analysis and Sensitive Data Detection]
    D --> E[Preview and Select Redactions]
    E --> F[Express Backend API]
    F --> G[Python + PyMuPDF]
    G --> H[Protected PDF]
    H --> I[Download Protected PDF]
    B --> J[JSON Audit Report]
    B --> K[Execution Logs]
```
