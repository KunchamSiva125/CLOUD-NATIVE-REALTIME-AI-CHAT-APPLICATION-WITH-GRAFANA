# ChatMee — Raspberry Pi 4 Edge Deployment & Hardware Setup Guide

This document provides the complete, step-by-step instructions for preparing, installing, configuring, and operating the **ChatMee Real-Time AI Collaboration Platform** on a **Raspberry Pi 4 Model B (4GB / 8GB RAM)** edge test node.

---

## 1. Physical Hardware Checklist & Pinout Diagram

Ensure all 8 components from the approved Project Bill of Materials (BOM) are assembled:

| S.No | Component | Quantity | Purpose in Edge Architecture |
| :---: | :--- | :---: | :--- |
| **1** | **Raspberry Pi 4 Model B** | 1 | Quad-Core ARM Cortex-A72 @ 1.5GHz, 4GB/8GB LPDDR4 RAM (Host node) |
| **2** | **MicroSD Card 64GB** | 1 | SanDisk Ultra Class 10 U3/A1 (OS RootFS, Kernel, and Bootloader) |
| **3** | **Laptop / Development System** | 1 | Development workstation for remote SSH management, k6 load generation |
| **4** | **External USB 3.0 SSD (120GB)** | 1 | High-endurance database volume storage for MongoDB (mounted via USB 3.0 blue port) |
| **5** | **WiFi Router / Local Network** | 1 | TP-Link Archer Gigabit switch (Isolated `192.168.1.0/24` subnet for zero-jitter WebRTC) |
| **6** | **Cloud Platform (AWS Free Tier)** | 1 | Amazon S3 attachment storage, AWS Cognito identity pool, IAM roles |
| **7** | **Active 5V Cooling Fan & Heatsinks**| 1 | Prevents Broadcom BCM2711 thermal throttling past 60°C under continuous load |
| **8** | **Cables & Power Accessories** | 1 set | Official 5.1V 3.0A USB-C power supply, Cat6 RJ45 patch cable, Micro-HDMI adapter |

### GPIO Pin Connections for 5V Active Cooling Fan:
* **Fan Red Wire (+5V Power):** Connect to **Physical Pin 4 (5V Power)**
* **Fan Black Wire (GND Ground):** Connect to **Physical Pin 6 (Ground)**
* *Heatsinks:* Place the 3 aluminum heatsinks onto the Broadcom CPU SoC, the RAM module, and the USB controller chip.

---

## 2. Step 1: Operating System Installation (Mandatory 64-bit)

> [!IMPORTANT]
> You **MUST** install a **64-bit OS** (`arm64` / `aarch64`).
> MongoDB 6.0/7.0, Java 21 OpenJDK, PyTorch, and Hugging Face transformer libraries **cannot run on 32-bit (`armhf`) systems**.

