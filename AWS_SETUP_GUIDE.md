# ChatMee — Step-by-Step AWS Setup Guide for AWS S3 and AWS Cognito

This guide is written in ultra-simple, foolproof, step-by-step language. Follow the steps in order, click the exact buttons described, copy the exact values, and you will have AWS S3 and AWS Cognito working with ChatMee in 15 minutes.

---

## The 30-Second Big Picture (What Are We Doing?)

1. **AWS S3** is an infinite digital storage locker in the cloud. We use it to store pictures, videos, audio notes, and files so your laptop/server never runs out of hard drive space or crashes with `OutOfMemoryError`.
2. **AWS Cognito** is your cloud security guard. It holds user passwords securely, generates and sends 6-digit verification codes (SMS/Email), and tells ChatMee: *"Yes, this person is really Alice."*

```
       +-----------------------------------------------------------+
       |                  YOUR BROWSER / PWA APP                   |
       +-----------------------------------------------------------+
                 |                                      |
         1. Auth & Log In                       3. Direct File Upload
                 |                                      |
                 v                                      v
       +--------------------+                 +--------------------+
       |    AWS COGNITO     |                 |       AWS S3       |
       |  (User & Password) |                 | (Files & Storage)  |
       +--------------------+                 +--------------------+
                 ^                                      ^
                 | 2. Validates Tokens                  | 4. Authorizes
                 v                                      v
       +-----------------------------------------------------------+
       |               CHATMEE SPRING BOOT BACKEND                 |
       +-----------------------------------------------------------+
```

---

## PART 1: Setting Up AWS S3 (Storage Bucket)

