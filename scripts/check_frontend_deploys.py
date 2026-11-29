import urllib.request
import json
import ssl
import sys
import os

API_KEY = sys.argv[1] if len(sys.argv) > 1 else os.getenv("RENDER_API_KEY", "")
if not API_KEY:
    print("Usage: py scripts/check_frontend_deploys.py <RENDER_API_KEY>")
    sys.exit(0)

ctx = ssl.create_default_context()
req = urllib.request.Request(
    'https://api.render.com/v1/services/srv-dc60r415efls73a3uiig/deploys?limit=5',
    headers={'Authorization': f'Bearer {API_KEY}'}
)
with urllib.request.urlopen(req, context=ctx) as r:
    deploys = json.loads(r.read())
    for d in deploys:
        dep = d.get('deploy', d)
        print(f"Deploy {dep['id']}: status={dep['status']}, created={dep.get('createdAt')}, finished={dep.get('finishedAt')}")
