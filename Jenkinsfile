def updateGitHubStatus(String state) {
    withCredentials([string(
        credentialsId: 'github-ci-token',
        variable: 'GITHUB_TOKEN'
    )]) {
        withEnv(["CI_STATE=${state}"]) {
            sh '''
                set +x

                COMMIT_SHA=$(git rev-parse HEAD)

                curl --fail --silent --show-error \
                    -X POST \
                    -H "Authorization: Bearer $GITHUB_TOKEN" \
                    -H "Accept: application/vnd.github+json" \
                    -H "Content-Type: application/json" \
                    "https://api.github.com/repos/JeevithanJeevarethnam/Student-management-system/statuses/$COMMIT_SHA" \
                    -d "{\\"state\\":\\"$CI_STATE\\",\\"context\\":\\"jenkins/ci\\",\\"description\\":\\"Jenkins CI build: $CI_STATE\\"}" \
                    -o /dev/null
            '''
        }
    }
}
pipeline {
    agent any

    options {
        skipDefaultCheckout()
        disableConcurrentBuilds()
    }

    environment {
    PATH = "/Users/rajjeevi/.docker/bin:/Users/rajjeevi/Desktop/Docker.app/Contents/Resources/bin:/opt/homebrew/bin:/usr/local/bin:/usr/bin:/bin:/usr/sbin:/sbin"
}

    stage('Checkout') {
    steps {
        checkout scm

        script {
            updateGitHubStatus('pending')
        }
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
                    credentialsId: 'Student-jwt-secret',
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
        script {
            updateGitHubStatus('success')
        }

        echo 'CI build and Docker Hub publishing successful!'
    }

    failure {
        script {
            if (env.GIT_COMMIT) {
                updateGitHubStatus('failure')
            }
        }

        echo 'Pipeline failed. Check console output.'
    }

    aborted {
        script {
            if (env.GIT_COMMIT) {
                updateGitHubStatus('error')
            }
        }
    }
}