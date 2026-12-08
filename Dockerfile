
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

# Create Python virtual environment
RUN python3 -m venv /opt/venv

# Upgrade pip
RUN /opt/venv/bin/python -m pip install --upgrade pip

# Install Python dependencies
RUN /opt/venv/bin/python -m pip install --no-cache-dir -r backend/requirements.txt

# Verify PyMuPDF installation
RUN /opt/venv/bin/python -c "import fitz; print('PyMuPDF installed successfully')"

# Make virtual environment Python available to Node.js
ENV PATH="/opt/venv/bin:$PATH"
ENV PYTHON_PATH="/opt/venv/bin/python"
ENV NODE_ENV=production

EXPOSE 5000

# Start Express backend
CMD ["node", "backend/server.js"]