1. Download and open **Raspberry Pi Imager** on your laptop ([raspberrypi.com/software](https://www.raspberrypi.com/software/)).
2. **Device:** Select `Raspberry Pi 4`.
3. **Operating System:** Select `Raspberry Pi OS (other)` ➡️ **`Raspberry Pi OS (64-bit) Debian Bookworm`** (or `Ubuntu Server 22.04 LTS 64-bit`).
4. **Storage:** Select your 64GB MicroSD card.
5. Click **Next** and click **Edit Settings (OS Customization)**:
   - Set Hostname: `chatmee-edge`
   - Set Username: `pi` (or your chosen username) and a secure password.
   - Configure Wireless LAN: Enter your Wi-Fi SSID and password (select country e.g., `IN` or `US`).
   - In the **Services** tab: Check **Enable SSH** (use password authentication).
6. Click **Save** and **Write** to flash the MicroSD card.
7. Insert the MicroSD card into the Raspberry Pi 4, connect the Ethernet cable (or boot on Wi-Fi), and plug in the 5.1V 3A USB-C power supply.

---

## 3. Step 2: Post-Boot OS Optimization & External SSD Setup

Connect to your Raspberry Pi via SSH from your laptop:
```bash
ssh pi@chatmee-edge.local
# or ssh pi@<RASPBERRY_PI_IP_ADDRESS>
```

### A. Update System Packages
```bash
sudo apt update && sudo apt full-upgrade -y
```

### B. Enable Kernel Memory cgroups (Mandatory for Docker & Kubernetes)
Docker and K3s need memory control groups enabled to enforce container limits:
```bash
sudo nano /boot/firmware/cmdline.txt
# (On older Raspberry Pi OS versions, the file is at /boot/cmdline.txt)
```
Add the following parameters at the end of the single line (do **not** make a new line):
```text
cgroup_enable=cpuset cgroup_enable=memory cgroup_memory=1
```
Save and exit (`Ctrl+O`, `Enter`, `Ctrl+X`).

### C. Increase Swap Space to 2GB (Prevents OOM Crashes During Build/Model Load)
```bash
sudo dphys-swapfile swapoff
sudo sed -i 's/CONF_SWAPSIZE=100/CONF_SWAPSIZE=2048/g' /etc/dphys-swapfile
sudo dphys-swapfile setup
sudo dphys-swapfile swapon
free -h
```

### D. Format and Mount External SSD for MongoDB High-Endurance Storage
Continuous database logging can quickly wear out a MicroSD card. Mounting the external USB 3.0 SSD preserves the SD card and speeds up I/O:
1. Plug the 120GB SSD into one of the **Blue USB 3.0 Ports**.
2. Identify the disk identifier (usually `/dev/sda`):
   ```bash
   lsblk
   ```
3. Format the SSD as `ext4` (caution: this clears the SSD):
   ```bash
   sudo mkfs.ext4 -L chatmee-data /dev/sda1
   ```
4. Create mount point and configure `/etc/fstab` for auto-mount on boot:
   ```bash
   sudo mkdir -p /mnt/ssd
   UUID=$(sudo blkid -s UUID -o value /dev/sda1)
   echo "UUID=$UUID /mnt/ssd ext4 defaults,noatime,nofail 0 2" | sudo tee -a /etc/fstab
   sudo mount -a
   df -h /mnt/ssd
   ```

---

## 4. Step 3: Software & Packages to Install

### Option A: Install Docker & Docker Compose (Recommended)
This is the fastest, cleanest, and most reliable method to run the microservices.

```bash
# 1. Install Docker using official automated script
curl -fsSL https://get.docker.com -o get-docker.sh
sudo sh get-docker.sh

# 2. Add current user to docker group (run without sudo)
sudo usermod -aG docker $USER
newgrp docker

# 3. Install Docker Compose plugin
sudo apt-get install -y docker-compose-plugin

# 4. Verify Docker is running 64-bit ARM architecture
docker info | grep -E "Architecture|Server Version"
# Expected output: Architecture: aarch64
```

#### Point Docker Storage to the External SSD:
To avoid filling the MicroSD card, configure the Docker root directory to live on the external SSD:
```bash
sudo mkdir -p /etc/docker
sudo tee /etc/docker/daemon.json <<EOF
{
  "data-root": "/mnt/ssd/docker",
  "log-driver": "json-file",
  "log-opts": {
    "max-size": "20m",
    "max-file": "3"
  }
}
EOF
sudo systemctl restart docker
docker info | grep "Docker Root Dir"
# Expected: Docker Root Dir: /mnt/ssd/docker
```

---

### Option B: Native Runtimes (If Running Without Docker)
If you prefer running services directly on the host OS:

```bash
# 1. Install Java 21 JDK (Spring Boot Backend)
sudo apt-get install -y openjdk-21-jdk maven
java -version

# 2. Install Node.js 20 LTS & npm (React Frontend)
curl -fsSL https://deb.nodesource.com/setup_20.x | sudo -E bash -
sudo apt-get install -y nodejs
node -v && npm -v

# 3. Install Python 3.11, venv & pip (AI Service)
sudo apt-get install -y python3 python3-pip python3-venv libgl1 libglib2.0-0
python3 --version

# 4. Install MongoDB 7.0 for ARM64 Debian
curl -fsSL https://www.mongodb.org/static/pgp/server-7.0.asc | \
  sudo gpg -o /usr/share/keyrings/mongodb-server-7.0.gpg --dearmor
echo "deb [ signed-by=/usr/share/keyrings/mongodb-server-7.0.gpg ] http://repo.mongodb.org/apt/debian bookworm/mongodb-org/7.0 main" | \
  sudo tee /etc/apt/sources.list.d/mongodb-org-7.0.list
sudo apt-get update
sudo apt-get install -y mongodb-org
sudo systemctl enable --now mongod
```

---

### Option C: Kubernetes (K3s Lightweight Cluster for Raspberry Pi)
If using the capstone's Kubernetes manifests (`k8s/`):
```bash
curl -sfL https://get.k3s.io | INSTALL_K3S_EXEC="--write-kubeconfig-mode 644" sh -
kubectl get nodes -o wide
# Node status should become "Ready"
```

---

## 5. Step 4: Clone the Repository & Configure the Edge Stack

### 1. Clone the GitHub Repository:
```bash
cd ~
git clone https://github.com/KunchamSiva125/CLOUD-NATIVE-REALTIME-AI-CHAT-APPLICATION-WITH-GRAFANA.git chatmee
cd chatmee
```

### 2. Configure Environment Variables (`.env`):
Create the local production `.env` file:
```bash
cat << 'EOF' > .env
# Application Host & Ports
PORT_BACKEND=8080
PORT_FRONTEND=5173
PORT_AI_SERVICE=8000
PORT_PROMETHEUS=9090
PORT_GRAFANA=3000

# Security & Secrets
JWT_SECRET=chatmee-super-secure-raspberrypi-edge-jwt-key-2026!
AI_SERVICE_TOKEN=chatmee-internal-ai-service-token-2026

# Storage: Local SSD Fallback enabled for offline edge operation
USE_LOCAL_STORAGE_FALLBACK=true
LOCAL_STORAGE_DIR=/mnt/ssd/chatmee_uploads

# Optional AWS Cloud Uplink (if connected to WAN)
AWS_REGION=ap-south-1
AWS_S3_BUCKET_NAME=chatmee-attachments-2026
COGNITO_ENABLED=false
COGNITO_USER_POOL_ID=ap-south-1_J6uy2AyQf
COGNITO_CLIENT_ID=11doh0aqsfe47cfmkn4h2ctgq0

# Telemetry
GRAFANA_ADMIN_USER=admin
GRAFANA_ADMIN_PASSWORD=chatmee_admin_monitor
EOF
```

Create upload storage directory on the SSD:
```bash
sudo mkdir -p /mnt/ssd/chatmee_uploads
sudo chown -R $USER:$USER /mnt/ssd/chatmee_uploads
```

---

## 6. Step 5: Start All Services via Docker Compose

Run the single-command startup:
```bash
docker compose up -d --build
```

### Check Container Execution Status:
```bash
docker compose ps
```
You should see all containers running with status `Up` / `healthy`:
* `chatmee-backend` (Port 8080)
* `chatmee-frontend` (Port 5173)
* `chatmee-ai-service` (Port 8000)
* `chatmee-mongodb` (Port 27017)
* `chatmee-prometheus` (Port 9090)
* `chatmee-grafana` (Port 3000)

### Monitor Real-Time Logs:
```bash
# View backend logs:
docker compose logs -f backend

# View AI inference service logs:
docker compose logs -f ai-service
```

---

## 7. Step 6: Accessing the Application from Your Network

Find your Raspberry Pi's local IP address:
```bash
hostname -I | awk '{print $1}'
# Example output: 192.168.1.105
```

From any laptop, desktop, Android, or iPhone connected to the same WiFi router, open:

| Service / Interface | Local Network URL | Default Credentials |
| :--- | :--- | :--- |
| **ChatMee Web App & PWA** | `http://<PI_IP>:5173` | Register or Login |
| **Backend REST & STOMP WS** | `http://<PI_IP>:8080/ws` | JWT Bearer |
| **FastAPI Swagger AI Docs** | `http://<PI_IP>:8000/docs` | Public API Explorer |
| **Prometheus TSDB Metrics** | `http://<PI_IP>:9090` | Public Dashboard |
| **Grafana Real-Time Telemetry**| `http://<PI_IP>:3000` | User: `admin` / Pass: `chatmee_admin_monitor` |

---

## 8. Step 7: Edge Hardware Health & Telemetry Verification

Verify physical hardware metrics on the Raspberry Pi:

### 1. Check SoC Core Temperature:
```bash
vcgencmd measure_temp
# Expected: temp=41.0'C to 54.0'C (Well below the 80°C thermal throttling ceiling)
```

### 2. Check ARM CPU Core Clock Frequency:
```bash
vcgencmd measure_clock arm
# Expected: frequency(48)=1500000000 (1.5 GHz)
```

### 3. Check Real-Time RAM & Container Resource Consumption:
```bash
docker stats --no-stream
```
*Expected Resource Footprint on 4GB Raspberry Pi 4:*
* `chatmee-backend`: ~240 MB RAM
* `chatmee-frontend`: ~15 MB RAM (Nginx)
* `chatmee-ai-service`: ~450 MB RAM (Hugging Face DistilBERT & Flan-T5)
* `chatmee-mongodb`: ~180 MB RAM
* `chatmee-prometheus`: ~65 MB RAM
* `chatmee-grafana`: ~80 MB RAM
* **Total Combined RAM Footprint:** **~1.1 GB** (Leaving ~2.9 GB free for OS and network caching).

---

## 9. Troubleshooting & FAQ

### Q1: The AI service crashes or takes a long time to start on Raspberry Pi.
* **Cause:** Transformer model downloads take time on initial cold boot.
* **Fix:** The Hugging Face models (`distilbert-spam-detection`, `flan-t5-small`, `whisper-tiny`) download once on first run and cache to `/root/.cache/huggingface/`. Ensure swap space is at 2GB so memory is not exhausted during model quantization loading.

### Q2: MongoDB container fails with `operation not permitted`.
* **Cause:** MongoDB WiredTiger engine requires 64-bit ARM (`aarch64`).
* **Fix:** Verify you flashed **64-bit** OS by running `uname -m`. The output must be `aarch64`. If it says `armv7l`, you installed the 32-bit OS and must re-flash with 64-bit.

### Q3: How to make containers restart automatically if the power cable is pulled?
* The `docker-compose.yml` has `restart: unless-stopped` configured for all services.
* Enable Docker systemd service:
  ```bash
  sudo systemctl enable docker
  ```
  Whenever power is restored, the Raspberry Pi will boot up and start all 7 containers automatically within 45 seconds.
EOF