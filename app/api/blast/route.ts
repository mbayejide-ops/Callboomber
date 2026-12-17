import { NextRequest, NextResponse } from 'next/server';

// JusCall Global API Base URL
// যদি আপনার ড্যাশবোর্ডে অন্য URL দেখায়, তবে সেটি বসান (যেমন: api.justcall.com)
const JUSCALL_BASE_URL = 'https://api.juscall.global';

async function getJusCallAccessToken() {
  const email = process.env.JUSCALL_EMAIL;
  const password = process.env.JUSCALL_PASSWORD;
  const clientId = process.env.JUSCALL_CLIENT_ID;
  const clientSecret = process.env.JUSCALL_CLIENT_SECRET;

  if (!email || !password || !clientId || !clientSecret) {
    throw new Error('Missing Env Vars. Check Vercel Environment Variables.');
  }

  console.log(`[Auth] Requesting token for: ${email}`);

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
      // এখানে ঠিক কোন এরর আসছে তা দেখা যাবে
      throw new Error(`Auth Failed: ${response.status} - ${JSON.stringify(data)}`);
    }

    return data.access_token;
  } catch (error: any) {
    console.error('[Auth] Error Details:', error.message);
    throw error;
  }
}

async function fetchWithRetry(url: string, options: RequestInit, retries = 3, delay = 1000) {
  for (let i = 0; i < retries; i++) {
    try {
      return await fetch(url, options);
    } catch (error: any) {
      if (i === retries - 1) throw error;
      console.warn(`[Network] Fetch failed, retrying in ${delay}ms (Attempt ${i + 1}/${retries}): ${error.message}`);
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

    // ১. টোকেন আনা
    const token = await getJusCallAccessToken();
    console.log('[Auth] Token acquired successfully.');

    // ২. 'from' নাম্বার ডিসাইন
    const finalFrom = from || process.env.JUSCALL_FROM_NUMBER;
    
    if (!finalFrom) {
      return NextResponse.json({ 
        error: 'No "from" number specified. Set JUSCALL_FROM_NUMBER in environment variables.' 
      }, { status: 400 });
    }

    // ৩. কল পে-লোড
    const callPayload = {
      to: phone,
      from: finalFrom,
    };

    console.log(`[Call] Initiating call from ${finalFrom} to ${phone}`);

    // ৪. কল ইনিশিয়েট (Retry সহ)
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

    const resultText = await callResponse.text();
    let result: any = {};
    try {
      result = JSON.parse(resultText);
    } catch (e) {
      result = { rawText: resultText };
    }

    if (!callResponse.ok) {
      console.error('[Call] API Error:', callResponse.status, result);
      return NextResponse.json({ 
        error: `JusCall API returned ${callResponse.status}`, 
        details: result 
      }, { status: callResponse.status });
    }

    // ৫. সাকসেস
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
