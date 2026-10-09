# Optional Linux tool runner for Windows QA; not a production service/image.
FROM docker:29-cli AS cli
FROM postgres:17.10-bookworm
RUN apt-get update && apt-get install -y --no-install-recommends python3 age ca-certificates \
  && rm -rf /var/lib/apt/lists/*
COPY --from=cli /usr/local/bin/docker /usr/local/bin/docker
WORKDIR /workspace
ENTRYPOINT ["python3"]
