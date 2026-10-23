# TL;DR Syllabus

AI syllabus analyzer: upload a course syllabus PDF and get an organized view of its schedule, grading, staff, and policies. Live at [pierceseigne.com/syllabus-analyzer](https://pierceseigne.com/syllabus-analyzer/).

| Directory | What it is | Deploys to |
| --- | --- | --- |
| [`frontend/`](frontend/) | React + Vite app | Compiled bundle is pushed into `pseigne/website`, then published by GitHub Pages |
| [`backend/`](backend/) | Flask API that calls Mistral | Render Free web service `tldr-syllabus-backend` (`https://tldr-syllabus-backend.onrender.com`) |

Both halves share the syllabus JSON shape: the backend's schema in `backend/ai.py` and the components under `frontend/src/syllabus-tabs/`. Change them in the same commit.

## Deployment

- `frontend/**` changes run `.github/workflows/frontend.yml`, which lints, builds with the `SYLLABUS_API_URL` repository variable, and commits only `dist/` to the portfolio using the `PORTFOLIO_DEPLOY_KEY` deploy key.
- `backend/**` changes run `.github/workflows/backend.yml` (unit tests). Render watches this repository with root directory `backend` and a `backend/**` build filter, and deploys after checks pass. `render.yaml` documents that service.
- Secrets (`MISTRAL_API_KEY`, Upstash Redis) live only in Render's environment settings. Never commit them.

History from the former `pseigne/tldr-syllabus-frontend` and `pseigne/tldr-syllabus-backend` repositories is preserved under each directory. See each directory's README for local development.
