FROM node:24-bookworm-slim AS web
WORKDIR /build/frontend
COPY frontend/package*.json ./
RUN npm ci
COPY frontend/ ./
RUN npm run build && ! grep -rE "Preview controls|Simulate Razorpay|Reset demo" dist/assets --include='*.js'

FROM eclipse-temurin:21-jdk-jammy AS build
WORKDIR /build/backend
COPY backend/ ./
COPY --from=web /build/frontend/dist /build/frontend/dist
RUN sh mvnw -B -Pbundle -Dmaven.test.skip=true clean package \
    && cp target/canteen-*.jar /build/canteen.jar \
    && jar tf /build/canteen.jar | grep -Fx BOOT-INF/classes/static/index.html

FROM eclipse-temurin:21-jre-jammy
WORKDIR /app
COPY --from=build /build/canteen.jar /app/canteen.jar
USER 10001:10001
ENV RAZORPAY_MODE=off RAZORPAY_LIVE_ENABLED=false RAZORPAY_TEST_ENABLED=false
EXPOSE 8080
ENTRYPOINT ["java","-XX:MaxRAMPercentage=62.0","-jar","/app/canteen.jar","--spring.profiles.active=production"]
