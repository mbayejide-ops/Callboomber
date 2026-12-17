import { NextRequest, NextResponse } from 'next/server';

// JusCall Global API Base URL
// CHANGE THIS IF YOUR DASHBOARD SHOWS A DIFFERENT ENDPOINT
const JUSCALL_BASE_URL = 'https://api.juscall.global';

async function getJusCallAccessToken() {
  const email = process.env.JUSCALL_EMAIL;
  const password = process.env.JUSCALL_PASSWORD;
  const clientId = process.env.JUSCALL_CLIENT_ID;
  const clientSecret = process.env.JUSCALL_CLIENT_SECRET;

  if (!email || !password || !clientId || !clientSecret) {
    throw new Error('Missing JusCall environment variables. Check Vercel Env Vars.');
  }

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

    if (!response.ok) {
      const errorText = await response.text();
      throw new Error(`Auth Failed: ${response.status} - ${errorText}`);
    }

    const data = await response.json();
    return data.access_token;
  } catch (error: any) {
    console.error('Auth Error:', error.message);
    throw error;
  }
}

async function fetchWithRetry(url: string, options: RequestInit, retries = 3, delay = 500) {
  for (let i = 0; i < retries; i++) {
    try {
      return await fetch(url, options);
    } catch (error: any) {
      if (i === retries - 1) throw error;
      console.warn(`Fetch failed, retrying in ${delay}ms (Attempt ${i + 1}/${retries}): ${error.message}`);
      await new Promise(res => setTimeout(res, delay));
    }
  }
  throw new Error('Max retries exceeded');
}

export async function POST(req: NextRequest) {
  try {
    const { phone, from } = await req.json();

    if (!phone) {
      return NextResponse.json({ error: 'Phone number is required' }, { status: 400 });
    }

    // 1. Get Token
    const token = await getJusCallAccessToken();

    // 2. Determine 'from' number
    const finalFrom = from || process.env.JUSCALL_FROM_NUMBER;
    
    if (!finalFrom) {
      return NextResponse.json({ 
        error: 'No "from" number specified. Set JUSCALL_FROM_NUMBER in environment variables or pass "from" in request.' 
      }, { status: 400 });
    }

    // 3. Prepare Call Payload
    const callPayload = {
      to: phone,
      from: finalFrom,
    };

    console.log(`Initiating call from ${finalFrom} to ${phone} via ${JUSCALL_BASE_URL}`);

    // 4. Initiate Call via JusCall Global API with Retry
    const callResponse = await fetchWithRetry(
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

    const result = await callResponse.json();

    if (!callResponse.ok) {
      console.error('JusCall API Error:', callResponse.status, result);
      return NextResponse.json({ 
        error: `JusCall API returned ${callResponse.status}`, 
        details: result 
      }, { status: callResponse.status });
    }

    // 5. Return Success
    return NextResponse.json({ 
      success: true, 
      callId: result.id, 
      message: `Call initiated to ${phone}` 
    });

  } catch (error: any) {
    console.error('Server Error:', error);
    return NextResponse.json({ error: 'Server Error', message: error.message }, { status: 500 });
  }
}
