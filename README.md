# ParcelFlow

A parcel tracking website built for CSC418 DevOps for Cloud Computing.

## Features
- Register a parcel and get a tracking number
- Search for a parcel
- Update its status and location
- View its tracking history
- View delivery statistics

## Built with
HTML, CSS, JavaScript, Nginx, Node.js, Express, MongoDB, Docker, Jenkins, Docker Hub, Azure Kubernetes Service

## Run it on your PC
1. Copy `.env.example` to `.env` and set your own values.
2. Run `docker compose up -d --build`
3. Open http://localhost:8080/login.html

## How changes are delivered
1. A change is pushed to a branch and merged into `main` with a pull request.
2. Jenkins checks GitHub every 5 minutes and runs the 12 automated tests.
3. If the tests pass, Jenkins builds both images and pushes them to Docker Hub.
4. The new version is rolled out to Kubernetes on Azure.

## Live site
http://4.247.214.112/login.html

## Team
- Aamina Batool (FA23-BCS-030): frontend, tests, Docker, Jenkins, Azure and Kubernetes
- Haroon Abdullah (FA23-BCS-025): backend API, login and database