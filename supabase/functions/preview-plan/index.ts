import { extractWithClaude, transcribeWithClaude } from './claude.ts';
import { createPreviewHandler } from './handler.ts';

const model = Deno.env.get('ANTHROPIC_IMPORT_MODEL') ?? 'claude-haiku-5-5';

function apiKey() {
  const key = Deno.env.get('ANTHROPIC_API_KEY');
  if (!key) throw new Error('Missing model configuration');
  return key;
}

Deno.serve(createPreviewHandler({
  supabaseUrl: Deno.env.get('SUPABASE_URL') ?? '',
  anonKey: Deno.env.get('SUPABASE_ANON_KEY') ?? '',
  extract: (days, lines) => extractWithClaude(apiKey(), model, days, lines),
  transcribe: (image) => transcribeWithClaude(apiKey(), model, image),
}));
