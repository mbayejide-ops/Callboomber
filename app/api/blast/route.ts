import { NextRequest, NextResponse } from 'next/server';

// JusCall Global API Base URL
const JUSCALL_BASE_URL = 'https://api.juscall.global';

// Helper to get Access Token from JusCall Global
async function getJusCallAccessToken() {
  const email = process.env.JUSCALL_EMAIL;
  const password = process.env.JUSCALL_PASSWORD;
  const clientId = process.env.JUSCALL_CLIENT_ID;
  const clientSecret = process.env.JUSCALL_CLIENT_SECRET;

  if (!email || !password || !clientId || !clientSecret) {
    throw new Error('Missing JusCall environment variables. Check .env.local or Vercel Env Vars.');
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

// Main API Route
export async function POST(req: NextRequest) {
  try {
    const { phone, from } = await req.json();

    if (!phone) {
      return NextResponse.json({ error: 'Phone number is required' }, { status: 400 });
    }

    // 1. Get Token
    const token = await getJusCallAccessToken();

    // 2. Determine 'from' number
    // If 'from' is not provided in request, use env var
    const finalFrom = from || process.env.JUSCALL_FROM_NUMBER;
    
    if (!finalFrom) {
      return NextResponse.json({ 
        error: 'No "from" number specified. Set JUSCALL_FROM_NUMBER in environment variables or pass "from" in request.' 
      }, { status: 400 });
    }

    // 3. Prepare Call Payload
    // JusCall Global API v1 usually expects 'to' and 'from'
    const callPayload = {
      to: phone,
      from: finalFrom,
      // direction is often implicit for POST /calls, but can be added if needed
      // direction: 'outbound', 
    };

    console.log(`Initiating call from ${finalFrom} to ${phone}`);

    // 4. Initiate Call via JusCall Global API
    const callResponse = await fetch(`${JUSCALL_BASE_URL}/api/v1/calls`, {
      method: 'POST',
      headers: {
        'Authorization': `Bearer ${token}`,
        'Content-Type': 'application/json',
      },
      body: JSON.stringify(callPayload),
    });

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
