import urllib.request
import json
import ssl

ctx = ssl.create_default_context()
url = "https://chatmee-backend.onrender.com/api/v1/auth/email/send-otp"
data = json.dumps({"email": "shivak125025@gmail.com", "purpose": "SIGNUP"}).encode()
req = urllib.request.Request(
    url,
    data=data,
    headers={"Content-Type": "application/json", "User-Agent": "Mozilla/5.0"},
    method="POST"
)

try:
    with urllib.request.urlopen(req, timeout=30, context=ctx) as r:
        print("Status:", r.status)
        print("Response:", r.read().decode())
except urllib.error.HTTPError as e:
    print("HTTPError:", e.code)
    print("Body:", e.read().decode())
except Exception as e:
    print("Error:", e)
