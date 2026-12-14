pipeline {
    agent any

    options {
        skipDefaultCheckout()
        disableConcurrentBuilds()
    }

    environment {
        AZURE_VM_IP = '20.214.137.97'
        BACKEND_IMAGE = 'jeevithanjeevarethnam/student-backend:latest'
        FRONTEND_IMAGE = 'jeevithanjeevarethnam/student-frontend:latest'
    }

    stages {

        stage('Checkout') {
            steps {
                checkout scm
                echo 'GitHub source code checked out successfully.'
            }
        }

        stage('Check SSH Connection') {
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
                            "$SSH_USER@$AZURE_VM_IP" \
                            "echo Azure VM connection successful"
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

echo "Pulling latest images..."

docker pull jeevithanjeevarethnam/student-backend:latest
docker pull jeevithanjeevarethnam/student-frontend:latest

echo "Checking Docker network..."

docker network inspect student-network >/dev/null 2>&1 || \
    docker network create student-network

echo "Checking MongoDB container..."

docker ps --filter name=student-mongodb --format '{{.Names}}' | grep -q student-mongodb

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
        echo "Health check failed!"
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
                echo 'Azure deployment completed successfully!'
                echo 'Application URL: http://20.214.137.97'
            }
        }
    }

    post {
        success {
            echo 'Student Management System CD pipeline completed successfully!'
        }

        failure {
            echo 'Deployment failed. Check Console Output.'
        }
    }
}
