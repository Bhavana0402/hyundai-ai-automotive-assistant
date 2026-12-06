# Hyundai AI Automotive Assistant (RAG)

An AI-powered Hyundai Automotive Consultant web application built with **React**, **Vite**, **Tailwind CSS**, **Express**, and **SQLite** (`node:sqlite`), featuring real PDF brochure ingestion, semantic + lexical hybrid Retrieval-Augmented Generation (RAG), structured comparison tables, and source-grounded citations.

---

## Key Features

1. **Secure Authentication**
   - Email-and-password registration and login using `crypto.scrypt` salted password hashing and `timingSafeEqual` verification.
   - JWT-protected REST API routes (`/api/documents`, `/api/chat`, `/api/settings`) and frontend authentication gate.
   - Pre-seeded demo specialist account (`consultant@hyundai.demo` / `Hyundai@2026`) for quick evaluation.

2. **PDF Brochure Document Management**
   - Drag-and-drop or multi-file PDF brochure upload with automatic or manual vehicle model tagging.
   - Displays document name, vehicle model, upload date, page/chunk counts, and live processing status (`processing`, `indexed`, `failed`).
   - Built-in PDF viewer modal, indexed chunk inspector, one-click **Load Sample Hyundai Brochures** (`CRETA Electric`, `CRETA N Line`, `CRETA`, `BAYON`, `i20`), re-indexing, and deletion.

3. **Real RAG Pipeline**
   - Page-by-page PDF text extraction (`pdf-parse`) preserving page numbers and section headings.
   - Section-aware overlapping text chunking stored in SQLite.
   - **Hybrid Retrieval**: Combines vector cosine similarity (384-dim semantic local embeddings, or Gemini `text-embedding-004` / OpenAI `text-embedding-3-small` when API keys are configured) with BM25-style lexical & spec-token scoring and balanced multi-model retrieval.
   - **Strict Grounding**: Every answer cites `[Document Name, p. X]` and explicitly states when uploaded brochures do not support a question—never inventing specifications.

4. **Automotive Consultant Capabilities**
   - Feature lists and EV battery/charging/V2L details for **Hyundai CRETA Electric**.
   - Side-by-side comparisons between **Hyundai CRETA vs CRETA Electric** and **CRETA vs CRETA N Line**.
   - Variant comparisons across **CRETA (`E` to `Lounge Edition`)**, **CRETA Electric (`Executive` to `Lounge Edition`)**, **CRETA N Line (`N10`)**, **BAYON (`HX 2` to `HX 10`)**, and **i20 (`Era` to `Asta(O) Knight`)**.
   - Consultative recommendations such as choosing between **Hyundai BAYON and i20**.
   - Multi-pillar evaluation across **engine/EV specifications, safety & ADAS, comfort, technology, and performance**, plus tailored recommendations from customer requirements.

---

## Tech Stack

- **Frontend:** React 19, Vite 6, Tailwind CSS v4, `react-markdown`, `remark-gfm`, `lucide-react`
- **Backend:** Node.js 24 (ESM), Express 4, Multer, JWT (`jsonwebtoken`), `pdf-parse`, `pdfkit`
- **Database:** SQLite via built-in `node:sqlite` (`DatabaseSync`) storing users, documents, chunks + embeddings, conversations, messages, and settings.

---

## Local Setup

### Prerequisites
- **Node.js 22.5+** (tested on Node.js v24.10.0)
- **npm**

### Installation & Running

1. **Install dependencies:**
   ```bash
   npm install
   ```
   *(On Windows PowerShell if script execution policy blocks `npm.ps1`, use `npm.cmd install`.)*

2. **Configure environment (optional):**
   ```bash
   cp .env.example .env
   ```
   By default, the app works **100% out-of-the-box** with its built-in 384-dim vector retriever and grounded consultant engine. To optionally enable Gemini or OpenAI synthesis/embeddings, set `GEMINI_API_KEY` or `OPENAI_API_KEY` in `.env` (or configure it inside the **AI & RAG Settings** tab in the UI).

3. **Start development servers (frontend + backend):**
   ```bash
   npm run dev
   ```
   - Frontend: `http://localhost:5173`
   - Backend API: `http://localhost:4000`

4. **Or build & run as a single production server:**
   ```bash
   npm run build
   npm start
   ```
   Open `http://localhost:4000`.

---

## Running Tests

```bash
npm test
```

Generates the 5 Hyundai sample PDF brochures (`CRETA Electric`, `CRETA N Line`, `CRETA`, `BAYON`, `i20`) in a temporary directory, tests authentication guards, PDF extraction & chunk indexing, CRETA Electric feature lists, CRETA vs CRETA Electric and CRETA vs CRETA N Line comparisons, BAYON HX variant comparisons, BAYON vs i20 recommendation, and strict missing-brochure grounding.

---

## Project Structure

```text
Cyepro/
├── client/                     # React + Vite + Tailwind frontend
│   ├── src/
│   │   ├── components/
│   │   │   ├── AuthPage.jsx
│   │   │   ├── ChatView.jsx
│   │   │   ├── DocumentsView.jsx
│   │   │   └── SettingsView.jsx
│   │   ├── api.js
│   │   ├── App.jsx
│   │   └── index.css
│   └── vite.config.js
├── server/
│   ├── src/
│   │   ├── routes/             # auth, documents, chat, settings APIs
│   │   ├── services/           # authService, pdfService, embeddingService, ragService, documentService
│   │   ├── scripts/            # generateSampleBrochures.js
│   │   ├── app.js
│   │   ├── config.js
│   │   ├── db.js
│   │   └── index.js
│   └── tests/                  # End-to-end RAG & API test suite
├── sample-brochures/           # Generated sample Hyundai PDF brochures
├── Dockerfile
├── .env.example
└── package.json
```

---

## Deployment

You can deploy this single-service Node.js app to **Render**, **Railway**, **Fly.io**, or any Docker host:

- **Build command:** `npm install && npm run build`
- **Start command:** `npm start`
- **Health check:** `GET /api/health`
- **Environment variables:** `JWT_SECRET`, `PORT` (optional, defaults to `4000`), and optionally `GEMINI_API_KEY` or `OPENAI_API_KEY`.
