"""
Automated Render Deployment Script for ChatMee
Provisions both backend (Docker Web Service) and frontend (Static Site) via Render REST API.
"""
import sys
import os
import json
import time
import urllib.request
import urllib.error

RENDER_API_BASE = "https://api.render.com/v1"

def api_request(endpoint, api_key, method="GET", data=None):
    url = f"{RENDER_API_BASE}{endpoint}"
    headers = {
        "Authorization": f"Bearer {api_key}",
        "Accept": "application/json",
        "Content-Type": "application/json"
    }
    encoded_data = json.dumps(data).encode("utf-8") if data else None
    req = urllib.request.Request(url, data=encoded_data, headers=headers, method=method)
    try:
        with urllib.request.urlopen(req) as resp:
            content = resp.read().decode("utf-8")
            return json.loads(content) if content else {}
    except urllib.error.HTTPError as e:
        err_msg = e.read().decode("utf-8")
        print(f"[Render API Error {e.code}]: {err_msg}")
        return None

def load_env_file():
    env_vars = {}
    if os.path.exists(".env"):
        with open(".env", "r", encoding="utf-8") as f:
            for line in f:
                line = line.strip()
                if line and not line.startswith("#") and "=" in line:
                    k, v = line.split("=", 1)
                    env_vars[k.strip()] = v.strip().strip('"').strip("'")
    return env_vars

def main():
    if len(sys.argv) < 2:
        print("Usage: py scripts/deploy_render.py <RENDER_API_KEY>")
        sys.exit(1)

    api_key = sys.argv[1].strip()
    print("Connecting to Render API...")
    owners = api_request("/owners", api_key)
    if not owners:
        print("Error: Could not authenticate with Render API. Please check your API key.")
        sys.exit(1)

    owner = owners[0].get("owner", {})
    owner_id = owner.get("id")
    owner_name = owner.get("name") or owner.get("email")
    print(f"Authenticated as: {owner_name} (Owner ID: {owner_id})")

    local_env = load_env_file()
    mongo_uri = local_env.get("SPRING_DATA_MONGODB_URI", "")
    aws_key = local_env.get("AWS_ACCESS_KEY_ID", "AKIAIOSFODNN7EXAMPLE")
    aws_secret = local_env.get("AWS_SECRET_ACCESS_KEY", "wJalrXUtnFEMI/K7MDENG/bPxRfiCYEXAMPLEKEY")
    user_pool_id = local_env.get("COGNITO_USER_POOL_ID", "ap-south-1_J6uy2AyQf")
    client_id = local_env.get("COGNITO_CLIENT_ID", "11doh0aqsfe47cfmkn4h2ctgq0")
    s3_bucket = local_env.get("AWS_S3_BUCKET_NAME", "chatmee-attachments-2026")
    region = local_env.get("AWS_REGION", "ap-south-1")

    repo_url = "https://github.com/KunchamSiva125/CLOUD-NATIVE-REALTIME-AI-CHAT-APPLICATION-WITH-GRAFANA"
    
    # 1. Check existing services
    print("Checking existing services on Render...")
    services = api_request(f"/services?limit=50", api_key)
    existing = {}
    if services:
        for s in services:
            svc = s.get("service", {})
            existing[svc.get("name")] = svc

    backend_svc = existing.get("chatmee-backend")
    if not backend_svc:
        print("\nDeploying 'chatmee-backend' (Docker Web Service)...")
        backend_payload = {
            "type": "web_service",
            "name": "chatmee-backend",
            "ownerId": owner_id,
            "repo": repo_url,
            "branch": "main",
            "autoDeploy": "yes",
            "serviceDetails": {
                "env": "docker",
                "dockerContext": "./backend",
                "dockerfilePath": "./backend/Dockerfile",
                "plan": "free",
                "region": "oregon",
                "envVars": [
                    {"key": "PORT", "value": "8080"},
                    {"key": "SERVER_PORT", "value": "8080"},
                    {"key": "SPRING_PROFILES_ACTIVE", "value": "prod"},
                    {"key": "SPRING_DATA_MONGODB_URI", "value": mongo_uri},
                    {"key": "JWT_SECRET", "value": "chatmee-super-secure-production-jwt-token-2026-key!"},
                    {"key": "AWS_REGION", "value": region},
                    {"key": "AWS_S3_BUCKET_NAME", "value": s3_bucket},
                    {"key": "AWS_ACCESS_KEY_ID", "value": aws_key},
                    {"key": "AWS_SECRET_ACCESS_KEY", "value": aws_secret},
                    {"key": "USE_LOCAL_STORAGE_FALLBACK", "value": "false"},
                    {"key": "COGNITO_ENABLED", "value": "true"},
                    {"key": "COGNITO_USER_POOL_ID", "value": user_pool_id},
                    {"key": "COGNITO_CLIENT_ID", "value": client_id}
                ]
            }
        }
        res = api_request("/services", api_key, method="POST", data=backend_payload)
        if res:
            backend_svc = res.get("service", res)
            print("Successfully queued 'chatmee-backend' deployment!")
        else:
            print("Failed to create 'chatmee-backend'.")
    else:
        print(f"Service 'chatmee-backend' already exists.")

    backend_url = backend_svc.get("serviceDetails", {}).get("url") if backend_svc else None
    if not backend_url and backend_svc:
        backend_url = f"https://{backend_svc.get('slug')}.onrender.com"
    print(f"Backend Public URL: {backend_url}")

    # 2. Deploy Frontend Static Site
    frontend_svc = existing.get("chatmee-frontend")
    if not frontend_svc:
        print("\nDeploying 'chatmee-frontend' (Static Site)...")
        frontend_payload = {
            "type": "static_site",
            "name": "chatmee-frontend",
            "ownerId": owner_id,
            "repo": repo_url,
            "branch": "main",
            "autoDeploy": "yes",
            "serviceDetails": {
                "buildCommand": "cd frontend && npm install && npm run build",
                "publishPath": "./frontend/dist",
                "routes": [
                    {
                        "type": "rewrite",
                        "source": "/*",
                        "destination": "/index.html"
                    }
                ],
                "envVars": [
                    {"key": "VITE_API_BASE_URL", "value": backend_url},
                    {"key": "VITE_WS_BASE_URL", "value": backend_url}
                ]
            }
        }
        res_fe = api_request("/services", api_key, method="POST", data=frontend_payload)
        if res_fe:
            frontend_svc = res_fe.get("service", res_fe)
            print("Successfully queued 'chatmee-frontend' deployment!")
        else:
            print("Failed to create 'chatmee-frontend'.")
    else:
        print(f"Service 'chatmee-frontend' already exists.")

    frontend_url = frontend_svc.get("serviceDetails", {}).get("url") if frontend_svc else None
    if not frontend_url and frontend_svc:
        frontend_url = f"https://{frontend_svc.get('slug')}.onrender.com"

    print("\n" + "="*60)
    print("DEPLOYMENT DETAILS:")
    print(f"Frontend Live URL: {frontend_url}")
    print(f"Backend Live URL:  {backend_url}")
    print("="*60)

if __name__ == "__main__":
    main()
