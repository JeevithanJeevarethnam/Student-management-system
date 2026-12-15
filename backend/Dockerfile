FROM node:20-alpine

WORKDIR /app

# Install only production dependencies before copying application code.
COPY package*.json ./
RUN npm ci --omit=dev
RUN node -e "require('express'); require('mongoose')"
COPY --chown=node:node src ./src

ENV NODE_ENV=production
ENV PORT=5000

EXPOSE 5000

USER node
HEALTHCHECK --interval=10s --timeout=5s --start-period=15s --retries=5 CMD node -e "fetch('http://127.0.0.1:5000/api/health').then(r=>process.exit(r.ok?0:1)).catch(()=>process.exit(1))"

# Supply MONGODB_URI, JWT_SECRET, and optionally CLIENT_URL at runtime.
CMD ["node", "src/server.js"]
