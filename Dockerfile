
FROM node:22-bookworm-slim

WORKDIR /app

# Install Python and virtual environment support
RUN apt-get update && apt-get install -y --no-install-recommends \
    python3 \
    python3-venv \
    python-is-python3 \
    && rm -rf /var/lib/apt/lists/*

# Install Node.js dependencies
COPY package*.json ./
RUN npm install --omit=dev

# Copy project files
COPY . .

# Install Python dependencies
RUN python3 -m venv /opt/venv
RUN /opt/venv/bin/pip install --no-cache-dir -r backend/requirements.txt

# Make Python available to Node.js
ENV PATH="/opt/venv/bin:$PATH"
ENV NODE_ENV=production

EXPOSE 5000

# Start Express backend
CMD ["node", "backend/server.js"]
