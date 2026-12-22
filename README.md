# jiggyjigs.me

Personal site for Jigar Patel. The homepage is one scroll-driven three.js scene, an on-call pager that opens up. The résumé page is React. Built with Vite, served by nginx in Docker.

## Edit content
- Homepage copy: `src/pager/content.js`
- Résumé page links, hire-me email template, ask-AI prompt: `src/content.js`
- Résumé (drives both `/resume` and the PDF): `src/resume.js`
- AI-readable profile: `src/llms.txt`

## Develop
```sh
npm install
npm run dev          # http://localhost:3000
npm run resume:pdf   # regenerate public/resume.pdf from /resume/print (needs Chrome; set CHROME_PATH if not on macOS)
```

## Homepage
`index.html` loads `src/pager/`. `resume.html` serves `/resume` and `/resume/print`, so the résumé never downloads the 3D code.

- `main.js`: scroll timeline, camera path, copy, text version
- `model.js`, `paint.js`, `layout.js`: the pager and its circuit board
- `sims.js`: the interactive demos (simplified models, labelled as such on the page)
- `tour.js`: the "Walk me through it" tour, which scrolls the page and runs each demo until the visitor takes over
- `palette.js`, `stage.js`: sky colours, lighting, post-processing
- `public/stills/`: captures of each stop for the text version. Retake them if the board changes.

Visitors who prefer reduced motion, or have no WebGL, get the text version. Anyone can switch with the header button or `/#read`. Add `?film` to force the 3D version.

## Docker
```sh
docker build -t jiggyjigs-home:local .
docker run -d --name jiggyjigs-home -p 3000:3000 jiggyjigs-home:local
```
The image runs nginx as a non-root user (uid 101) on port 3000 with fallback routing and security headers (CSP, frame, referrer, and permissions policies), so the manifests in `k8s/` work unchanged.

## CI/CD
`.github/workflows/docker-publish.yml` audits dependencies, builds the site, and scans the image with Trivy (fails on fixable HIGH/CRITICAL). On pushes to `master` and `v*.*.*` tags it publishes a multi-arch image to `ghcr.io/jiggyjigsj/home` (tags: `master`, `latest`, `sha-<short>`, semver) with SBOM and provenance, then signs it with cosign. A weekly run rebuilds on fresh base images. Dependabot opens weekly PRs for npm, Docker, and Actions updates. Deployment is left to CD.
