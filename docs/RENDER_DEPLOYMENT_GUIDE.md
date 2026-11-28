# ChatMee — Render.com Deployment & PWA Mobile/Desktop Installation Guide

This guide details how to deploy **ChatMee** (both Spring Boot backend and React Vite PWA frontend) on **Render.com**, and how the dual **Mobile PWA & Desktop Web Application** functions with the automatic install prompt.

---

## 1. Dual Web & Mobile PWA Installation Feature

When any user opens the website on **either a smartphone (Android / iOS) or a desktop computer (Chrome / Edge / Safari)**, ChatMee presents an install prompt:

### Prompt Experience
- **Question:** *"Do you want to install the application?"*
- **Option 1: "Download / Install Application"**
  - **On Android & Chrome/Edge Desktop:** Automatically triggers the native browser installation prompt. The application is added directly to the user's home screen or desktop taskbar/applications menu with zero app store downloads.
  - **On iOS (Safari):** Displays intuitive 3-step visual instructions:
    1. Tap the **Share** button (⎋) at the bottom of Safari.
    2. Tap **"Add to Home Screen"** (⊞).
    3. Tap **"Add"**.
- **Option 2: "Continue as Web"**
  - Instantly dismisses the prompt and allows the user to browse seamlessly in the regular web browser tab.

---

## 2. Deploying on Render.com (Step-by-Step)

Render provides free hosting for both Docker web services (backend) and static sites (frontend).

### Prerequisites
1. A free account on [Render.com](https://render.com).
2. Your project pushed to a GitHub or GitLab repository.
3. A free [MongoDB Atlas](https://www.mongodb.com/cloud/atlas) cluster connection string.

---

### Method A: One-Click Render Blueprint (Recommended)

ChatMee includes a pre-configured `render.yaml` file in the root directory.

1. Log in to [Render Dashboard](https://dashboard.render.com).
2. Click **New +** in the top right and select **Blueprint**.
3. Connect your GitHub repository containing the ChatMee source code.
4. Render will automatically detect `render.yaml` and configure two services:
   - `chatmee-backend` (Docker Web Service)
   - `chatmee-frontend` (Static Site with SPA rewrites)
5. Under Environment Variables for `chatmee-backend`, enter:
   - `SPRING_DATA_MONGODB_URI`: Your MongoDB Atlas URI (e.g. `mongodb+srv://admin:password@cluster.mongodb.net/chatmee?retryWrites=true&w=majority`)
   - `AWS_ACCESS_KEY_ID`: Your AWS access key
   - `AWS_SECRET_ACCESS_KEY`: Your AWS secret key
6. Click **Apply**. Render will build and deploy both services!

---

### Method B: Manual Dashboard Setup (Step-by-Step)

If you prefer to configure the services manually on the Render dashboard:

#### Step 1: Deploy the Backend Web Service
1. In Render Dashboard, click **New +** -> **Web Service**.
2. Select your GitHub repository.
3. Configure the following fields:
   - **Name:** `chatmee-backend`
   - **Region:** `Singapore` (or closest to you)
   - **Branch:** `main` (or your active branch)
   - **Root Directory:** leave blank or `./backend`
   - **Runtime:** `Docker`
   - **Dockerfile Path:** `./backend/Dockerfile`
   - **Docker Context:** `./backend`
   - **Instance Type:** `Free`
4. Add the following **Environment Variables**:
   | Key | Value | Description |
   | :--- | :--- | :--- |
   | `PORT` | `8080` | Render port binding |
   | `SPRING_PROFILES_ACTIVE` | `prod` | Production Spring profile |
   | `SPRING_DATA_MONGODB_URI` | `mongodb+srv://<user>:<password>@cluster.mongodb.net/chatmee` | MongoDB Atlas URI |
   | `JWT_SECRET` | `chatmee-super-secure-production-jwt-key-256-bits-long-2026!` | 256-bit JWT secret |
   | `AWS_REGION` | `ap-south-1` | AWS Region |
   | `AWS_S3_BUCKET_NAME` | `chatmee-attachments-2026` | S3 bucket name |
   | `AWS_ACCESS_KEY_ID` | `YOUR_AWS_ACCESS_KEY` | IAM access key |
   | `AWS_SECRET_ACCESS_KEY` | `YOUR_AWS_SECRET_KEY` | IAM secret key |
   | `COGNITO_ENABLED` | `true` | Enables Cognito auth |
   | `COGNITO_USER_POOL_ID` | `ap-south-1_J6uy2AyQf` | Cognito pool ID |
   | `COGNITO_CLIENT_ID` | `11doh0aqsfe47cfmkn4h2ctgq0` | Cognito client ID |
5. Click **Create Web Service**. Wait for the build to succeed.
6. Note down your backend URL (e.g., `https://chatmee-backend.onrender.com`).

---

#### Step 2: Deploy the Frontend Static Site (100% Free)
1. In Render Dashboard, click **New +** -> **Static Site**.
2. Select your GitHub repository.
3. Configure the following fields:
   - **Name:** `chatmee-frontend`
   - **Branch:** `main`
   - **Root Directory:** `./frontend`
   - **Build Command:** `npm install && npm run build`
   - **Publish Directory:** `./frontend/dist`
4. Add **Environment Variables**:
   | Key | Value |
   | :--- | :--- |
   | `VITE_API_BASE_URL` | `https://chatmee-backend.onrender.com` |
   | `VITE_WS_BASE_URL` | `https://chatmee-backend.onrender.com` |
5. Set up **SPA Rewrite Rule** (Essential for client-side navigation):
   - In your static site settings, go to **Redirects/Rewrites**.
   - Add rule:
     - **Type:** `Rewrite`
     - **Source:** `/*`
     - **Destination:** `/index.html`
6. Click **Create Static Site**.

---

## 3. Testing the Live App on Mobile & Desktop

1. Open your live frontend URL (e.g. `https://chatmee-frontend.onrender.com`) on your phone or desktop browser.
2. The installation dialog will pop up:
   - Tap **"Download / Install Application"** -> The app installs to your home screen or desktop window.
   - Tap **"Continue as Web"** -> The dialog dismisses and you can use ChatMee in your browser tab.
3. Real-time messaging, WebRTC calling, and PWA offline capabilities will be active!
