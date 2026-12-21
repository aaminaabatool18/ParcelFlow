pipeline {
    agent any

    options {
        timestamps()
        disableConcurrentBuilds()
    }

    triggers {
        pollSCM('H/5 * * * *')
    }

    environment {
        DOCKERHUB_REPO = 'aaminaaabatool'
        K8S_NAMESPACE  = 'parcelflow'
    }

    stages {

        stage('Checkout') {
            steps {
                checkout scm
                echo 'ParcelFlow source code checked out.'
            }
        }

        stage('Install Dependencies') {
            steps {
                dir('backend') {
                    bat 'npm ci'
                }
            }
        }

        stage('Run Automated Tests') {
            steps {
                dir('backend') {
                    bat 'npm test'
                }
            }
        }

        stage('Build Backend Docker Image') {
            steps {
                bat 'docker build -t parcelflow-backend:%BUILD_NUMBER% ./backend'
            }
        }

        stage('Build Frontend Docker Image') {
            steps {
                bat 'docker build -t parcelflow-frontend:%BUILD_NUMBER% ./frontend'
            }
        }

        stage('Push Images to Docker Hub') {
            steps {
                withCredentials([usernamePassword(
                    credentialsId: 'dockerhub-parcelflow',
                    usernameVariable: 'DOCKERHUB_USER',
                    passwordVariable: 'DOCKERHUB_TOKEN'
                )]) {
                    bat '@echo %DOCKERHUB_TOKEN%| docker login -u %DOCKERHUB_USER% --password-stdin'

                    bat 'docker tag parcelflow-backend:%BUILD_NUMBER% %DOCKERHUB_USER%/parcelflow-backend:%BUILD_NUMBER%'
                    bat 'docker tag parcelflow-backend:%BUILD_NUMBER% %DOCKERHUB_USER%/parcelflow-backend:latest'
                    bat 'docker tag parcelflow-frontend:%BUILD_NUMBER% %DOCKERHUB_USER%/parcelflow-frontend:%BUILD_NUMBER%'
                    bat 'docker tag parcelflow-frontend:%BUILD_NUMBER% %DOCKERHUB_USER%/parcelflow-frontend:latest'

                    bat 'docker push %DOCKERHUB_USER%/parcelflow-backend:%BUILD_NUMBER%'
                    bat 'docker push %DOCKERHUB_USER%/parcelflow-backend:latest'
                    bat 'docker push %DOCKERHUB_USER%/parcelflow-frontend:%BUILD_NUMBER%'
                    bat 'docker push %DOCKERHUB_USER%/parcelflow-frontend:latest'
                }
            }
            post {
                always {
                    bat 'docker logout'
                }
            }
        }

        stage('Deploy to Kubernetes') {
            steps {
                withCredentials([file(credentialsId: 'aks-kubeconfig', variable: 'KUBECONFIG')]) {
                    bat 'kubectl set image deployment/backend backend=%DOCKERHUB_REPO%/parcelflow-backend:%BUILD_NUMBER% -n %K8S_NAMESPACE%'
                    bat 'kubectl set image deployment/frontend frontend=%DOCKERHUB_REPO%/parcelflow-frontend:%BUILD_NUMBER% -n %K8S_NAMESPACE%'
                    bat 'kubectl rollout status deployment/backend -n %K8S_NAMESPACE% --timeout=180s'
                    bat 'kubectl rollout status deployment/frontend -n %K8S_NAMESPACE% --timeout=180s'
                    bat 'kubectl get pods -n %K8S_NAMESPACE%'
                }
            }
            post {
                failure {
                    withCredentials([file(credentialsId: 'aks-kubeconfig', variable: 'KUBECONFIG')]) {
                        bat(returnStatus: true, script: 'kubectl rollout undo deployment/backend -n %K8S_NAMESPACE%')
                        bat(returnStatus: true, script: 'kubectl rollout undo deployment/frontend -n %K8S_NAMESPACE%')
                    }
                    echo 'Deployment failed, so the previous version was restored.'
                }
            }
        }
    }

    post {
        success {
            echo 'ParcelFlow was tested, published and deployed successfully!'
        }

        failure {
            echo 'Pipeline failed. Check the stage logs.'
        }
    }
}