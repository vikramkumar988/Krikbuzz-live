FROM redis:8-alpine
COPY ops/redis/start.sh /usr/local/bin/start-redis.sh
RUN sed -i 's/\r$//' /usr/local/bin/start-redis.sh
EXPOSE 6379
CMD ["sh", "/usr/local/bin/start-redis.sh"]
