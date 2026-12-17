import { NextRequest, NextResponse } from 'next/server';

// Configuration
const JUSCALL_BASE_URL = 'https://api.juscall.global';

// Helper to get Access Token
async function getJusCallAccessToken() {
  const email = process.env.JUSCALL_EMAIL;
  const password = process.env.JUSCALL_PASSWORD;
  const clientId = process.env.JUSCALL_CLIENT_ID;
  const clientSecret = process.env.JUSCALL_CLIENT_SECRET;

  // Fallback if env vars are not set (for local dev if you hardcoded them)
  const finalEmail = email || 'your_hardcoded_email';
  const finalPass = password || 'your_hardcoded_pass';
  const finalClientID = clientId || 'your_hardcoded_client_id';
  const finalClientSecret = clientSecret || 'your_hardcoded_secret';

  try {
    const response = await fetch(`${JUSCALL_BASE_URL}/oauth/token`, {
      method: 'POST',
      headers: {
        'Content-Type': 'application/x-www-form-urlencoded',
      },
      body: new URLSearchParams({
        grant_type: 'password',
        username: finalEmail,
        password: finalPass,
        client_id: finalClientID,
        client_secret: finalClientSecret,
      }).toString(),
    });

    if (!response.ok) {
      const errorText = await response.text();
      throw new Error(`Auth Failed: ${response.status} - ${errorText}`);
    }

    const data = await response.json();
    return data.access_token;
  } catch (error) {
    console.error('Error getting token:', error);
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

    // 2. Prepare Call Payload
    // 'from' is optional if you have a default number, but good to specify
    const callPayload = {
      to: phone,
      from: from || process.env.JUSCALL_FROM_NUMBER,
      direction: 'outbound',
      // You can add metadata if needed
      // metadata: { source: 'auto-blaster' }
    };

    // 3. Initiate Call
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
      return NextResponse.json({ error: 'API Call Failed', details: result }, { status: callResponse.status });
    }

    // 4. Return Success
    // 'result.id' is the call_id. If you want to force hangup after X seconds,
    // you would need to use this ID in a separate DELETE request.
    return NextResponse.json({ 
      success: true, 
      callId: result.id, 
      message: `Call initiated to ${phone}` 
    });

  } catch (error: any) {
    return NextResponse.json({ error: 'Server Error', message: error.message }, { status: 500 });
  }
}
