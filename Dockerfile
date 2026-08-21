# Tidepool builds this image and runs it on Cloud Run, which requires the
# container to listen on $PORT (8080 by default).
FROM nginx:1.27-alpine

ENV PORT=8080

COPY index.html style.css script.js /usr/share/nginx/html/
COPY default.conf.template /etc/nginx/templates/default.conf.template

EXPOSE 8080
