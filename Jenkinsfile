pipeline {
    agent any

    options {
        skipDefaultCheckout()
        disableConcurrentBuilds()
    }

    environment {
    PATH = "/Users/rajjeevi/.docker/bin:/Users/rajjeevi/Desktop/Docker.app/Contents/Resources/bin:/opt/homebrew/bin:/usr/local/bin:/usr/bin:/bin:/usr/sbin:/sbin"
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
                sh 'docker buildx version'
            }
        }

        stage('Validate Configuration') {
            steps {
                withCredentials([string(
                    credentialsId: 'student-jwt-secret',
                    variable: 'JWT_SECRET'
                )]) {
                    sh 'docker compose config -q'
                }
            }
        }

        stage('Build and Push Docker Images') {
            steps {
                withCredentials([usernamePassword(
                    credentialsId: 'docker-hub-creds',
                    usernameVariable: 'DOCKER_USER',
                    passwordVariable: 'DOCKER_TOKEN'
                )]) {
                    sh '''
                        set +x

                        printf '%s' "$DOCKER_TOKEN" | docker login \
                            -u "$DOCKER_USER" --password-stdin

                        trap 'docker logout' EXIT

                        docker buildx build \
                            --builder student-builder \
                            --platform linux/amd64,linux/arm64 \
                            -t "$DOCKER_USER/student-frontend:latest" \
                            --push ./frontend

                        docker buildx build \
                            --builder student-builder \
                            --platform linux/amd64,linux/arm64 \
                            -t "$DOCKER_USER/student-backend:latest" \
                            --push ./backend

                        docker buildx imagetools inspect \
                            "$DOCKER_USER/student-frontend:latest"

                        docker buildx imagetools inspect \
                            "$DOCKER_USER/student-backend:latest"
                    '''
                }
            }
        }
    }

    post {
        success {
            echo 'CI build and Docker Hub publishing successful!'
        }

        failure {
            echo 'Pipeline failed. Check console output.'
        }
    }
}