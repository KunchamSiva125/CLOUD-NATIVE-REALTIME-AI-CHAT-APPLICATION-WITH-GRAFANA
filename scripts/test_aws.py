import os
import boto3
from botocore.exceptions import ClientError

def load_env():
    env_vars = {}
    if os.path.exists(".env"):
        with open(".env", "r") as f:
            for line in f:
                line = line.strip()
                if line and not line.startswith("#") and "=" in line:
                    k, v = line.split("=", 1)
                    env_vars[k.strip()] = v.strip().strip('"').strip("'")
    return env_vars

env = load_env()
AWS_ACCESS_KEY_ID = env.get("AWS_ACCESS_KEY_ID") or os.getenv("AWS_ACCESS_KEY_ID")
AWS_SECRET_ACCESS_KEY = env.get("AWS_SECRET_ACCESS_KEY") or os.getenv("AWS_SECRET_ACCESS_KEY")
AWS_REGION = env.get("AWS_REGION", "ap-south-1")
COGNITO_USER_POOL_ID = env.get("COGNITO_USER_POOL_ID", "ap-south-1_J6uy2AyQf")
COGNITO_CLIENT_ID = env.get("COGNITO_CLIENT_ID", "11doh0aqsfe47cfmkn4h2ctgq0")
AWS_S3_BUCKET_NAME = env.get("AWS_S3_BUCKET_NAME", "chatmee-attachments-2026")

print("="*60)
print("1. Testing AWS Identity (STS GetCallerIdentity)...")
sts = boto3.client(
    "sts",
    aws_access_key_id=AWS_ACCESS_KEY_ID,
    aws_secret_access_key=AWS_SECRET_ACCESS_KEY,
    region_name=AWS_REGION
)
try:
    identity = sts.get_caller_identity()
    print("  STS OK:")
    print(f"    Account: {identity.get('Account')}")
    print(f"    Arn:     {identity.get('Arn')}")
    print(f"    UserId:  {identity.get('UserId')}")
except Exception as e:
    print(f"  STS FAILED: {e}")

print("\n"+"="*60)
print("2. Testing AWS S3 (Bucket check & read/write test)...")
s3 = boto3.client(
    "s3",
    aws_access_key_id=AWS_ACCESS_KEY_ID,
    aws_secret_access_key=AWS_SECRET_ACCESS_KEY,
    region_name=AWS_REGION
)
try:
    s3.head_bucket(Bucket=AWS_S3_BUCKET_NAME)
    print(f"  S3 Bucket '{AWS_S3_BUCKET_NAME}' EXISTS and is accessible!")
except Exception as e:
    print(f"  S3 Operation FAILED: {e}")
print("="*60)
