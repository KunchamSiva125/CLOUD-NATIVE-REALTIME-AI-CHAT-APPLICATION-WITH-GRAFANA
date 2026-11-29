import urllib.request
import json
import ssl

API_KEY = "rnd_R6lAsaRZsWs5Dqu3ZMxt0b7okWp0"
HEADERS = {
    "Authorization": f"Bearer {API_KEY}",
    "Accept": "application/json"
}
ctx = ssl.create_default_context()

service_id = "srv-dc60r3ff3r2c738i9ko0"

# Check latest deploys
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

# Check service details
try:
    req = urllib.request.Request(f"https://api.render.com/v1/services/{service_id}", headers=HEADERS)
    with urllib.request.urlopen(req, context=ctx) as r:
        svc = json.loads(r.read().decode())
        print("\nService Details:")
        print(f"  Name: {svc.get('name')}")
        print(f"  ServiceDetails: {json.dumps(svc.get('serviceDetails', {}), indent=2)}")
except Exception as e:
    print(f"Error fetching service details: {e}")
