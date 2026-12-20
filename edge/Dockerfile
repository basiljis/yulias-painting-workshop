FROM nginx:1.27-alpine
RUN rm /etc/nginx/conf.d/default.conf && mkdir -p /etc/nginx/flags
COPY nginx.conf /etc/nginx/conf.d/site.conf
COPY maintenance.html /usr/share/nginx/html/maintenance.html
EXPOSE 8080
HEALTHCHECK --interval=15s --timeout=3s --start-period=5s \
  CMD wget -qO- http://127.0.0.1:8080/__edge_health >/dev/null || exit 1