### Step 1.1: Log into AWS
1. Go to [https://aws.amazon.com/console/](https://aws.amazon.com/console/).
2. Log in with your AWS root account or IAM user.
3. In the top right corner of the AWS header, note your **Region** (e.g., `US East (N. Virginia) us-east-1` or `Asia Pacific (Mumbai) ap-south-1`). **Keep all your services in this same region!**

---

### Step 1.2: Create the S3 Bucket
1. In the top search bar, type `S3` and click **S3**.
2. Click the orange **Create bucket** button.
3. Fill in the form:
   - **Bucket name:** Type a unique name in all lowercase with no spaces (e.g., `chatmee-attachments-yourname-2026`). *AWS bucket names must be unique across the entire world.*
   - **AWS Region:** Select the region you chose (e.g., `us-east-1`).
   - **Object Ownership:** Leave as **ACLs disabled (recommended)**.
   - **Block Public Access settings for this bucket:**
     - **Keep "Block all public access" CHECKED (ON).**
     - *Why?* ChatMee keeps files private. Only users in the conversation get short-lived secure download links.
   - **Bucket Versioning:** Leave *Disable*.
   - **Default encryption:** Leave *Server-side encryption with Amazon S3 managed keys (SSE-S3)*.
4. Scroll to the bottom and click the orange **Create bucket** button.
5. **Write down your bucket name:**  
   `AWS_S3_BUCKET_NAME = chatmee-attachments-yourname-2026`

---

### Step 1.3: Add CORS to Your S3 Bucket (CRITICAL!)
*If you skip this step, your browser will say "Blocked by CORS policy" and refuse to upload files.*

1. In the S3 buckets list, click on your newly created bucket name.
2. Click on the **Permissions** tab (below the bucket name).
3. Scroll all the way down to the bottom section called **Cross-origin resource sharing (CORS)**.
4. Click **Edit**.
5. Delete whatever is in the box, and paste this exact JSON:

```json
[
    {
        "AllowedHeaders": [
            "*"
        ],
        "AllowedMethods": [
            "GET",
            "PUT",
            "POST",
            "DELETE",
            "HEAD"
        ],
        "AllowedOrigins": [
            "http://localhost:5173",
            "http://localhost:3000",
            "http://localhost:8080",
            "*"
        ],
        "ExposeHeaders": [
            "ETag",
            "x-amz-server-side-encryption",
            "x-amz-request-id",
            "x-amz-id-2"
        ],
        "MaxAgeSeconds": 3000
    }
]
```
6. Click **Save changes**.

---

### Step 1.4: Create IAM Access Keys for S3
*ChatMee needs an Access Key and Secret Key so it can generate secure presigned upload links.*

1. In the AWS top search bar, type `IAM` and click **IAM**.
2. In the left sidebar, click **Users**.
3. Click the blue **Create user** button.
4. **User name:** Type `chatmee-s3-service-user`. Click **Next**.
5. Under **Set permissions**, select **Attach policies directly**.
6. In the search box, type `AmazonS3FullAccess`.
7. Check the checkbox next to **AmazonS3FullAccess**. Click **Next**.
8. Click **Create user**.
9. Now click on the user you just created (`chatmee-s3-service-user`).
10. Click on the **Security credentials** tab.
11. Scroll down to **Access keys** and click **Create access key**.
12. Select **Application running outside AWS**. Click **Next**.
13. Click **Create access key**.
14. **DO NOT CLOSE THIS PAGE YET!** You will see:
    - **Access key:** (e.g., `AKIAIOSFODNN7EXAMPLE`)
    - **Secret access key:** Click "Show" (e.g., `wJalrXUtnFEMI/K7MDENG/bPxRfiCYEXAMPLEKEY`)
15. Copy both values down immediately. Once you close this tab, AWS will never show the secret key again!

---

## PART 2: Setting Up AWS Cognito (The New Console)

### ⚠️ IMPORTANT CHECK BEFORE YOU START:
When you open Cognito in AWS, make sure you are in **User pools**, NOT **Identity pools**!
- In the top-left menu, look at the sidebar:
  - ✅ **User pools** (THIS IS THE RIGHT ONE — users, passwords, registration)
  - ❌ **Identity pools** (DO NOT click this — this is for temporary AWS IAM roles)
If you clicked "Create identity pool" by mistake, hit Back and click **User pools**!

---

### Step 2.1: Open Cognito & Start Creation
1. In the AWS top search bar, type `Cognito` and click **Cognito**.
2. Make sure you are on the **User pools** page.
3. Click the orange button: **Create user pool**.

---

### Step 2.2: Choose Feature Plan (New in Latest AWS Console)
If AWS asks you to **Choose a feature plan**:
- You will see 3 cards: **Lite**, **Essentials**, **Plus**.
- Choose **Lite** (free, easiest for development) OR leave **Essentials** (default). Both work 100% fine with ChatMee!
- Click **Next** (or scroll down).

---

### Step 2.3: Configure Sign-In Experience (Step 1)
1. **Provider types:**
   - Select **Cognito user pool** *(Leave "Federated identity providers" unchecked)*.
2. **Cognito user pool sign-in options:**
   - Under "How do you want your users to sign in?":
     - ✅ Check **Email**
     - ✅ Check **Phone number** (optional, check if you want SMS OTPs)
     - 💡 *Note on "User name":* If AWS has "User name" pre-checked or selected, you can leave it checked or unchecked — as long as **Email** is checked, email sign-up will work!
3. Click the orange **Next** button at the bottom right.

---

### Step 2.4: Configure Security Requirements (Step 2)
1. **Password policy:**
   - Select **Cognito defaults** (minimum 8 characters with numbers and letters).
2. **Multi-factor authentication (MFA):**
   - For easiest setup and free testing: Select **No MFA** (or choose **Optional MFA** if you want users to optionally enable MFA).
3. **User account recovery:**
   - Keep **Self-service account recovery** checked.
   - Choose **Email only** (easiest and free, no SMS verification setup needed).
4. Click **Next**.

---

### Step 2.5: Configure Sign-Up Experience (Step 3)
1. **Self-service sign-up:**
   - Keep **Enable self-registration** CHECKED.
2. **Attribute verification and user account confirmation:**
   - Check **Allow Cognito to automatically send messages to verify and confirm**.
   - Select **Send email message, verify email address**.
3. **Required attributes:**
   - Scroll down to "Required attributes".
   - You can leave this as default or check `given_name` (First Name) and `family_name` (Last Name).
4. Click **Next**.

---

### Step 2.6: Configure Message Delivery (Step 4)
1. **Email provider:**
   - Select **Send email with Amazon Cognito** *(This is free and sends up to 50 emails/day without setting up SES domains)*.
2. If asked for SMS IAM role, select "Create new role".
3. Click **Next**.

---

### Step 2.7: Integrate Your App (Step 5) — CRITICAL STEP!
1. **User pool name:** Type `chatmee-user-pool`.
2. **Hosted authentication pages / Managed Login:** Leave **Unchecked** (ChatMee already has its own React UI).
3. **Initial app client:**
   - App type: Select **Public client** (Single-page application).
   - App client name: Type `chatmee-web-app`.
   - **Client secret:** Select **"Don't generate a client secret"**.  
     *(🚨 NEVER generate a client secret for a web app or SPA — web browsers cannot keep secrets hidden!)*
4. Click **Next**.

---

### Step 2.8: Review and Create (Step 6)
1. Review your choices.
2. Scroll to the very bottom and click **Create user pool**.
3. You will be taken back to the User Pools table. Click on your newly created `chatmee-user-pool`.
4. **Copy these two values:**
   - **User pool ID:** Shown at the top (e.g. `us-east-1_aBcDe1234`).
   - Click the **App integration** tab, scroll down to the bottom under **App client list**, and copy the **Client ID** (e.g. `3n8b5k0exampleclientid`).

---

## PART 3: Connecting Your Keys to ChatMee

Now you have all 6 pieces of information:

| Setting Name | Configured Live Value | Description |
| :--- | :--- | :--- |
| `AWS_REGION` | `ap-south-1` | Asia Pacific (Mumbai) |
| `AWS_S3_BUCKET_NAME` | `chatmee-attachments-2026` | S3 Attachments & Files Bucket |
| `AWS_ACCESS_KEY_ID` | `AKIAIOSFODNN7EXAMPLE` | IAM S3 Upload User Key |
| `AWS_SECRET_ACCESS_KEY` | `wJalrXUtnFEMI/K7MDENG/bPxRfiCYEXAMPLEKEY` | IAM S3 Upload Secret Key |
| `COGNITO_USER_POOL_ID` | `ap-south-1_J6uy2AyQf` | Live Cognito User Directory |
| `COGNITO_CLIENT_ID` | `11doh0aqsfe47cfmkn4h2ctgq0` | Live Cognito Public SPA Client (No Secret) |

---

### Step 3.1: Configured in `backend/src/main/resources/application.yml`

This has already been updated directly in your [`backend/src/main/resources/application.yml`](file:///d:/Real%20Time%20Ai%20Chat%20Application/backend/src/main/resources/application.yml):

```yaml
chatmee:
  cognito:
    enabled: true
    user-pool-id: ${COGNITO_USER_POOL_ID:ap-south-1_J6uy2AyQf}
    client-id: ${COGNITO_CLIENT_ID:6lraij3uqs55hvo73a4phlrvmg}
    region: ${AWS_REGION:ap-south-1}

  storage:
    use-local-fallback: false                              # Uses live AWS S3!
    local-dir: ${LOCAL_STORAGE_DIR:./uploads}
    s3-bucket: ${AWS_S3_BUCKET_NAME:chatmee-attachments-2026}
    access-key-id: ${AWS_ACCESS_KEY_ID:AKIAIOSFODNN7EXAMPLE}
    secret-access-key: ${AWS_SECRET_ACCESS_KEY:wJalrXUtnFEMI/K7MDENG/bPxRfiCYEXAMPLEKEY}
    region: ${AWS_REGION:ap-south-1}
```

---

### Step 3.2: Export AWS Credentials in Terminal (Optional)

These are already saved in [`.env`](file:///d:/Real%20Time%20Ai%20Chat%20Application/.env) and `application.yml`, but if you ever run via PowerShell directly:

#### On Windows (PowerShell):
```powershell
$env:AWS_ACCESS_KEY_ID="AKIAIOSFODNN7EXAMPLE"
$env:AWS_SECRET_ACCESS_KEY="wJalrXUtnFEMI/K7MDENG/bPxRfiCYEXAMPLEKEY"
$env:AWS_REGION="ap-south-1"
$env:AWS_S3_BUCKET_NAME="chatmee-attachments-2026"
$env:COGNITO_USER_POOL_ID="ap-south-1_J6uy2AyQf"
$env:COGNITO_CLIENT_ID="6lraij3uqs55hvo73a4phlrvmg"
$env:COGNITO_ENABLED="true"
$env:USE_LOCAL_STORAGE_FALLBACK="false"
```

#### On Linux / Mac (Bash / Zsh):
```bash
export AWS_ACCESS_KEY_ID="AKIAIOSFODNN7EXAMPLE"
export AWS_SECRET_ACCESS_KEY="wJalrXUtnFEMI/K7MDENG/bPxRfiCYEXAMPLEKEY"
export AWS_REGION="us-east-1"
export AWS_S3_BUCKET_NAME="chatmee-attachments-yourname-2026"
export COGNITO_USER_POOL_ID="us-east-1_aBcDe1234"
export COGNITO_CLIENT_ID="3n8b5k0exampleclientid"
export COGNITO_ENABLED="true"
export USE_LOCAL_STORAGE_FALLBACK="false"
```

---

## PART 4: Starting the App and Verifying Live AWS

### Step 4.1: Run the Backend
In `d:\Real Time Ai Chat Application\backend`:
```powershell
mvn spring-boot:run
```
You will see Spring Boot start up on `http://localhost:8080`.

### Step 4.2: Run the Frontend
In `d:\Real Time Ai Chat Application\frontend`:
```powershell
npm run dev
```
Open `http://localhost:5173` in your browser.

---

### Step 4.3: The S3 Test (Verify Files Land in AWS S3)
1. Open any conversation in ChatMee.
2. Click the **Paperclip icon** (📎).
3. Select any image, video, or PDF file (try a file $> 5\text{MB}$ to see multipart upload in action!).
4. You will see the floating upload progress bar:  
   *`S3 Multipart Upload: myfile.mp4 (Part 1 of 3)`*.
5. Once complete, go to your **AWS S3 Console** in your browser, click on your bucket name.
6. Open the `conversations/` folder. **Your file is sitting right there in Amazon S3!**

---

### Step 4.4: The Cognito Test (Verify Real User Registration)
1. In ChatMee, click the **Key icon** in the left sidebar to open the authentication modal.
2. Click **Create Account** $\rightarrow$ select **Gmail / Email**.
3. Type:
   - First Name: `David`
   - Last Name: `Miller`
   - Email: Your real email address.
   - Click **Verify** $\rightarrow$ Check your inbox for the 6-digit confirmation code sent by Amazon Cognito!
   - Enter the code and click **Verify OTP**.
   - Type your password and click **Create Account**.
4. Go to your **AWS Cognito Console** in your browser.
5. Click on `chatmee-user-pool` $\rightarrow$ click on the **Users** tab.
6. **You will see your user listed there with status `CONFIRMED`!**

---

## PART 5: Troubleshooting (The 4 Common Traps)

### Trap 1: "S3 Upload Failed: Blocked by CORS policy"
- **Cause:** You forgot to paste the CORS configuration in Step 1.3, or you forgot to save it.
- **Fix:** Go to S3 $\rightarrow$ Your Bucket $\rightarrow$ Permissions tab $\rightarrow$ Scroll to CORS $\rightarrow$ Paste the JSON from Step 1.3 $\rightarrow$ Click Save changes.

### Trap 2: "User pool client has a client secret"
- **Cause:** When creating the App Client in Step 2.6, you left "Generate a client secret" checked.
- **Fix:** In Cognito $\rightarrow$ Your User Pool $\rightarrow$ App Integration tab $\rightarrow$ Scroll to App Clients $\rightarrow$ Click "Create app client" $\rightarrow$ Pick **Public client (Don't generate client secret)** $\rightarrow$ Copy the new App Client ID into your `application.yml`.

### Trap 3: "SMS OTP not received on mobile phone"
- **Cause:** AWS accounts are placed in the **Amazon SNS SMS Sandbox** by default. In sandbox mode, AWS only delivers SMS messages to phone numbers that you have explicitly verified in the SNS console.
- **Fix (takes 1 minute):**
  1. Search for `Amazon SNS` in the AWS console.
  2. Click **Mobile** $\rightarrow$ **Text messaging (SMS)**.
  3. Scroll down to **Sandbox destination phone numbers**.
  4. Click **Add phone number**, enter your mobile number (e.g., `+919876543210`), and enter the verification code sent to your phone.
  5. Now your phone number can receive OTP SMS freely!

### Trap 4: "AccessDenied: User is not authorized to perform: s3:PutObject"
- **Cause:** The IAM user you created in Step 1.4 does not have S3 permissions.
- **Fix:** Go to IAM $\rightarrow$ Users $\rightarrow$ `chatmee-s3-service-user` $\rightarrow$ Permissions tab $\rightarrow$ Add permissions $\rightarrow$ Attach `AmazonS3FullAccess`.
