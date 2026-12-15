pipeline {
    agent any
        tools {
        nodejs 'Node20'
    }

    environment {
        NODE_HOME = tool('Node20')
        PATH = "${NODE_HOME}/bin:/opt/homebrew/bin:/opt/homebrew/sbin:/Users/rajjeevi/.docker/bin:/Users/rajjeevi/Desktop/Docker.app/Contents/Resources/bin:/usr/local/bin:/usr/bin:/bin:/usr/sbin:/sbin"
    }
    options { skipDefaultCheckout(); disableConcurrentBuilds(); timestamps() }
    stages {
        stage('Checkout') {
            steps {
                checkout scm
                script { env.IMAGE_TAG = sh(script: 'git rev-parse --verify HEAD', returnStdout: true).trim() }
            }
        }
        stage('Check Environment') {
    steps {
        sh '''
            set -eu

            echo "Checking Node.js installation"
            which node
            node --version

            node -e 'if (Number(process.versions.node.split(".")[0]) !== 20) process.exit(1)'

            which npm
            npm --version

            docker version
            docker compose version
            docker buildx version
            docker buildx inspect --bootstrap
        '''
    }
}
        stage('Install Dependencies') {
            steps {
                dir('backend') { sh 'npm ci' }
                dir('frontend') { sh 'npm ci' }
            }
        }
        stage('Backend Tests') {
            steps {
                sh '''
                    set -eu
                    test_container="sms-ci-${BUILD_NUMBER}-$$"
                    trap 'docker rm -f "$test_container" >/dev/null 2>&1 || true' EXIT
                    docker run -d --name "$test_container" -p 127.0.0.1::27017 mongo:7 --replSet rs0 --bind_ip_all >/dev/null
                    for attempt in $(seq 1 60); do
                      if docker exec "$test_container" mongosh --quiet --eval 'db.adminCommand({ping:1}).ok' 2>/dev/null | grep -q 1; then break; fi
                      if [ "$attempt" -eq 60 ]; then exit 1; fi
                      sleep 2
                    done
                    docker exec "$test_container" mongosh --quiet --eval 'rs.initiate({_id:"rs0",members:[{_id:0,host:"127.0.0.1:27017"}]})'
                    for attempt in $(seq 1 60); do
                      if docker exec "$test_container" mongosh --quiet --eval 'db.hello().isWritablePrimary' 2>/dev/null | grep -q true; then break; fi
                      if [ "$attempt" -eq 60 ]; then exit 1; fi
                      sleep 2
                    done
                    TEST_MONGO_PORT=$(docker port "$test_container" 27017/tcp | sed -n 's/.*://p' | head -n 1)
                    export TEST_MONGO_PORT
                    test -n "$TEST_MONGO_PORT"
                    npm --prefix backend test
                '''
            }
        }
        stage('Security Checks') {
            steps {
                dir('backend') { sh 'npm audit --omit=dev --audit-level=moderate' }
                dir('frontend') { sh 'npm audit --omit=dev --audit-level=moderate' }
            }
        }
        stage('Frontend Build') { steps { dir('frontend') { sh 'npm run build' } } }
        stage('Validate Docker Configuration') {
            steps {
                withCredentials([string(credentialsId: 'Student-jwt-secret', variable: 'JWT_SECRET')]) {
                    sh '''
                        set +x
                        docker compose config -q
                        DOCKER_IMAGE_NAMESPACE=ci IMAGE_TAG="$IMAGE_TAG" CLIENT_URL=http://localhost:5173 MONGO_INITDB_ROOT_USERNAME=ci MONGO_INITDB_ROOT_PASSWORD=ci-placeholder MONGODB_URI='mongodb://ci:ci-placeholder@mongodb:27017/student_management?authSource=admin' docker compose -f docker-compose.prod.yml config -q
                    '''
                }
            }
        }
        stage('Build Docker Images') {
            steps {
                sh '''
                    set -eu
                    docker buildx build --platform linux/amd64,linux/arm64 --output type=cacheonly ./backend
                    docker buildx build --platform linux/amd64,linux/arm64 --output type=cacheonly ./frontend
                '''
            }
        }
        stage('Push Docker Images') {
    steps {
        withCredentials([usernamePassword(
            credentialsId: 'docker-hub-creds',
            usernameVariable: 'DOCKER_USER',
            passwordVariable: 'DOCKER_TOKEN'
        )]) {
            sh '''
                set +x
                set -eu
                umask 077

                ORIGINAL_CONFIG="${DOCKER_CONFIG:-$HOME/.docker}"
                export DOCKER_CONTEXT="$(docker context show)"

                export DOCKER_CONFIG="$(mktemp -d)"
                trap 'rm -rf "$DOCKER_CONFIG"' EXIT

                ln -s "$ORIGINAL_CONFIG/cli-plugins" "$DOCKER_CONFIG/cli-plugins"
                ln -s "$ORIGINAL_CONFIG/contexts" "$DOCKER_CONFIG/contexts"

                node -e '
                    const fs = require("fs");
                    const auth = Buffer.from(
                        process.env.DOCKER_USER + ":" +
                        process.env.DOCKER_TOKEN
                    ).toString("base64");

                    fs.writeFileSync(
                        process.env.DOCKER_CONFIG + "/config.json",
                        JSON.stringify({
                            auths: {
                                "https://index.docker.io/v1/": { auth }
                            }
                        }),
                        { mode: 0o600 }
                    );
                '

                docker buildx version
                docker buildx inspect --bootstrap

                docker buildx build \
                    --platform linux/amd64,linux/arm64 \
                    -t "$DOCKER_USER/student-backend:$IMAGE_TAG" \
                    --push ./backend

                docker buildx build \
                    --platform linux/amd64,linux/arm64 \
                    -t "$DOCKER_USER/student-frontend:$IMAGE_TAG" \
                    --push ./frontend

                docker buildx imagetools inspect \
                    "$DOCKER_USER/student-backend:$IMAGE_TAG"

                docker buildx imagetools inspect \
                    "$DOCKER_USER/student-frontend:$IMAGE_TAG"
            '''
        }
    }
}
        stage('Deployment and Smoke Tests') {
            steps { echo 'Deployment disabled: configure an approved deployment target, credentials, replica-set MongoDB, and an explicit deployment workflow before enabling this stage.' }
        }
    }
    post {
        success { echo "CI complete; images published with commit tag ${env.IMAGE_TAG}. Deployment was not performed." }
        failure { echo 'Pipeline failed; later stages were skipped.' }
    }
}
