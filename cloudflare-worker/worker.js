/**
 * Cloudflare Worker اختياري وآمن (مجاني 100%)
 * يتيح استيراد بكجات تلجرام داخل GitHub Pages بدون قيود CORS
 * وبدون تسريب أو كشف TELEGRAM_BOT_TOKEN للمتصفح إطلاقاً!
 *
 * طريقة النشر:
 * 1) افتح https://dash.cloudflare.com -> Workers & Pages -> Create Worker
 * 2) الصق هذا الكود ثم Deploy
 * 3) من Settings -> Variables and Secrets:
 *    - أضف Secret باسم TELEGRAM_BOT_TOKEN (من @BotFather)
 *    - (اختياري ومُفضّل) أضف متغير ALLOWED_ORIGIN بقيمة رابط موقعك مثلاً: https://n911t.github.io
 * 4) انسخ رابط الـ Worker وضعه في إعدادات استيراد البكجات داخل التطبيق.
 */

const PACK_NAME_RE = /^[A-Za-z][A-Za-z0-9_]{2,63}$/;
const FILE_ID_RE = /^[A-Za-z0-9_-]{10,200}$/;

function getCorsHeaders(request, env) {
  const origin = request.headers.get('Origin') || '';
  const allowed = (env.ALLOWED_ORIGIN || 'https://n911t.github.io')
    .split(',')
    .map((s) => s.trim())
    .filter(Boolean);

  const allowOrigin =
    allowed.includes('*')
      ? '*'
      : allowed.includes(origin)
        ? origin
        : allowed[0];

  return {
    'Access-Control-Allow-Origin': allowOrigin,
    'Access-Control-Allow-Methods': 'GET, OPTIONS',
    'Access-Control-Allow-Headers': 'Content-Type',
    'Vary': 'Origin',
    'X-Content-Type-Options': 'nosniff',
  };
}

export default {
  async fetch(request, env) {
    const corsHeaders = getCorsHeaders(request, env);

    if (request.method === 'OPTIONS') {
      return new Response(null, { headers: corsHeaders });
    }
    if (request.method !== 'GET') {
      return new Response(JSON.stringify({ error: 'Method not allowed' }), {
        status: 405,
        headers: { ...corsHeaders, 'Content-Type': 'application/json' },
      });
    }

    const token = env.TELEGRAM_BOT_TOKEN;
    const reqUrl = new URL(request.url);
    const packName = reqUrl.searchParams.get('pack');
    const fileId = reqUrl.searchParams.get('file');

    // Enforce origin check when ALLOWED_ORIGIN is configured (non-wildcard)
    const origin = request.headers.get('Origin');
    if (origin && env.ALLOWED_ORIGIN && env.ALLOWED_ORIGIN !== '*') {
      const allowedList = env.ALLOWED_ORIGIN.split(',').map((s) => s.trim());
      if (!allowedList.includes(origin)) {
        return new Response(JSON.stringify({ error: 'Origin not allowed' }), {
          status: 403,
          headers: { ...corsHeaders, 'Content-Type': 'application/json' },
        });
      }
    }

    // Mode 1: Fetch Telegram sticker pack metadata WITHOUT exposing the bot token
    if (packName) {
      if (!token) {
        return new Response(JSON.stringify({ error: 'TELEGRAM_BOT_TOKEN is not configured' }), {
          status: 500,
          headers: { ...corsHeaders, 'Content-Type': 'application/json' },
        });
      }
      if (!PACK_NAME_RE.test(packName)) {
        return new Response(JSON.stringify({ error: 'Invalid Telegram pack name' }), {
          status: 400,
          headers: { ...corsHeaders, 'Content-Type': 'application/json' },
        });
      }

      const apiResp = await fetch(
        `https://api.telegram.org/bot${token}/getStickerSet?name=${encodeURIComponent(packName)}`
      );
      const data = await apiResp.json();
      if (!data.ok) {
        return new Response(JSON.stringify({ error: data.description || 'Failed to fetch pack' }), {
          status: 400,
          headers: { ...corsHeaders, 'Content-Type': 'application/json' },
        });
      }

      // Return opaque Worker ?file=<file_id> URLs — bot token NEVER leaves Cloudflare!
      const stickers = (data.result.stickers || []).slice(0, 40).map((s) => ({
        file_id: s.file_id,
        emoji: s.emoji,
        is_animated: Boolean(s.is_animated),
        is_video: Boolean(s.is_video),
        url: `${reqUrl.origin}/?file=${encodeURIComponent(s.file_id)}`,
      }));

      return new Response(
        JSON.stringify({ title: data.result.title, name: data.result.name, stickers }),
        { headers: { ...corsHeaders, 'Content-Type': 'application/json' } }
      );
    }

    // Mode 2: Safely stream a Telegram sticker file by file_id (no token leak, no open proxy!)
    if (fileId) {
      if (!token) {
        return new Response('TELEGRAM_BOT_TOKEN is not configured', {
          status: 500,
          headers: corsHeaders,
        });
      }
      if (!FILE_ID_RE.test(fileId)) {
        return new Response('Invalid file_id', { status: 400, headers: corsHeaders });
      }

      const gf = await fetch(
        `https://api.telegram.org/bot${token}/getFile?file_id=${encodeURIComponent(fileId)}`
      );
      const gfj = await gf.json();
      const fp = gfj.result?.file_path;
      if (!gfj.ok || !fp || fp.includes('..') || !fp.startsWith('stickers/')) {
        return new Response('Sticker file not available', { status: 404, headers: corsHeaders });
      }

      const upstream = await fetch(`https://api.telegram.org/file/bot${token}/${fp}`);
      if (!upstream.ok) {
        return new Response('Failed to download sticker', { status: 502, headers: corsHeaders });
      }

      const headers = new Headers(corsHeaders);
      headers.set('Content-Type', upstream.headers.get('Content-Type') || 'application/octet-stream');
      headers.set('Cache-Control', 'public, max-age=86400');
      return new Response(upstream.body, { status: 200, headers });
    }

    return new Response(
      JSON.stringify({ ok: true, usage: '?pack=TELEGRAM_PACK_NAME (token stays server-side)' }),
      { headers: { ...corsHeaders, 'Content-Type': 'application/json' } }
    );
  },
};
