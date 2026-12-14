# Official Node 24 LTS / Debian 12 development image.
FROM mcr.microsoft.com/devcontainers/javascript-node:24-bookworm

USER root
RUN apt-get update \
    && apt-get install -y --no-install-recommends python3 sqlite3 openssh-server \
    && rm -rf /var/lib/apt/lists/*
USER node
