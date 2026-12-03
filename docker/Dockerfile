# Oasis, dRAMe challenge: the smallest image that serves the whole site, offline.
# Final image = ONE static binary (~a few KB of code + the gzip'd site embedded), FROM scratch.
# Build:  docker build -f docker/Dockerfile -t oasis .
# Run:    docker run --rm -p 8080:80 oasis   ->  http://localhost:8080

# 1. Build the site (Vite) on the build machine's own platform
FROM --platform=$BUILDPLATFORM node:22-alpine AS site
WORKDIR /src
COPY package.json package-lock.json ./
RUN npm ci --no-audit --no-fund
COPY index.html vite.config.js ./
COPY src ./src
COPY public ./public
RUN npm run build

# 2. Compress it and compile the server: no libc, raw syscalls, cross-compiled with clang for the target
FROM --platform=$BUILDPLATFORM alpine:3.20 AS server
ARG TARGETARCH
RUN apk add --no-cache clang lld llvm zopfli
WORKDIR /b
COPY docker/server.c docker/pack.sh ./
COPY --from=site /src/dist ./dist
RUN sh pack.sh /b/dist /b/pack
RUN case "$TARGETARCH" in arm64) T=aarch64-linux-gnu ;; *) T=x86_64-linux-gnu ;; esac && \
    clang --target=$T -Os -ffreestanding -fno-builtin -nostdlib -static -fno-pie -no-pie -fno-stack-protector \
      -fno-asynchronous-unwind-tables -fno-unwind-tables -fno-ident -ffunction-sections -fdata-sections \
      -fuse-ld=lld -Wl,--gc-sections,--build-id=none,-N,-z,norelro,-z,noseparate-code,--hash-style=sysv \
      -o /b/oasis server.c pack/assets.S && \
    llvm-strip --strip-all -R .comment /b/oasis && ls -l /b/oasis

# 3. The image: just the server (with the site inside)
FROM scratch
COPY --from=server /b/oasis /oasis
EXPOSE 80
ENTRYPOINT ["/oasis"]
