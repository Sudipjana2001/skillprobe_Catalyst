# SkillProbe (Catalyst)

SkillProbe is an AI-powered skill assessment and gap analysis tool designed to help developers and technical professionals evaluate their competencies against a specific job role or required skill set. By uploading a resume and a job description, SkillProbe automatically extracts required skills and candidate claims, conducts an interactive technical interview, and generates a personalized gap analysis and learning plan.

---

## Features

*   **Automated Skill Extraction:** Parses job descriptions and resumes to build a unified skill matrix using AI.
*   **Interactive AI Assessment:** Conducts a conversational, dynamically adjusting interview to assess the depth of your knowledge for each required skill.
*   **Dual-Agent Architecture:** Uses an "Interviewer" agent to ask questions and an invisible "Evaluator" agent to score responses in parallel.
*   **Gap Analysis:** Generates a comprehensive breakdown of your strengths, quick wins, and skill gaps based on the assessment.
*   **Personalised Learning Plan:** Creates an actionable, week-by-week learning plan with estimated hours and resource recommendations.
*   **Bring Your Own Key (BYOK):** Supports OpenAI, OpenRouter, Groq, and Gemini natively. All API keys are stored only in client memory.
*   **Privacy-First:** A 100% client-side application. No servers, no tracking, no data storage.

---

## Architecture

SkillProbe is a pure React frontend application (`App.jsx` + component library) orchestrating complex data flows and AI interactions directly from the browser. 

```mermaid
flowchart TD
    %% Custom Styles
    classDef user fill:#0078D4,stroke:#fff,stroke-width:2px,color:#fff,font-weight:bold;
    classDef ui fill:#4B0082,stroke:#A020F0,stroke-width:2px,color:#fff,rx:5,ry:5;
    classDef oop fill:#107C41,stroke:#4CAF50,stroke-width:2px,color:#fff,rx:5,ry:5;
    classDef sec fill:#D83B01,stroke:#FF8C00,stroke-width:2px,color:#fff,rx:5,ry:5;
    classDef ai fill:#005A9E,stroke:#00BCF2,stroke-width:2px,color:#fff,rx:5,ry:5;
    classDef agent fill:#004578,stroke:#00BCF2,stroke-width:2px,color:#fff,stroke-dasharray: 5 5;

    User(("👤 Candidate")):::user

    subgraph UILayer ["🖥️ 1. UI Component Layer"]
        Upload["Upload Screen"]:::ui
        Assessment["Assessment Screen"]:::ui
        Results["Results Dashboard"]:::ui
    end

    subgraph DomainModels ["📦 2. OOP Domain Models"]
        Profile["PlatformProfile<br>(Immutable Config)"]:::oop
        Matrix["SkillMatrix<br>(State Encapsulation)"]:::oop
        Session["SkillSession<br>(Conversation History)"]:::oop
    end

    subgraph SecurityLayer ["🛡️ 3. Security & Validation"]
        Validator["ApiKeyValidator"]:::sec
        EndpointGuard["EndpointGuard"]:::sec
        Sanitizer["TextSanitizer"]:::sec
    end

    subgraph AIService ["🧠 4. AI Integration Service"]
        Orchestrator["API Client Orchestrator"]:::ai
        Interviewer["🤖 Interviewer Agent<br>(Generates Questions)"]:::agent
        Evaluator["🤖 Evaluator Agent<br>(Scores Responses)"]:::agent
    end

    %% User Flow
    User ==>|Inputs JD & Resume| Upload
    User ==>|Answers Questions| Assessment
    User -.->|Reviews Report| Results

    %% Vertical Data Flow (Top to Bottom)
    Upload -->|"Instantiates"| Profile
    Upload -->|"Validates via"| Validator & EndpointGuard

    Assessment -->|"Updates Progress"| Matrix
    Assessment -->|"Appends Messages"| Session

    %% AI Flow
    Profile & Session -->|"Provides Context"| Orchestrator
    
    Orchestrator -->|"Redacts Errors"| Sanitizer
    Orchestrator -->|"Triggers"| Interviewer & Evaluator
    
    %% Return Flow
    Evaluator -->|"Returns Score"| Matrix
    Matrix -->|"Feeds Final Data"| Results
```

### Key Technical Concepts

1.  **State Management:** Core state lives in `App.jsx`, but complex data structures are encapsulated in immutable OOP domain models (`SkillMatrix`, `PlatformProfile`, `SkillSession`). This separates business logic from React rendering cycles.
2.  **Security Hardening:** Handled by the `security.js` module. It ensures endpoints use HTTPS, validates API key formats, limits input lengths to prevent abuse, and redacts secrets from any UI error messages.
3.  **Parallel Execution:** During the assessment phase, the Interviewer and Evaluator AI agents run concurrently to minimize latency between questions.

---

## Setup & Installation

To run SkillProbe locally:

1.  **Prerequisites:** Ensure you have [Node.js](https://nodejs.org/) installed (v18+ recommended).
2.  **Install Dependencies:**
    ```bash
    npm install
    ```
3.  **Run Development Server:**
    ```bash
    npm run dev
    ```
4.  **Open in Browser:** Navigate to `http://localhost:5173/` (or the port shown in your terminal).

---

## Security Notes

SkillProbe is designed to be a purely client-side tool. However, because it handles sensitive user inputs (API keys), several security practices are enforced:

*   **No Persistent Storage:** API keys are *never* written to `localStorage`, `sessionStorage`, or cookies. They exist only in React memory state and are lost when the tab is refreshed.
*   **Input Sanitization:** All text inputs are length-constrained and sanitized (`TextSanitizer`) before processing or rendering.
*   **HTTPS Enforcement:** The application strictly blocks API calls to non-HTTPS endpoints (`EndpointGuard`) to prevent plaintext key transmission over the network.
*   **Error Redaction:** Error messages returned by AI providers are scrubbed for API key signatures before being displayed in toast notifications.

> **Recommendation for Production Deployment:** If deploying SkillProbe to the web, ensure the hosting environment enforces a strict `Content-Security-Policy` (CSP) header restricting external connections to known AI providers.

---

## Environment Variables

You can pre-configure the default OpenAI endpoint by providing an environment variable. If omitted, it defaults to the standard OpenAI API.

*   `VITE_OPENAI_API_URL` (optional): Set the default proxy or alternative endpoint for OpenAI platform calls.

---

## Development Workflow

*   `src/components/`: React view components and UI layout elements.
*   `src/lib/`: Domain models, API clients, security helpers, and utilities.
*   `index.css`: Global styles, layout grids, and responsive breakpoints.

Build the production bundle with:
```bash
npm run build
```
