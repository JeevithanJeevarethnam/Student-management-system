pipeline {
    agent any

    options {
        skipDefaultCheckout()
        disableConcurrentBuilds()
    }

    environment {
        COMPOSE_PROJECT_NAME = 'student-management-system'
        JWT_SECRET = credentials('student-jwt-secret')
    }

    stages {

        stage('Checkout') {
            steps {
                checkout scm
            }
        }

        stage('Check Environment') {
            steps {
                sh 'docker --version'
                sh 'docker compose version'
                sh 'docker info'
            }
        }

        stage('Validate Configuration') {
            steps {
                sh 'docker compose config -q'
            }
        }

        stage('Build Docker Images') {
            steps {
                sh 'docker compose build'
            }
        }
        stage('Push Images to Docker Hub') {
    steps {
        withCredentials([usernamePassword(
            credentialsId: 'docker-hub-creds',
            usernameVariable: 'DOCKER_USER',
            passwordVariable: 'DOCKER_TOKEN'
        )]) {
            sh '''
                set +x
                export DOCKER_CONFIG="$(mktemp -d)"
                trap 'rm -rf "$DOCKER_CONFIG"' EXIT

                printf '%s' "$DOCKER_TOKEN" | docker login \
                    -u "$DOCKER_USER" --password-stdin

                docker tag student-management-system-frontend:latest \
                    $DOCKER_USER/student-frontend:latest

                docker tag student-management-system-backend:latest \
                    $DOCKER_USER/student-backend:latest

                docker push $DOCKER_USER/student-frontend:latest
                docker push $DOCKER_USER/student-backend:latest

                docker logout
            '''
        }
    }
}

        stage('Deploy Application') {
            steps {
                sh 'docker compose up -d --no-build --wait --wait-timeout 180'
            }
        }

        stage('Health Check') {
            steps {
                sh '''
                    curl -fsS --max-time 10 http://localhost:5001/api/health
                    curl -fsS --max-time 10 http://localhost:5173/ > /dev/null
                    docker compose ps
                '''
            }
        }
    }

    post {
        success {
            echo 'Student Management System deployed successfully!'
        }

        failure {
            echo 'CI/CD pipeline failed. Check console output.'
        }
    }
}