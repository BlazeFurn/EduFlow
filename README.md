# EduFlow — Personalized Learning Assistant

EduFlow is a course-aware learning management and study platform built with Next.js, Express, TypeScript, Prisma, PostgreSQL (`pgvector`), Python PDF/OCR extraction, and the Google Gemini API.

## Architecture Overview

- **Frontend (`frontend/`)**: Next.js 16, React 19, Tailwind CSS, light/dark theme tokens, split-screen PDF viewer, AI Tutor chat, document summarizer, and quiz/assignment portals.
- **Backend (`backend/`)**: Express + TypeScript REST API with JWT authentication, role-based access control (`STUDENT`, `PROFESSOR`, `ADMIN`), Prisma ORM, and PostgreSQL (`pgvector`).
- **AI & RAG Pipeline (`backend/src/services/`)**:
  - **Embeddings & Retrieval**: PDF text chunks are embedded using Gemini (`gemini-embedding-001`, 768 dimensions) and queried via `pgvector` cosine distance (`<=>`), with a keyword-scoring fallback.
  - **AI Tutor (`geminiService.ts`)**: Generates course-grounded explanations with page citations via `@google/genai` (`gemini-3.5-flash-lite` with `gemini-3.8-flash` fallback).
  - **Summarizer (`summarizerService.ts`)**: Produces `overview`, `detailed`, `exam-notes`, and `simplified` Markdown summaries cached per material version.
  - **Quiz Generator (`quizGeneratorService.ts`)**: Generates and validates 4-option MCQs grounded in lecture material, with deterministic backend grading.
- **PDF & OCR Extraction (`backend/src/services/pdf_ocr.py`)**: Multi-stage Python extractor using `pypdfium2` (with `pypdf` fallback), Pillow contrast preprocessing, and Tesseract OCR for scanned pages.

## Repository Structure

```text
├── backend/
│   ├── prisma/
│   │   └── schema.prisma
│   ├── src/
│   │   ├── config/
│   │   ├── controllers/
│   │   ├── middleware/
│   │   ├── routes/
│   │   ├── services/
│   │   └── utils/
│   ├── .env.example
│   └── package.json
├── frontend/
│   ├── app/
│   ├── components/
│   ├── context/
│   └── lib/
├── docs/
│   ├── ASSIGNMENTS_SYSTEM.md
│   ├── SUPABASE_STORAGE_INTEGRATION.md
│   └── THEME_SYSTEM.md
└── docker-compose.yml
```

## Quick Start

### 1. Start PostgreSQL with `pgvector`
```bash
docker compose up -d postgres
```
Or configure `DATABASE_URL` in `backend/.env` to point to an active Supabase / PostgreSQL database with the `vector` extension enabled.

### 2. Setup and Run Backend
```bash
cd backend
npm install
cp .env.example .env
# Add your DATABASE_URL, JWT_SECRET, and GEMINI_API_KEY in .env
npx prisma generate
npx prisma db push
npm run dev
```

### 3. Setup and Run Frontend
```bash
cd frontend
npm install
npm run dev
```

### 4. Python OCR Dependencies (Optional for scanned PDFs)
```bash
pip install pypdfium2 pypdf pillow
```
Install Tesseract OCR and ensure `tesseract` is available on `PATH`.
