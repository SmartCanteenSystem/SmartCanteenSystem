# Smart Canteen frontend

React + Vite + Tailwind CSS UI for the v0.0.90 demo: customer auth, menu browse/search/filters, and administrator catalog management.

## Run locally

```bash
cd frontend
npm install
npm run dev
```

Open [http://localhost:5173](http://localhost:5173).

Mock mode is on by default (`VITE_USE_MOCK` is not `false`), so the UI works without the Spring Boot API.

### Demo accounts (mock)

| Role | Email | Password |
| --- | --- | --- |
| Customer | `student@smartcanteen.local` | `Student@12345` |
| Administrator | `admin@smartcanteen.local` | `Admin@12345` |

## Connect to the API later

1. Copy `.env.example` to `.env`
2. Set `VITE_USE_MOCK=false`
3. Start the backend on port `8080` (Vite proxies `/api`)
