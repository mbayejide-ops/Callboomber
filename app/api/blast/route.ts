import { NextRequest, NextResponse } from 'next/server';

// CHANGE THIS IF YOUR DASHBOARD SHOWS A DIFFERENT BASE URL
const JUSCALL_BASE_URL = 'https://api.juscall.global';

async function getJusCallAccessToken() {
  const email = process.env.JUSCALL_EMAIL;
  const password = process.env.JUSCALL_PASSWORD;
  const clientId = process.env.JUSCALL_CLIENT_ID;
  const clientSecret = process.env.JUSCALL_CLIENT_SECRET;

  if (!email || !password || !clientId || !clientSecret) {
    throw new Error('Missing Env Vars. Check Vercel Environment Variables.');
  }

  console.log(`[Auth] Requesting token from ${JUSCALL_BASE_URL}/oauth/token`);

  try {
    const response = await fetch(`${JUSCALL_BASE_URL}/oauth/token`, {
      method: 'POST',
      headers: {
        'Content-Type': 'application/x-www-form-urlencoded',
      },
      body: new URLSearchParams({
        grant_type: 'password',
        username: email,
        password: password,
        client_id: clientId,
        client_secret: clientSecret,
      }).toString(),
    });

    const text = await response.text();
    let data: any = {};
    try {
      data = JSON.parse(text);
    } catch (e) {
      data = { rawText: text };
    }

    if (!response.ok) {
      throw new Error(`Auth Failed: ${response.status} - ${JSON.stringify(data)}`);
    }

    return data.access_token;
  } catch (error: any) {
    console.error('[Auth] Error:', error.message);
    throw error;
  }
}

// Diagnostic Fetch Wrapper
async function diagnosticFetch(url: string, options: RequestInit) {
  try {
    const response = await fetch(url, options);
    return { response, error: null };
  } catch (err: any) {
    // Capture the specific network error code
    const errorCode = err.cause?.code || err.code || err.message;
    return { response: null, error: `Network Error: ${errorCode}` };
  }
}

export async function POST(req: NextRequest) {
  try {
    const { phone, from } = await req.json();

    if (!phone) {
      return NextResponse.json({ error: 'Phone number is required' }, { status: 400 });
    }

    // 1. Get Token
    const token = await getJusCallAccessToken();
    console.log('[Auth] Token acquired.');

    // 2. Determine 'from' number
    const finalFrom = from || process.env.JUSCALL_FROM_NUMBER;
    if (!finalFrom) {
      return NextResponse.json({ error: 'No "from" number specified.' }, { status: 400 });
    }

    // 3. Prepare Call Payload
    const callPayload = {
      to: phone,
      from: finalFrom,
    };

    console.log(`[Call] Sending request to ${JUSCALL_BASE_URL}/api/v1/calls`);

    // 4. Initiate Call
    const { response, error } = await diagnosticFetch(
      `${JUSCALL_BASE_URL}/api/v1/calls`,
      {
        method: 'POST',
        headers: {
          'Authorization': `Bearer ${token}`,
          'Content-Type': 'application/json',
        },
        body: JSON.stringify(callPayload),
      }
    );

    // Handle Network Error (fetch failed)
    if (error) {
      return NextResponse.json({ 
        error: 'Network Failure', 
        details: error, 
        hint: 'Check if JUSCALL_BASE_URL is correct. Try https://api.justcall.com if this fails.' 
      }, { status: 502 });
    }

    const resultText = await response!.text();
    let result: any = {};
    try {
      result = JSON.parse(resultText);
    } catch (e) {
      result = { rawText: resultText };
    }

    if (!response!.ok) {
      console.error('[Call] API Error:', response!.status, result);
      return NextResponse.json({ 
        error: `JusCall API returned ${response!.status}`, 
        details: result 
      }, { status: response!.status });
    }

    // 5. Return Success
    return NextResponse.json({ 
      success: true, 
      callId: result.id, 
      message: `Call initiated to ${phone}` 
    });

  } catch (error: any) {
    console.error('[Server] Error:', error);
    return NextResponse.json({ error: 'Server Error', message: error.message }, { status: 500 });
  }
}
