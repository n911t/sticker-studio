/**
 * Cloudflare Worker اختياري (مجاني 100%)
 * يتيح استيراد بكجات تلجرام وروابط الصور الخارجية داخل GitHub Pages بدون قيود CORS
 * وبدون تعريض Telegram Bot Token في المتصفح!
 *
 * طريقة النشر (دقيقتين):
 * 1) افتح https://dash.cloudflare.com -> Workers & Pages -> Create Worker
 * 2) الصق هذا الكود ثم Deploy
 * 3) من Settings -> Variables -> أضف Secret باسم TELEGRAM_BOT_TOKEN (من @BotFather)
 * 4) انسخ رابط الـ Worker وضعه في إعدادات استيراد البكجات داخل التطبيق.
 */

export default {
  async fetch(request, env) {
    const corsHeaders = {
      'Access-Control-Allow-Origin': '*',
      'Access-Control-Allow-Methods': 'GET, OPTIONS',
      'Access-Control-Allow-Headers': 'Content-Type',
    };

    if (request.method === 'OPTIONS') {
      return new Response(null, { headers: corsHeaders });
    }

    const reqUrl = new URL(request.url);
    const packName = reqUrl.searchParams.get('pack');
    const proxyUrl = reqUrl.searchParams.get('url');

    // Mode 1: Fetch Telegram sticker pack metadata + direct proxied image URLs
    if (packName) {
      const token = env.TELEGRAM_BOT_TOKEN;
      if (!token) {
        return new Response(JSON.stringify({ error: 'TELEGRAM_BOT_TOKEN is not configured' }), {
          status: 500,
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

      const stickers = await Promise.all(
        (data.result.stickers || []).slice(0, 40).map(async (s) => {
          const gf = await fetch(
            `https://api.telegram.org/bot${token}/getFile?file_id=${encodeURIComponent(s.file_id)}`
          );
          const gfj = await gf.json();
          const fp = gfj.result?.file_path;
          return {
            file_id: s.file_id,
            emoji: s.emoji,
            is_animated: s.is_animated,
            is_video: s.is_video,
            url: fp
              ? `${reqUrl.origin}/?url=${encodeURIComponent(
                  `https://api.telegram.org/file/bot${token}/${fp}`
                )}`
              : '',
          };
        })
      );

      return new Response(
        JSON.stringify({ title: data.result.title, name: data.result.name, stickers }),
        { headers: { ...corsHeaders, 'Content-Type': 'application/json' } }
      );
    }

    // Mode 2: CORS proxy for downloading direct image/zip URLs
    if (proxyUrl) {
      let target;
      try {
        target = new URL(proxyUrl);
      } catch {
        return new Response('Invalid URL', { status: 400, headers: corsHeaders });
      }
      if (!['http:', 'https:'].includes(target.protocol)) {
        return new Response('Unsupported protocol', { status: 400, headers: corsHeaders });
      }
      const upstream = await fetch(target.toString());
      const headers = new Headers(corsHeaders);
      headers.set('Content-Type', upstream.headers.get('Content-Type') || 'application/octet-stream');
      return new Response(upstream.body, { status: upstream.status, headers });
    }

    return new Response(
      JSON.stringify({ ok: true, usage: '?pack=TELEGRAM_PACK_NAME or ?url=https://...' }),
      { headers: { ...corsHeaders, 'Content-Type': 'application/json' } }
    );
  },
};
