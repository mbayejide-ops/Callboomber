# BAYEJID'S 3RD ILLIGAL PROJECT 
# JusCall Auto-Blaster (JusCall Global)

A Next.js web application that automates outbound calling blasts using the JusCall (juscall.global) API.

## Features
- **Bulk Calling**: Input a list of numbers (one per line).
- **Repeat Count**: Call each number N times.
- **Concurrency Control**: Sends 5 parallel requests to avoid rate limiting.
- **Live Logging**: Real-time console logs of successful/failed calls.
- **Serverless**: Built for Vercel.

## Setup

### 1. Prerequisites
- Node.js 18+
- A JusCall (juscall.global) account with API access.
- JusCall Developer Portal credentials (Client ID & Secret).

### 2. Installation
```bash
git clone <your-repo-url>
cd my-juscall-blaster
npm install
