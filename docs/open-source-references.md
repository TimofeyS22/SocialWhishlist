# Open-source references used for architecture

These references informed the architecture and implementation approach:

1. Railway FastAPI guide  
   https://docs.railway.app/guides/fastapi  
   Used for deploy topology and service boundaries (API + Postgres + Redis).

2. FastAPI + Redis pub/sub production pattern  
   https://oneuptime.com/blog/post/2026-01-25-websocket-servers-fastapi-redis/view  
   Used for cross-instance realtime fanout architecture.

3. FastAPI websocket pubsub package reference  
   https://pypi.org/project/fastapi-websocket-pubsub/  
   Used as a fallback option for future simplification.

4. Next.js wishlist product references  
   https://github.com/mackentish/wishlist  
   https://github.com/villivald/wishlist  
   Used for interaction and shareable wishlist flow benchmarking.

Before any direct code reuse, verify target repository license compatibility (MIT/Apache-2.0 preferred).
