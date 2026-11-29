import urllib.request
import re
import ssl

ctx = ssl.create_default_context()
req = urllib.request.Request("https://chatmee-frontend.onrender.com", headers={"User-Agent": "Mozilla/5.0"})
html = urllib.request.urlopen(req, context=ctx).read().decode()
print("HTML assets:")
scripts = re.findall(r'src="(/assets/[^"]+)"', html)
print(scripts)

for script_path in scripts:
    js_url = "https://chatmee-frontend.onrender.com" + script_path
    print(f"\nFetching {js_url}...")
    req_js = urllib.request.Request(js_url, headers={"User-Agent": "Mozilla/5.0"})
    js_content = urllib.request.urlopen(req_js, context=ctx).read().decode()
    if "chatmee-backend.onrender.com" in js_content:
        print("  -> FOUND 'chatmee-backend.onrender.com' in JS bundle!")
    else:
        print("  -> chatmee-backend.onrender.com NOT found in JS bundle!")
    
    # Check what API_BASE was baked in
    matches = re.findall(r'(\w+API_BASE|\/api\/v1)', js_content)
    print("  -> Matches:", matches[:5])
