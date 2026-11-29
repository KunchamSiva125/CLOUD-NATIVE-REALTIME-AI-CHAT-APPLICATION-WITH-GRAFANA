import urllib.request
import json
import ssl
import sys
import os

API_KEY = sys.argv[1] if len(sys.argv) > 1 else os.getenv("RENDER_API_KEY", "")
if not API_KEY:
    print("Usage: py scripts/check_env_vars.py <RENDER_API_KEY>")
    sys.exit(0)

ctx = ssl.create_default_context()

for s_id, s_name in [("srv-dc60r3ff3r2c738i9ko0", "BACKEND"), ("srv-dc60r415efls73a3uiig", "FRONTEND")]:
    print(f"\n--- {s_name} ({s_id}) ---")
    req = urllib.request.Request(
        f"https://api.render.com/v1/services/{s_id}/env-vars",
        headers={"Authorization": f"Bearer {API_KEY}"}
    )
    try:
        with urllib.request.urlopen(req, context=ctx) as r:
            data = json.loads(r.read())
            for item in data:
                ev = item.get("envVar", {})
                print(f"  {ev.get('key')} = {ev.get('value')}")
    except Exception as e:
        print(f"  Error: {e}")
