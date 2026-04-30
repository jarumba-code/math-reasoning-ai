# Docker Deployment Guide

This application is fully containerized for cross-platform compatibility. It works on Linux, macOS, Windows, and any cloud platform that supports Docker.

## Prerequisites

- Docker Desktop (https://www.docker.com/products/docker-desktop)
- Docker Compose (included with Docker Desktop)
- Git

## Quick Start

### 1. Clone the Repository
```bash
git clone <repository-url>
cd math_reasoning_web
```

### 2. Configure Environment Variables

Create a `.env` file in the project root:

```bash
cp .env.example .env
```

Edit `.env` with your configuration:
```env
DATABASE_URL=mysql://app:password@db:3306/math_reasoning
JWT_SECRET=your-secret-key-change-in-production
VITE_APP_ID=your-app-id
BUILT_IN_FORGE_API_KEY=your-api-key
# ... other variables
```

### 3. Build and Run with Docker Compose

```bash
# Build the Docker image
docker-compose build

# Start the application (runs in background)
docker-compose up -d

# View logs
docker-compose logs -f app

# Stop the application
docker-compose down
```

### 4. Access the Application

- **Web UI**: http://localhost:3000
- **Database**: localhost:3306 (MySQL)

## Docker Commands

### View Running Containers
```bash
docker-compose ps
```

### View Application Logs
```bash
docker-compose logs app
docker-compose logs db
```

### Execute Commands in Container
```bash
# Run database migrations
docker-compose exec app pnpm db:push

# Run tests
docker-compose exec app pnpm test

# Access shell
docker-compose exec app sh
```

### Rebuild After Code Changes
```bash
docker-compose build --no-cache
docker-compose up -d
```

### Clean Up
```bash
# Stop and remove containers
docker-compose down

# Remove volumes (WARNING: deletes database)
docker-compose down -v

# Remove all Docker resources
docker system prune -a
```

## Production Deployment

### Using Docker Registry

#### Build and Push to Docker Hub
```bash
# Build image
docker build -t yourusername/math-reasoning-agent:latest .

# Push to registry
docker push yourusername/math-reasoning-agent:latest
```

#### Deploy on Cloud Platforms

**AWS ECS:**
```bash
# Create ECR repository
aws ecr create-repository --repository-name math-reasoning-agent

# Push image
docker tag yourusername/math-reasoning-agent:latest <aws-account>.dkr.ecr.<region>.amazonaws.com/math-reasoning-agent:latest
docker push <aws-account>.dkr.ecr.<region>.amazonaws.com/math-reasoning-agent:latest
```

**Google Cloud Run:**
```bash
# Build and push
gcloud builds submit --tag gcr.io/PROJECT_ID/math-reasoning-agent

# Deploy
gcloud run deploy math-reasoning-agent --image gcr.io/PROJECT_ID/math-reasoning-agent
```

**Azure Container Instances:**
```bash
# Build and push
az acr build --registry <registry-name> --image math-reasoning-agent:latest .

# Deploy
az container create --resource-group <group> --name math-reasoning-agent --image <registry>.azurecr.io/math-reasoning-agent:latest
```

### Using Docker Swarm

```bash
# Initialize swarm
docker swarm init

# Deploy stack
docker stack deploy -c docker-compose.yml math-reasoning
```

### Using Kubernetes

```bash
# Create namespace
kubectl create namespace math-reasoning

# Create secrets
kubectl create secret generic app-secrets \
  --from-literal=database-url=mysql://... \
  --from-literal=jwt-secret=... \
  -n math-reasoning

# Deploy using kubectl
kubectl apply -f k8s-deployment.yaml -n math-reasoning
```

## Environment Variables

| Variable | Description | Required |
|----------|-------------|----------|
| `DATABASE_URL` | MySQL connection string | Yes |
| `JWT_SECRET` | Session signing secret | Yes |
| `VITE_APP_ID` | Manus OAuth app ID | Yes |
| `BUILT_IN_FORGE_API_KEY` | LLM API key | Yes |
| `NODE_ENV` | production/development | No (default: production) |

## Health Checks

The container includes built-in health checks:

```bash
# Manual health check
curl http://localhost:3000/health

# Docker health status
docker-compose ps
```

## Troubleshooting

### Container Won't Start
```bash
# Check logs
docker-compose logs app

# Verify environment variables
docker-compose config

# Check port conflicts
lsof -i :3000
```

### Database Connection Issues
```bash
# Test database connection
docker-compose exec app mysql -h db -u app -p math_reasoning -e "SELECT 1;"

# Check database logs
docker-compose logs db
```

### Out of Memory
```bash
# Increase Docker memory limit
# Docker Desktop → Preferences → Resources → Memory

# Or in docker-compose.yml add:
# deploy:
#   resources:
#     limits:
#       memory: 2G
```

### Persistent Data Loss
```bash
# Ensure volumes are properly configured
docker volume ls

# Backup database before cleanup
docker-compose exec db mysqldump -u root -p math_reasoning > backup.sql
```

## Performance Optimization

### Multi-stage Build
The Dockerfile uses multi-stage builds to minimize image size (~200MB vs 1GB+).

### Alpine Linux
Uses Alpine Linux for smaller footprint and faster startup.

### Non-root User
Application runs as non-root user for security.

### Health Checks
Automatic health monitoring and restart on failure.

## Security Best Practices

1. **Change Default Secrets**
   - Always change `JWT_SECRET` in production
   - Use strong, random values

2. **Environment Variables**
   - Never commit `.env` files
   - Use Docker secrets for sensitive data

3. **Network Isolation**
   - Use custom networks in docker-compose
   - Restrict port exposure

4. **Regular Updates**
   - Keep base images updated
   - Monitor security advisories

## Support

For issues or questions:
1. Check logs: `docker-compose logs app`
2. Review this guide
3. Check application documentation
4. Submit issue with logs and environment details
