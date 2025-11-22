import { NextRequest } from 'next/server';

// Runtime edge if desired; comment out if not needed
export const runtime = 'nodejs';

function extractJsonCandidate(text: string): any {
  // Attempt direct parse first
  try { return JSON.parse(text); } catch {}
  // Extract first JSON object substring
  const match = text.match(/\{[\s\S]*\}/);
  if (match) {
    try { return JSON.parse(match[0]); } catch {}
  }
  throw new Error('Unable to parse JSON from Gemini response');
}

export async function POST(req: NextRequest) {
  try {
    const body = await req.json();
    const dish: string | undefined = body?.dish;
    console.log('Gemini API route called with dish:', dish);
    if (!dish) {
      return new Response(JSON.stringify({ error: 'Missing dish' }), { status: 400 });
    }
    const apiKey = process.env.GEMINI_API_KEY;
    console.log('API Key present:', !!apiKey);
    if (!apiKey) {
      return new Response(JSON.stringify({ error: 'Server missing GEMINI_API_KEY' }), { status: 500 });
    }

    const prompt = `IMPORTANT: If "${dish}" is NOT a valid dish or food item (e.g., random words, nonsense, objects, concepts that cannot be cooked), respond with EXACTLY this single line: INVALID_DISH_NAME

If "${dish}" IS a valid dish or food item, provide a detailed recipe as a single JSON object with these fields:
{
"dish": "<dish name>",
"ingredients": [
{"name": "ingredient name", "quantity": "exact quantity string"}
],
"steps": [
{"task": "clear step instruction", "time": "time string or 0 if none"}
]
}
Return only valid JSON (no extra commentary) or INVALID_DISH_NAME (nothing else).`;

    const geminiUrl = `https://generativelanguage.googleapis.com/v1beta/models/gemini-2.5-flash-lite:generateContent?key=${apiKey}`;
    console.log('Calling Gemini API...');
    const geminiRes = await fetch(geminiUrl,
      {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          contents: [
            { parts: [{ text: prompt }] }
          ]
        })
      });

    if (!geminiRes.ok) {
      const detail = await geminiRes.text();
      console.error('Gemini API error:', geminiRes.status, detail);
      return new Response(JSON.stringify({ error: 'Gemini API error', status: geminiRes.status, detail }), { status: 502 });
    }
    const geminiJson = await geminiRes.json();
    console.log('Gemini raw response:', JSON.stringify(geminiJson, null, 2));
    const rawText: string | undefined = geminiJson?.candidates?.[0]?.content?.parts?.[0]?.text;
    console.log('Extracted text from Gemini:', rawText);
    if (!rawText) {
      return new Response(JSON.stringify({ error: 'No text returned from Gemini' }), { status: 502 });
    }

    // Check if Gemini returned invalid dish response
    if (rawText.trim() === 'INVALID_DISH_NAME') {
      console.log('Gemini identified invalid dish name');
      return new Response(JSON.stringify({ error: 'INVALID_DISH_NAME' }), { status: 400 });
    }

    let parsed;
    try {
      parsed = extractJsonCandidate(rawText);
      console.log('Parsed recipe JSON:', JSON.stringify(parsed, null, 2));
    } catch (e) {
      console.error('Failed to extract JSON:', e);
      return new Response(JSON.stringify({ error: 'Invalid JSON in model output', raw: rawText }), { status: 422 });
    }

    // Basic shape validation
    if (!parsed.dish || !Array.isArray(parsed.ingredients) || !Array.isArray(parsed.steps)) {
      console.error('Recipe validation failed:', parsed);
      return new Response(JSON.stringify({ error: 'JSON missing required fields', raw: parsed }), { status: 422 });
    }

    console.log('✅ Returning valid recipe to client');
    return new Response(JSON.stringify(parsed), { status: 200, headers: { 'Content-Type': 'application/json' } });
  } catch (e: any) {
    return new Response(JSON.stringify({ error: 'Unexpected server error', detail: e?.message }), { status: 500 });
  }
}
