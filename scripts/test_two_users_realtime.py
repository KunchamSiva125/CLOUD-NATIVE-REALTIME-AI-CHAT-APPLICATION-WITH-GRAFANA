import urllib.request
import json
import ssl
import time
import websocket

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

# 1. Login user A
status, resA = api_call("/auth/email/login", {"email": "testuser_deploy_check_2026@gmail.com", "password": "Password123!"})
tokenA = resA.get("token")
userA = resA.get("userId")

# 2. Login user B
status, resB = api_call("/auth/email/login", {"email": "userB_1796015650@chatmeetest.com", "password": "Password123!"})
tokenB = resB.get("token")
userB = resB.get("userId")

conv_id = "6b0d0648a54e286eab707d8f"
print(f"Conversation {conv_id} between User A ({userA}) and User B ({userB})")

# 3. Connect User B to WebSocket
ws_url = "wss://chatmee-backend.onrender.com/ws/websocket"
wsB = websocket.create_connection(ws_url, sslopt={"cert_reqs": ssl.CERT_NONE}, timeout=10)
wsB.send(f"CONNECT\naccept-version:1.2,1.1,1.0\nheart-beat:10000,10000\nAuthorization:Bearer {tokenB}\n\n\x00")
print("User B CONNECT resp:", wsB.recv()[:50])

# User B subscribes to events
wsB.send(f"SUBSCRIBE\nid:sub-events\ndestination:/topic/conversations/{conv_id}/events\nAuthorization:Bearer {tokenB}\n\n\x00")
# User B subscribes to messages
wsB.send(f"SUBSCRIBE\nid:sub-messages\ndestination:/topic/conversations/{conv_id}/messages\nAuthorization:Bearer {tokenB}\n\n\x00")
print("User B subscribed to events and messages")

# 4. Connect User A to WebSocket
wsA = websocket.create_connection(ws_url, sslopt={"cert_reqs": ssl.CERT_NONE}, timeout=10)
wsA.send(f"CONNECT\naccept-version:1.2,1.1,1.0\nheart-beat:10000,10000\nAuthorization:Bearer {tokenA}\n\n\x00")
print("User A CONNECT resp:", wsA.recv()[:50])

# 5. User A sends typing indicator
print("\n--- TEST 1: User A sends typing indicator ---")
wsA.send(f"SEND\ndestination:/app/conversations/{conv_id}/typing\ncontent-type:application/json\n\n" + json.dumps({"isTyping": True}) + "\x00")

# User B listens
wsB.settimeout(4)
try:
    recB = wsB.recv()
    print("User B RECEIVED (typing?):", recB)
except Exception as e:
    print("User B TIMEOUT on typing:", e)

# 6. User A sends message
print("\n--- TEST 2: User A sends real-time message ---")
wsA.send(f"SEND\ndestination:/app/conversations/{conv_id}/send\ncontent-type:application/json\n\n" + json.dumps({
    "clientMessageId": f"client-{int(time.time())}",
    "text": "Hello User B, this is instant!",
    "attachmentIds": []
}) + "\x00")

try:
    recB2 = wsB.recv()
    print("User B RECEIVED (message?):", recB2)
except Exception as e:
    print("User B TIMEOUT on message:", e)

wsA.close()
wsB.close()
