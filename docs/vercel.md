# Smart Canteen on Vercel

Import the existing SmartCanteenSystem/SmartCanteenSystem GitHub repository into Vercel. Keep the root directory at the repository root. The root vercel.json installs frontend packages, runs the demo build and serves frontend/dist. Set the production branch to main. Check the Vercel Git settings for the linked repository and inspect the production deployment after merging.

The public build is a browser-local demo. Use dummy details only. Switching roles, ratings and payments in this build have no server effect. Data belongs to one browser origin and does not transfer from another preview domain.

Run locally from the repository root with `npm ci --prefix frontend`, `npm run build:demo --prefix frontend` and `npm run dev --prefix frontend -- --mode demo`. The normal `npm run build --prefix frontend` uses the Spring API and excludes the demo adapters. Backend changes require a separate server deployment.
