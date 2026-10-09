#!/usr/bin/env bash
# Read-only inventory. No environment contents, credentials, database records or mutations.
set -euo pipefail
printf '\nHOST CAPACITY (read-only)\n'
uname -sr
getconf _NPROCESSORS_ONLN
uptime
free -m
df -h / /srv 2>/dev/null || df -h /
df -i / /srv 2>/dev/null || df -i /
printf '\nDOCKER / COMPOSE\n'
docker version --format '{{.Server.Version}}'
docker compose version
docker ps -a --format 'table {{.Names}}\t{{.Image}}\t{{.Status}}\t{{.Ports}}'
docker stats --no-stream --format 'table {{.Name}}\t{{.CPUPerc}}\t{{.MemUsage}}\t{{.PIDs}}'
docker network ls --format 'table {{.Name}}\t{{.Driver}}\t{{.Scope}}'
docker volume ls --format 'table {{.Name}}\t{{.Driver}}'
printf '\nEXISTING CADDY PERSISTENT MOUNTS (never infer volume names)\n'
while IFS= read -r container; do
  [ -n "$container" ] || continue
  docker inspect --format '{{.Name}}{{range .Mounts}}{{if or (eq .Destination "/data") (eq .Destination "/config")}}{{printf "\n  destination=%s type=%s volume=%s source=%s" .Destination .Type .Name .Source}}{{end}}{{end}}' "$container"
done < <(docker ps -aq --filter label=com.docker.compose.service=caddy)
printf '\nPUBLISHED LISTENERS\n'
ss -lnt '( sport = :22 or sport = :80 or sport = :443 or sport = :3000 or sport = :5432 )'
printf '\nADVISORY GATES (measurement is not a load test)\n'
cpu_count=$(getconf _NPROCESSORS_ONLN)
available_kb=$(awk '/^MemAvailable:/ {print $2}' /proc/meminfo)
total_kb=$(awk '/^MemTotal:/ {print $2}' /proc/meminfo)
disk_kb=$(df -Pk /srv 2>/dev/null | awk 'NR == 2 {print $4}')
disk_use=$(df -Pk /srv 2>/dev/null | awk 'NR == 2 {gsub(/%/, "", $5); print $5}')
[ "$cpu_count" -ge 2 ] || printf 'HOLD: fewer than 2 CPU threads. Prefer a separate production host.\n'
[ "$total_kb" -ge 7500000 ] || printf 'HOLD: under approximately 8 GiB total RAM for both stacks. Review actual peak use.\n'
[ "$available_kb" -ge 4000000 ] || printf 'HOLD: under approximately 4 GiB available RAM for production plus host reserve.\n'
if [ -z "$disk_kb" ] || [ "$disk_kb" -lt 20971520 ] || [ "${disk_use:-100}" -gt 70 ]; then
  printf 'HOLD: require at least 20 GiB and 30%% free disk before new images/DB/backups.\n'
fi
printf 'Keep at least 1 GiB host reserve; measure concurrent stage/prod peaks. Build reviewed images off-host.\n'
printf 'No success here authorizes a deployment, firewall change, volume creation or migration.\n'
