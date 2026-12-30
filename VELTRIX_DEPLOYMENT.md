# VELTRIX deployment

Configure these server-only environment variables in the Vercel project:

- `VELTRIX_BASE_URL`: HTTPS base URL for the VELTRIX deployment, for example `https://api.example.com`.
- `VELTRIX_SOURCE_CREDENTIAL`: credential supplied by the VELTRIX operator after source registration.
- `VELTRIX_API_TIMEOUT_MS`: optional upstream timeout in milliseconds; defaults to `10000` and is limited to 1000-30000.

Do not prefix these variables with `VITE_` and do not add the credential to repository files.

In Vercel:

1. Open Project Settings > Environment Variables.
2. Add the variables for Production, Preview, and/or Development as appropriate.
3. Redeploy the project after changing environment variables.
4. Verify `POST /api/leads` on the deployed domain without exposing any credential.

The live endpoint is only verified after VELTRIX confirms the source registration, credential, and successful 201/200 persistence response.
