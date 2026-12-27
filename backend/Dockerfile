# Stage 1: Build Spring Boot fat JAR with Maven & JDK 17
FROM maven:3.9.9-eclipse-temurin-17 AS build
WORKDIR /app

COPY pom.xml .
RUN mvn dependency:go-offline -B

COPY src ./src
RUN mvn clean package -DskipTests -B

# Stage 2: Lightweight JRE 17 runtime
FROM eclipse-temurin:17-jre-alpine
WORKDIR /app

RUN addgroup -S phonehub && adduser -S phonehub -G phonehub \
    && mkdir -p /app/uploads && chown -R phonehub:phonehub /app

COPY --from=build --chown=phonehub:phonehub /app/target/*.jar app.jar

USER phonehub
EXPOSE 8080

ENTRYPOINT ["java", "-XX:+UseContainerSupport", "-XX:MaxRAMPercentage=75.0", "-jar", "app.jar"]
