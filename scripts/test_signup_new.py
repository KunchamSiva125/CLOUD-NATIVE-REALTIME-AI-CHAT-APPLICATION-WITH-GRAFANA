import urllib.request
import json
import ssl
import time

ctx = ssl.create_default_context()
BASE_URL = "https://chatmee-backend.onrender.com/api/v1"

def api_call(path, data=None, token=None, method="POST"):
    url = f"{BASE_URL}{path}"
    headers = {"Content-Type": "application/json", "User-Agent": "Mozilla/5.0"}
    if token:
        headers["Authorization"] = f"Bearer {token}"
    body = json.dumps(data).encode() if data is not None else None
    req = urllib.request.Request(url, data=body, headers=headers, method=method)
    try:
        with urllib.request.urlopen(req, timeout=15, context=ctx) as r:
            res_body = r.read().decode()
            return r.status, json.loads(res_body) if res_body else {}
    except urllib.error.HTTPError as e:
        err_body = e.read().decode()
        try:
            return e.code, json.loads(err_body)
        except:
            return e.code, {"error": err_body}
    except Exception as e:
        return 0, {"exception": str(e)}

ts = int(time.time())
brand_new_email = f"user_{ts}@chatmeetest.com"

print(f"Testing signup flow for brand new user: {brand_new_email}")
s, res = api_call("/auth/email/send-otp", {"email": brand_new_email, "purpose": "SIGNUP"})
print("1. send-otp:", s, res)
otp = res.get("testOtpPreview")

s, res = api_call("/auth/email/verify-otp", {"email": brand_new_email, "otpCode": otp, "purpose": "SIGNUP"})
print("2. verify-otp:", s, res)
vtok = res.get("verificationToken")

signup_payload = {
    "firstName": "Siva",
    "lastName": "K",
    "email": brand_new_email,
    "verificationToken": vtok,
    "password": "Password123!",
    "confirmPassword": "Password123!"
}
s, res = api_call("/auth/email/register", signup_payload)
print("3. email/register:", s, res)
jwt_token = res.get("token")

s, res = api_call("/users/me", token=jwt_token, method="GET")
print("4. users/me:", s, res)
