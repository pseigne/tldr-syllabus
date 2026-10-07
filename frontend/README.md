# Syllabus Analyzer frontend

Personal React portfolio deployment, imported from the CS571 Spring 2026 project `cs571-s26/p35` at commit `4f4c8bb9cfdfb2d720a47d30be02e00f30e04b42`. The merge preserves the classroom commit history and the earlier personal repository; `archive/pre-react-2026-10-04` marks the previous implementation.

Run `npm ci`, `npm run lint`, and `npm run build`. The generated app uses `/syllabus-analyzer/`. `VITE_SYLLABUS_API_URL` is a public API hostname, never a key; the default is `https://api.pierceseigne.com`. API credentials belong only in the Render backend.

The repository stays private. Its root `.github/workflows/frontend.yml` workflow runs only on `frontend/` changes and sends only `dist` into the public portfolio's `website/public/syllabus-analyzer/` using a deployment key scoped to that destination repository. The portfolio's normal Pages workflow then publishes the bundle. No classroom-repository access is needed for subsequent deployments.

Example syllabi run without the backend. Uploads display the free service's cold-start status and enforce PDF limits; analyses and PDFs are stored in this browser under app-specific localStorage keys.
