import urllib.request
import json
import ssl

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

print("=== 1. Testing Email OTP Flow ===")
test_email = "testuser_deploy_check_2026@gmail.com"
status, res = api_call("/auth/email/send-otp", {"email": test_email, "purpose": "SIGNUP"})
print(f"send-otp: status={status}, response={res}")

otp_code = res.get("testOtpPreview")
print(f"Using OTP code: {otp_code}")

status, res = api_call("/auth/email/verify-otp", {"email": test_email, "otpCode": otp_code, "purpose": "SIGNUP"})
print(f"verify-otp: status={status}, response={res}")

verification_token = res.get("verificationToken")
print(f"Verification token: {verification_token}")

print("\n=== 2. Testing Email Registration (Signup) ===")
signup_payload = {
    "firstName": "Test",
    "lastName": "User",
    "email": test_email,
    "verificationToken": verification_token,
    "password": "Password123!",
    "confirmPassword": "Password123!"
}
status, res = api_call("/auth/email/register", signup_payload)
print(f"email/register: status={status}, response={res}")

token = res.get("token")
print(f"JWT Token: {token[:20] if token else None}...")

print("\n=== 3. Testing Email Login ===")
login_payload = {
    "email": test_email,
    "password": "Password123!"
}
status, res = api_call("/auth/email/login", login_payload)
print(f"email/login: status={status}, response={res}")

login_token = res.get("token")

print("\n=== 4. Testing Authenticated Endpoint /users/me ===")
status, res = api_call("/users/me", token=login_token, method="GET")
print(f"users/me: status={status}, response={res}")
