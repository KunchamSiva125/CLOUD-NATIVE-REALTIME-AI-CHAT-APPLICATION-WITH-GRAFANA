import urllib.request
import ssl

ctx = ssl.create_default_context()
url = "https://chatmee-backend.onrender.com/api/v1/me"
headers = {
    "Origin": "https://chatmee-frontend.onrender.com",
    "Access-Control-Request-Method": "GET",
    "Access-Control-Request-Headers": "authorization, content-type, x-session-refresh-token",
    "User-Agent": "Mozilla/5.0"
}

req = urllib.request.Request(url, headers=headers, method="OPTIONS")
try:
    with urllib.request.urlopen(req, timeout=10, context=ctx) as r:
        print("OPTIONS status:", r.status)
        print("Access-Control-Allow-Origin:", r.headers.get("Access-Control-Allow-Origin"))
        print("Access-Control-Allow-Headers:", r.headers.get("Access-Control-Allow-Headers"))
        print("Access-Control-Allow-Credentials:", r.headers.get("Access-Control-Allow-Credentials"))
except urllib.error.HTTPError as e:
    print("HTTPError:", e.code)
    print(e.headers)
except Exception as e:
    print("Error:", e)
