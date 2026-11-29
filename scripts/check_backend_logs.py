import urllib.request
import json
import ssl
import sys
import os

API_KEY = sys.argv[1] if len(sys.argv) > 1 else os.getenv("RENDER_API_KEY", "")
if not API_KEY:
    print("Usage: py scripts/check_backend_logs.py <RENDER_API_KEY>")
    sys.exit(0)

HEADERS = {
    "Authorization": f"Bearer {API_KEY}",
    "Accept": "application/json"
}
ctx = ssl.create_default_context()
service_id = "srv-dc60r3ff3r2c738i9ko0"

try:
    req = urllib.request.Request(f"https://api.render.com/v1/services/{service_id}/deploys?limit=5", headers=HEADERS)
    with urllib.request.urlopen(req, context=ctx) as r:
        deploys = json.loads(r.read().decode())
        print("Backend Deploys:")
        for item in deploys:
            d = item.get("deploy", item)
            print(f"  Deploy {d.get('id')}: status={d.get('status')}, created={d.get('createdAt')}, finished={d.get('finishedAt')}")
except Exception as e:
    print(f"Error fetching deploys: {e}")
