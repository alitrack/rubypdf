FROM golang:1.24

RUN apt-get update && apt-get install -y curl gnupg ca-certificates

RUN curl -fsSL https://deb.nodesource.com/setup_20.x | bash - \
    && apt-get install -y nodejs \
    && node -v && npm -v
