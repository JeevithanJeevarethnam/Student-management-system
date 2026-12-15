pipeline {
    agent any

    options {
        skipDefaultCheckout()
        disableConcurrentBuilds()
    }

    environment {
        JWT_SECRET = credentials('student-jwt-secret')
        DOCKERHUB_USER = 'jeevithanjeevarethnam'
        BACKEND_IMAGE = 'jeevithanjeevarethnam/student-backend:latest'
        FRONTEND_IMAGE = 'jeevithanjeevarethnam/student-frontend:latest'
        AZURE_VM_IP = '20.214.137.97'
    }

    stages {
        stage('Checkout') {
            steps {
                checkout scm
            }
        }

        stage('Check Environment') {
            steps {
                sh '''
                    docker --version
                    docker compose version
                    docker info
                '''
            }
        }

        stage('Validate Configuration') {
            steps {
                sh 'docker compose config -q'
            }
        }

        stage('Build Docker Images') {
            steps {
                sh '''
                    docker build -t "$BACKEND_IMAGE" ./backend
                    docker build -t "$FRONTEND_IMAGE" ./frontend
                '''
            }
        }

        stage('Push Images to Docker Hub') {
            steps {
                withCredentials([
                    usernamePassword(
                        credentialsId: 'dockerhub-credentials',
                        usernameVariable: 'DH_USER',
                        passwordVariable: 'DH_TOKEN'
                    )
                ]) {
                    sh '''
                        echo "$DH_TOKEN" | docker login \
                            -u "$DH_USER" --password-stdin

                        docker push "$BACKEND_IMAGE"
                        docker push "$FRONTEND_IMAGE"

                        docker logout
                    '''
                }
            }
        }

        stage('Deploy to Azure VM') {
            steps {
                withCredentials([
                    sshUserPrivateKey(
                        credentialsId: 'azure-ssh-key',
                        keyFileVariable: 'SSH_KEY',
                        usernameVariable: 'SSH_USER'
                    )
                ]) {
                    sh '''
                        ssh -i "$SSH_KEY" \
                            -o StrictHostKeyChecking=accept-new \
                            "$SSH_USER@$AZURE_VM_IP" 'bash -s' <<'REMOTE'

set -e

echo "Pulling latest Docker images..."
docker pull jeevithanjeevarethnam/student-backend:latest
docker pull jeevithanjeevarethnam/student-frontend:latest

echo "Checking Docker network..."
docker network inspect student-network >/dev/null 2>&1 || \
    docker network create student-network

echo "Removing old application containers..."
docker rm -f student-frontend student-backend 2>/dev/null || true

echo "Starting backend..."
docker run -d \
    --name student-backend \
    --network student-network \
    --network-alias backend \
    --restart unless-stopped \
    --env-file /opt/student-management/backend.env \
    -e NODE_ENV=production \
    -e PORT=5000 \
    -e MONGODB_URI=mongodb://mongodb:27017/student_management \
    -e CLIENT_URL=http://20.214.137.97 \
    jeevithanjeevarethnam/student-backend:latest

echo "Starting frontend..."
docker run -d \
    --name student-frontend \
    --network student-network \
    --restart unless-stopped \
    -p 80:80 \
    jeevithanjeevarethnam/student-frontend:latest

echo "Checking application health..."
for i in $(seq 1 30); do
    if curl -fsS http://127.0.0.1/api/health; then
        break
    fi
    if [ "$i" -eq 30 ]; then
        echo "Backend health check failed!"
        docker logs student-backend
        exit 1
    fi
    sleep 5
done

curl -fsS http://127.0.0.1/ >/dev/null

echo "Deployment successful!"
docker ps

REMOTE
                    '''
                }
            }
        }

        stage('Final Health Check') {
            steps {
                echo 'Azure deployment completed. Application URL: http://20.214.137.97'
            }
        }
    }

    post {
        success {
            echo 'Student Management System CI/CD pipeline completed successfully!'
        }
        failure {
            echo 'CI/CD pipeline failed. Check the Jenkins console output.'
        }
    }
}
