import urllib.request
import json
import sys

API_KEY = "rnd_R6lAsaRZsWs5Dqu3ZMxt0b7okWp0"
headers = {'Authorization': f'Bearer {API_KEY}', 'Accept': 'application/json'}

def check():
    url = 'https://api.render.com/v1/services?limit=20'
    req = urllib.request.Request(url, headers=headers)
    with urllib.request.urlopen(req) as resp:
        services = json.loads(resp.read().decode())
    
    for item in services:
        s = item.get('service', {})
        name = s.get('name')
        if name in ['chatmee-backend', 'chatmee-frontend']:
            svc_id = s.get('id')
            svc_url = s.get('serviceDetails', {}).get('url')
            dash_url = s.get('dashboardUrl')
            print(f"\nService: {name}")
            print(f"  ID: {svc_id}")
            print(f"  Public URL: {svc_url}")
            print(f"  Dashboard:  {dash_url}")
            
            dep_url = f"https://api.render.com/v1/services/{svc_id}/deploys?limit=1"
            dep_req = urllib.request.Request(dep_url, headers=headers)
            with urllib.request.urlopen(dep_req) as dep_resp:
                deploys = json.loads(dep_resp.read().decode())
                if deploys:
                    dep = deploys[0].get('deploy', {})
                    print(f"  Deploy Status: {dep.get('status')} (Trigger: {dep.get('trigger')})")
                    print(f"  Created At:    {dep.get('createdAt')}")

if __name__ == '__main__':
    check()
