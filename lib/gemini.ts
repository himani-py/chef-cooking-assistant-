export interface GeminiRecipeResponse {
  dish: string;
  ingredients: { name: string; quantity: string }[];
  steps: { task: string; time: string | number }[];
}

export async function fetchRecipe(dish: string): Promise<GeminiRecipeResponse> {
  console.log('Fetching recipe for:', dish);
  const res = await fetch('/api/gemini', {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({ dish }),
  });
  console.log('Response status:', res.status);
  if (!res.ok) {
    const errorData = await res.json().catch(() => ({ error: 'Unknown error' }));
    console.error('Recipe fetch failed:', errorData);
    throw new Error(`Gemini request failed: ${res.status} - ${JSON.stringify(errorData)}`);
  }
  const data = await res.json();
  console.log('Recipe data received:', data);
  return data as GeminiRecipeResponse;
}
