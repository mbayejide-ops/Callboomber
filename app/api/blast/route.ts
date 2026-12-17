import { NextRequest, NextResponse } from 'next/server';

// JusCall Global API Base URL
const JUSCALL_BASE_URL = 'https://api.juscall.global';

// Helper to get Access Token from JusCall Global
async function getJusCallAccessToken() {
  // Use Env Vars if available, otherwise fallback to hardcoded values for local dev
  const email = process.env.JUSCALL_EMAIL || 'your_email@company.com';
  const password = process.env.JUSCALL_PASSWORD || 'your_strong_password';
  const clientId = process.env.JUSCALL_CLIENT_ID || 'your_client_id';
  const clientSecret = process.env.JUSCALL_CLIENT_SECRET || 'your_client_secret';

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
  } catch (error) {
    console.error('Error getting token from JusCall Global:', error);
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

    // 3. Initiate Call via JusCall Global API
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
    // 'result.id' is the call_id. 
    return NextResponse.json({ 
      success: true, 
      callId: result.id, 
      message: `Call initiated to ${phone} via JusCall Global` 
    });

  } catch (error: any) {
    return NextResponse.json({ error: 'Server Error', message: error.message }, { status: 500 });
  }
}
