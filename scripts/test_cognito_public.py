import boto3
from botocore import UNSIGNED
from botocore.config import Config
from botocore.exceptions import ClientError

CLIENT_ID = "11doh0aqsfe47cfmkn4h2ctgq0"
REGION = "ap-south-1"

cognito = boto3.client(
    "cognito-idp",
    region_name=REGION,
    config=Config(signature_version=UNSIGNED)
)

email = "shivak125025@gmail.com"
print(f"Testing Cognito ResendConfirmationCode for {email}...")
try:
    resp = cognito.resend_confirmation_code(
        ClientId=CLIENT_ID,
        Username=email
    )
    print("ResendConfirmationCode SUCCESS:", resp.get("CodeDeliveryDetails"))
except ClientError as e:
    code = e.response["Error"]["Code"]
    msg = e.response["Error"]["Message"]
    print(f"ResendConfirmationCode ClientError [{code}]: {msg}")
except Exception as e:
    print("ResendConfirmationCode Error:", e)

# Test SignUp with dummy test user
test_email = "chatmee_test_check_2026@gmail.com"
print(f"\nTesting Cognito SignUp for new user {test_email}...")
try:
    resp = cognito.sign_up(
        ClientId=CLIENT_ID,
        Username=test_email,
        Password="ChatMee@Live2026!",
        UserAttributes=[{"Name": "email", "Value": test_email}]
    )
    print("SignUp SUCCESS:", resp.get("CodeDeliveryDetails"))
except ClientError as e:
    code = e.response["Error"]["Code"]
    msg = e.response["Error"]["Message"]
    print(f"SignUp ClientError [{code}]: {msg}")
except Exception as e:
    print("SignUp Error:", e)
