import urllib.request
import json
import ssl
import sys
import os

API_KEY = sys.argv[1] if len(sys.argv) > 1 else os.getenv("RENDER_API_KEY", "")
if not API_KEY:
    print("Usage: py scripts/check_render_status.py <RENDER_API_KEY>")
    sys.exit(0)

HEADERS = {
    "Authorization": f"Bearer {API_KEY}",
    "Accept": "application/json"
}
ctx = ssl.create_default_context()

def get_services():
    req = urllib.request.Request("https://api.render.com/v1/services?limit=20", headers=HEADERS)
    with urllib.request.urlopen(req, context=ctx) as r:
        return json.loads(r.read().decode())

def get_latest_deploy(service_id):
    req = urllib.request.Request(f"https://api.render.com/v1/services/{service_id}/deploys?limit=1", headers=HEADERS)
    with urllib.request.urlopen(req, context=ctx) as r:
        deploys = json.loads(r.read().decode())
        if deploys:
            return deploys[0].get("deploy", {})
        return {}

def main():
    try:
        services = get_services()
        for item in services:
            svc = item.get("service", {})
            name = svc.get("name")
            if name in ["chatmee-frontend", "chatmee-backend"]:
                s_id = svc.get("id")
                url = svc.get("serviceDetails", {}).get("url") or f"https://{name}.onrender.com"
                dash_type = "static" if svc.get("type") == "static_site" else "web"
                dash_url = f"https://dashboard.render.com/{dash_type}/{s_id}"
                dep = get_latest_deploy(s_id)
                print(f"\nService: {name}")
                print(f"  ID: {s_id}")
                print(f"  Public URL: {url}")
                print(f"  Dashboard:  {dash_url}")
                print(f"  Deploy Status: {dep.get('status')} (Trigger: {dep.get('trigger')})")
                print(f"  Created At:    {dep.get('createdAt')}")
    except Exception as e:
        print(f"Error checking Render status: {e}")

if __name__ == "__main__":
    main()
