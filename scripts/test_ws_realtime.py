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

# 1. Login user
status, res = api_call("/auth/email/login", {"email": "testuser_deploy_check_2026@gmail.com", "password": "Password123!"})
token = res.get("token")
user_id = res.get("userId")
print(f"Logged in user_id={user_id}, token={token[:15]}...")

# 2. Get conversations
status, convs = api_call("/conversations", token=token, method="GET")
print(f"Found {len(convs)} conversations")
if not convs:
    status, conv = api_call("/conversations", {"memberIds": [user_id], "title": "Test Chat", "isGroup": False}, token=token)
    conv_id = conv.get("id")
else:
    conv_id = convs[0].get("id")
print(f"Target conversation_id: {conv_id}")

# 3. Connect to WebSocket
ws_url = "wss://chatmee-backend.onrender.com/ws/websocket"
print(f"Connecting to {ws_url}...")
ws = websocket.create_connection(ws_url, sslopt={"cert_reqs": ssl.CERT_NONE}, timeout=10)

# 4. Send STOMP CONNECT
connect_frame = f"CONNECT\naccept-version:1.2,1.1,1.0\nheart-beat:10000,10000\nAuthorization:Bearer {token}\n\n\x00"
ws.send(connect_frame)
resp = ws.recv()
print(f"CONNECT response:\n{resp}")

# 5. Subscribe to events
sub_events = f"SUBSCRIBE\nid:sub-events\ndestination:/topic/conversations/{conv_id}/events\nAuthorization:Bearer {token}\n\n\x00"
ws.send(sub_events)
print("Subscribed to events")

# 6. Subscribe to messages
sub_messages = f"SUBSCRIBE\nid:sub-messages\ndestination:/topic/conversations/{conv_id}/messages\nAuthorization:Bearer {token}\n\n\x00"
ws.send(sub_messages)
print("Subscribed to messages")

# 7. Send typing indicator
typing_frame = f"SEND\ndestination:/app/conversations/{conv_id}/typing\ncontent-type:application/json\n\n" + json.dumps({"isTyping": True}) + "\x00"
print("Sending typing indicator...")
ws.send(typing_frame)

# 8. Listen for incoming event
ws.settimeout(5)
try:
    received = ws.recv()
    print(f"RECEIVED on WebSocket:\n{received}")
except Exception as e:
    print(f"Timeout/Error waiting for typing event: {e}")

# 9. Send message via WebSocket
send_msg_frame = f"SEND\ndestination:/app/conversations/{conv_id}/send\ncontent-type:application/json\n\n" + json.dumps({
    "clientMessageId": f"test-{int(time.time())}",
    "text": "Hello real-time WebSocket!",
    "attachmentIds": []
}) + "\x00"
print("\nSending message via WebSocket...")
ws.send(send_msg_frame)

try:
    received = ws.recv()
    print(f"RECEIVED on WebSocket:\n{received}")
except Exception as e:
    print(f"Timeout/Error waiting for message event: {e}")

ws.close()
