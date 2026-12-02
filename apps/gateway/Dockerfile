# API gateway = official Nginx image + our config. Nothing to compile.
# Pinned to 1.28+ because "resolve" in upstream blocks needs nginx >= 1.27.3.
FROM nginx:1.28-alpine

# Replace the default config with ours.
COPY nginx.conf /etc/nginx/nginx.conf

EXPOSE 80
# CMD is inherited from the nginx image: nginx -g "daemon off;"
# ("daemon off" keeps nginx in the foreground as the main process → it gets SIGTERM.)