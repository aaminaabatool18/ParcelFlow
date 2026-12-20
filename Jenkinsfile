pipeline {
    agent any

    options {
        timestamps()
        disableConcurrentBuilds()
    }

    triggers {
        pollSCM('H/5 * * * *')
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
    }

    post {
        success {
            echo 'ParcelFlow pipeline completed successfully!'
        }

        failure {
            echo 'Pipeline failed. Check the stage logs.'
        }
    }
}