import urllib.request
import json
import ssl
import time

API_KEY = "rnd_R6lAsaRZsWs5Dqu3ZMxt0b7okWp0"
HEADERS = {"Authorization": f"Bearer {API_KEY}"}
ctx = ssl.create_default_context()
deploy_id = "dep-dc61046i0phs73felosg"
service_id = "srv-dc60r3ff3r2c738i9ko0"

for i in range(30):
    time.sleep(10)
    try:
        req = urllib.request.Request(
            f"https://api.render.com/v1/services/{service_id}/deploys/{deploy_id}",
            headers=HEADERS
        )
        with urllib.request.urlopen(req, context=ctx) as r:
            d = json.loads(r.read())
            status = d.get("status")
            print(f"[{i*10}s] Deploy status: {status}")
            if status in ["live", "build_failed", "canceled", "deactivated"]:
                break
    except Exception as e:
        print(f"[{i*10}s] Error checking deploy: {e}")
