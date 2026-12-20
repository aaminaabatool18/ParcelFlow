
pipeline {
    agent any

    options {
        timestamps()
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
