# Run locally → GitHub → Vercel

## 1. Run on your computer
```bash
npm install
cp .env.example .env        # Windows: copy .env.example .env
```
Open `.env` and set at least:
- `ADMIN_TOKEN=` any long password (staff login at `http://localhost:5173/#/admin`)
- (optional) email: `CAFE_EMAIL`, `RESEND_API_KEY`, `FROM_EMAIL`

```bash
npm run dev:all             # API :8787 + website :5173
```
Open http://localhost:5173. Orders are saved as JSON files in `./data`.

## 2. GitHub
```bash
git init && git add . && git commit -m "Poolhouse Coffee"
git branch -M main
git remote add origin https://github.com/YOU/poolhouse-coffee.git
git push -u origin main
```

## 3. MongoDB Atlas (needed on Vercel — it has no persistent disk)
1. Create a free cluster + database user.
2. Network Access → allow `0.0.0.0/0`.
3. Copy the connection string → this is `MONGODB_URI`.

## 4. Vercel
Import the GitHub repo (framework: Vite is detected). Add environment variables:

| Name | Value |
|---|---|
| `ADMIN_TOKEN` | long random password |
| `MONGODB_URI` | your Atlas string |
| `MONGODB_DB` | `poolhouse` |
| `NODE_ENV` | `production` |
| `CAFE_EMAIL`, `RESEND_API_KEY`, `FROM_EMAIL` | for order emails |

Leave `VITE_API_BASE_URL` empty (site and API share one domain). Deploy.
Test: place an order on the live URL, then log in at `https://YOUR-SITE.vercel.app/#/admin`.

## What was changed from the Teamly export
- `server/core/store.js`: new `MongoStore` driver (same interface as file/memory)
- `server/core/config.js`: MongoDB is chosen automatically when `MONGODB_URI` is set
- `server/core/app.js`: same-origin browser requests are always allowed (no CORS setup on Vercel)
- `api/[...path].js`: Vercel serverless entry
- `scripts/dev-all.js`: fixed — it started a file that never listened, so the API didn't run
- `package.json`: `npm test` fixed for Node 22, added `mongodb`
- `tests/mongo-store.test.js`: 3 new tests (82 total pass)
- `.gitignore` added

## Liquid glass styling
The iOS-style glass look lives in one file: `src/styles/liquid-glass.css`
(imported last in `src/main.jsx`). To go back to the previous look, delete that
import line. Colours, tokens and sizes are at the top of the file.
