# Security Setup

This project uses **SonarQube** (code quality and SAST) and **Trivy** (vulnerability, secret, and misconfiguration scan).

## 1) SonarQube setup

### Prerequisites

- Docker and Docker Compose
- Node.js dependencies installed (`npm install`)

### Steps

1. Start SonarQube locally:
   ```bash
   docker compose up -d sonarqube
   ```
2. Open SonarQube at `http://localhost:9000` and generate a project token.
3. Update `sonar-project.properties` with your values:
   - `sonar.projectKey`
   - `sonar.projectName`
   - `sonar.host.url`
   - `sonar.token`
4. Run analysis:
   ```bash
   npx sonar-scanner
   ```

### Optional (containerized scanner)

```bash
docker compose --profile scan run --rm sonar-scanner
```

---

## 2) Trivy setup

### Prerequisites

- Trivy installed locally

### Steps

1. Use existing scan config in `trivy.yaml`.
2. Run the repository security scan:
   ```bash
   npm run security:scan
   ```
   This runs:
   ```bash
   trivy fs --severity CRITICAL,HIGH --exit-code 1 .
   ```
3. If needed, maintain ignore rules in `.trivyignore`.

### Direct command (with config file)

```bash
trivy fs --config trivy.yaml .
```

---

## 3) Recommended CI enforcement

- Fail pipeline when SonarQube quality gate fails.
- Fail pipeline when Trivy finds `CRITICAL` or `HIGH` issues.
- Never commit Sonar tokens or credentials in tracked files.
