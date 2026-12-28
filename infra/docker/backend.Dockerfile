# syntax=docker/dockerfile:1

FROM maven:3.9.9-eclipse-temurin-25 AS builder
WORKDIR /build

COPY backend/pom.xml ./pom.xml
RUN --mount=type=cache,target=/root/.m2 mvn -B -q dependency:go-offline

COPY backend/src ./src
RUN --mount=type=cache,target=/root/.m2 mvn -B -DskipTests package

FROM eclipse-temurin:25-jre-jammy AS runtime
WORKDIR /app

RUN groupadd --system --gid 1001 tabitravel \
    && useradd --system --uid 1001 --gid tabitravel --no-create-home tabitravel

COPY --from=builder /build/target/*.jar /app/app.jar

USER 1001:1001
EXPOSE 8080

ENV JAVA_TOOL_OPTIONS="-XX:+UseContainerSupport -XX:MaxRAMPercentage=75.0 -XX:+UseG1GC -XX:+ExitOnOutOfMemoryError"

ENTRYPOINT ["java", "-jar", "/app/app.jar"]
