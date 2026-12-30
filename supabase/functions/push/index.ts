// Fans out a web push for each new Clubhouse post.
// Called by the posts_push trigger (pg_net) with a shared secret header; JWT verification is off.
import "jsr:@supabase/functions-js/edge-runtime.d.ts";
import { createClient } from "npm:@supabase/supabase-js@2";
import webpush from "npm:web-push@3.6.7";

const admin = createClient(Deno.env.get("SUPABASE_URL")!, Deno.env.get("SUPABASE_SERVICE_ROLE_KEY")!, {
  auth: { persistSession: false },
});

type Sub = { id: string; golfer_id: string; endpoint: string; keys: { p256dh: string; auth: string }; scores_only: boolean };

Deno.serve(async (req) => {
  const { data: cfgRows } = await admin.rpc("push_config");
  const cfg = cfgRows?.[0];
  if (!cfg || req.headers.get("x-hook-secret") !== cfg.hook_secret) return new Response("forbidden", { status: 403 });

  const { post_id } = await req.json();
  const { data: post } = await admin.from("posts").select("*").eq("id", post_id).single();
  if (!post) return new Response("no post", { status: 404 });

  const isScore = post.kind === "score_update";
  let title = "⛳ Score Update";
  const articleId: string | null = post.article_id ?? null;
  if (articleId) title = "📰 New article";
  else if (!isScore) {
    const { data: g } = post.author_id
      ? await admin.from("golfers").select("first_name, last_name, nickname").eq("id", post.author_id).single()
      : { data: null };
    const name = g ? (g.nickname || [g.first_name, g.last_name].filter(Boolean).join(" ")) : "Someone";
    title = `💬 ${name} in the Clubhouse`;
  }
  const body = (post.body?.replace(articleId ? /^New article: / : /^$/, "") || (post.image_path ? "📷 Posted a photo" : "")).slice(0, 180);
  const payload = JSON.stringify({ title, body, url: articleId ? `/news/${articleId}` : "/wall", tag: isScore ? `score-${post.id}` : `post-${post.id}` });

  let q = admin.from("push_subscriptions").select("id, golfer_id, endpoint, keys, scores_only");
  if (post.author_id) q = q.neq("golfer_id", post.author_id);
  const { data: subs } = await q;

  webpush.setVapidDetails(cfg.subject, cfg.vapid_public, cfg.vapid_private);
  const targets = ((subs ?? []) as Sub[]).filter((s) => isScore || !s.scores_only);
  const dead: string[] = [];
  await Promise.all(
    targets.map(async (s) => {
      try {
        await webpush.sendNotification({ endpoint: s.endpoint, keys: s.keys }, payload, { TTL: 3600, urgency: "high" });
      } catch (e) {
        const code = (e as { statusCode?: number }).statusCode;
        if (code === 404 || code === 410) dead.push(s.id);
      }
    }),
  );
  if (dead.length) await admin.from("push_subscriptions").delete().in("id", dead);
  return Response.json({ sent: targets.length - dead.length, pruned: dead.length });
});
