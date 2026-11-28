# ChatMee Cloud Cost Estimate & Feasibility Analysis

## 1. Local Developer Cost
- **Cost**: $0.00 / month.
- All services (Frontend PWA, Spring Boot, FastAPI with Hugging Face transformers, MongoDB, Prometheus, Grafana) run locally via Docker Compose or native runtimes with zero external cloud dependencies required.

## 2. AWS Production Deployment Estimate (Affordable Capstone Tier)

| Service | Configuration | Estimated Cost / Month |
|:---|:---|:---:|
| **AWS Cognito** | First 50,000 MAUs free under Free Tier | $0.00 |
| **Amazon S3** | Standard Storage (~50 GB attachments + Presigned Requests) | ~$1.50 |
| **AWS App Runner / ECS Fargate** | 1 Backend task (0.5 vCPU, 1 GB RAM) + 1 Frontend task | ~$25.00 |
| **MongoDB Atlas** | M0 Shared Tier (512 MB Storage) | $0.00 (Free) |
| **FastAPI Inference** | Embedded Hugging Face pipelines (`distilbert`, `flan-t5`, `whisper-tiny`, `opus-mt`) | $0.00 (Self-hosted) |
| **Data Transfer Out** | Under 100 GB / month | ~$9.00 |
| **Total Estimated Cloud Cost** | | **~$35.00 - $50.00 / month** |

## 3. Cost Safeguards & Quotas
- AWS Budgets configured with an alert threshold at $25.00.
- Upload file size capped at 25 MB on both client and server to prevent storage exhaustion.
- AI token quotas enforced per user per day to prevent unbounded LLM billings.

## 4. Revised Hardware Components and Cost Breakdown

As verified during project review and physical laboratory inspection, the revised hardware bill of materials is structured as follows:

| S.No | Component | Quantity |
| :---: | :--- | :---: |
| 1 | Raspberry Pi 4 (Test Node / Edge Client) | 1 |
| 2 | MicroSD Card 64GB | 1 |
| 3 | Laptop / Development System | 1 |
| 4 | External SSD | 1 |
| 5 | WiFi Router / Network | 1 |
| 6 | Cloud Platform (AWS/Azure/GCP Free Tier) | 1 |
| 7 | Cooling Fan | 1 |
| 8 | Cables & Accessories | 1 set |

### Comprehensive Capital Expenditure Table (Physical Edge Testbed)

| S.No | Component Description | Quantity | Specification / Technical Role | Unit Cost (INR) | Total Cost (INR) | Total Cost (USD) |
| :---: | :--- | :---: | :--- | :---: | :---: | :---: |
| **1** | **Raspberry Pi 4 (Test Node / Edge Client)** | 1 | Model B (4GB LPDDR4, Quad-Core Broadcom BCM2711 ARM Cortex-A72 @ 1.5GHz) | ₹4,500 | ₹4,500 | ~$54.00 |
| **2** | **MicroSD Card 64GB** | 1 | SanDisk Ultra Class 10 U3 (120 MB/s), OS RootFS & Bootloader | ₹650 | ₹650 | ~$7.80 |
| **3** | **Laptop / Development System** | 1 | Intel Core i7-12700H, 32GB RAM (Dev Host / Multi-Client Test Engine) | Institutional | — | — |
| **4** | **External SSD** | 1 | Kingston A400 120GB USB 3.0 SATA, MongoDB WiredTiger DB Storage | ₹1,800 | ₹1,800 | ~$21.60 |
| **5** | **WiFi Router / Network** | 1 | TP-Link Archer C6 Dual-Band Gigabit Switch (Isolated 192.168.1.0/24 LAN) | ₹1,200 | ₹1,200 | ~$14.40 |
| **6** | **Cloud Platform (AWS/Azure/GCP Free Tier)** | 1 | AWS S3, Cognito User Pool, IAM Roles (Free Tier Allowance) | ₹0 | ₹0 | $0.00 |
| **7** | **Cooling Fan** | 1 | 5V DC Brushless Centrifugal Fan + 3x Aluminum Heatsinks (GPIO 4 & 6) | ₹350 | ₹350 | ~$4.20 |
| **8** | **Cables & Accessories** | 1 set | Official 5.1V 3A USB-C PSU, Cat6 Ethernet, Micro-HDMI Adapter | ₹500 | ₹500 | ~$6.00 |
| **Total** | **Hardware & Development Investment** | | **One-time physical testbed capital expenditure** | | **₹9,000** | **~$108.00** |
