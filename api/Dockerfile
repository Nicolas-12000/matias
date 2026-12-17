# Imagen local de la API (docker compose). En AWS corre como Lambda con el mismo JAR.
FROM eclipse-temurin:21-jdk AS build
WORKDIR /src
COPY .mvn .mvn
COPY mvnw pom.xml ./
RUN ./mvnw -q -B dependency:go-offline
COPY src src
RUN ./mvnw -q -B -DskipTests package spring-boot:repackage -Dspotless.check.skip=true && cp target/*.jar /app.jar

FROM eclipse-temurin:21-jre
RUN useradd --system --uid 10001 matias
USER matias
COPY --from=build /app.jar /app.jar
EXPOSE 8080
ENTRYPOINT ["java", "-XX:+UseSerialGC", "-jar", "/app.jar"]
