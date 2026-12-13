# Real Paper — Backend

Node.js 20 Lambda functions (`verify-api` and `issuer-api`) written in ES modules and bundled with `esbuild` to CommonJS for deployment (using the AWS SDK v3 provided by the Lambda runtime).

## Run unit tests

```powershell
cd backend
npm test
```

## Generate a sample certificate PDF

```powershell
cd backend
npm run sample
```

Writes `backend/tmp/sample.pdf` so you can inspect the layout and scan the test QR code.

## Build deployment zip packages

```powershell
cd backend
npm run build
```

Creates `backend/dist/verify-api.zip` and `backend/dist/issuer-api.zip` with `index.js` at the zip root.

## Fetch a Cognito ID token for API testing

API Gateway's JWT authorizer validates the Cognito **ID token**. Set your pool/client env vars and run:

```powershell
cd backend
$env:USER_POOL_ID = "ap-southeast-2_XXXXXXXXX"
$env:CLIENT_ID = "your-app-client-id"
npm run token
```
