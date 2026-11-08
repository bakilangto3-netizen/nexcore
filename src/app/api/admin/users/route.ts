import { NextResponse } from "next/server";
import { createClient, type User } from "@supabase/supabase-js";

export const dynamic = "force-dynamic";

function getAdminClient() {
  const url = process.env.NEXT_PUBLIC_SUPABASE_URL || process.env.SUPABASE_URL;
  const serviceKey = process.env.SUPABASE_SERVICE_ROLE_KEY;
  if (!url || !serviceKey) return null;
  return createClient(url, serviceKey, {
    auth: { autoRefreshToken: false, persistSession: false },
  });
}

async function authorize(request: Request) {
  const client = getAdminClient();
  if (!client) return { client: null, caller: null, response: NextResponse.json({ error: "Admin service is not configured." }, { status: 503 }) };

  const authorization = request.headers.get("authorization") || "";
  const token = authorization.startsWith("Bearer ") ? authorization.slice(7) : "";
  if (!token) return { client: null, caller: null, response: NextResponse.json({ error: "Sign in is required." }, { status: 401 }) };

  const { data, error } = await client.auth.getUser(token);
  if (error || !data.user) return { client: null, caller: null, response: NextResponse.json({ error: "Your session is no longer valid. Sign in again." }, { status: 401 }) };
  if (data.user.app_metadata?.role !== "admin") return { client: null, caller: null, response: NextResponse.json({ error: "Administrator access required." }, { status: 403 }) };
  return { client, caller: data.user, response: null };
}

function machineLevel(save: Record<string, unknown> | undefined) {
  if (!save) return 1;
  const n = (key: string, fallback: number) => Number(save[key] ?? fallback);
  return Math.max(
    1,
    1 + Math.max(0, n("cores", 9) - 9) +
    Math.max(0, Math.round((n("clock", 2.6) - 2.6) / 0.15)) +
    Math.max(0, n("cooling", 2) - 2) +
    Math.max(0, n("power", 1) - 1) +
    Math.max(0, n("gpu", 1) - 1) +
    Math.max(0, n("memory", 1) - 1) +
    Math.max(0, n("bandwidth", 1) - 1) +
    Math.max(0, n("automation", 1) - 1) +
    Math.max(0, n("server_rack", 1) - 1) +
    Math.max(0, n("ai_core", 1) - 1) +
    Math.max(0, n("multiplier_level", 1) - 1)
  );
}

export async function GET(request: Request) {
  const auth = await authorize(request);
  if (auth.response) return auth.response;
  const client = auth.client!;

  const users: User[] = [];
  for (let page = 1; page <= 10; page += 1) {
    const { data, error } = await client.auth.admin.listUsers({ page, perPage: 100 });
    if (error) return NextResponse.json({ error: "Could not load account directory." }, { status: 502 });
    users.push(...data.users);
    if (data.users.length < 100) break;
  }

  const ids = users.map((item) => item.id);
  if (!ids.length) return NextResponse.json({ users: [] });

  const [profilesResult, savesResult, presenceResult, withdrawalsResult] = await Promise.all([
    client.from("profiles").select("user_id,display_name,banned,created_at").in("user_id", ids),
    client.from("game_saves").select("user_id,coins,cores,clock,cooling,power,gpu,memory,bandwidth,automation,server_rack,ai_core,multiplier_level,total_earned").in("user_id", ids),
    client.from("player_presence").select("user_id,last_seen_at").in("user_id", ids),
    client.from("withdrawal_requests").select("id,user_id,method,reference_value,status,created_at,reviewed_at,account_label,receipt_object_path,receipt_uploaded_at").in("user_id", ids).order("created_at", { ascending: false }).limit(500),
  ]);

  if (profilesResult.error || savesResult.error || presenceResult.error || withdrawalsResult.error) {
    return NextResponse.json({ error: "The account directory could not be synchronized." }, { status: 502 });
  }

  const profiles = new Map((profilesResult.data || []).map((item) => [item.user_id, item]));
  const saves = new Map((savesResult.data || []).map((item) => [item.user_id, item as unknown as Record<string, unknown>]));
  const presence = new Map((presenceResult.data || []).map((item) => [item.user_id, item]));
  const withdrawals = new Map<string, typeof withdrawalsResult.data>();
  for (const item of withdrawalsResult.data || []) {
    const current = withdrawals.get(item.user_id) || [];
    current.push(item);
    withdrawals.set(item.user_id, current);
  }

  const result = users.map((account) => {
    const profile = profiles.get(account.id);
    const save = saves.get(account.id);
    const accountWithdrawals = withdrawals.get(account.id) || [];
    return {
      id: account.id,
      email: account.email || "",
      username: profile?.display_name || String(account.user_metadata?.display_name || account.email?.split("@")[0] || "Operator"),
      role: account.app_metadata?.role === "admin" ? "admin" : "member",
      banned: Boolean(profile?.banned),
      registeredAt: account.created_at,
      lastSignInAt: account.last_sign_in_at || null,
      lastSeenAt: presence.get(account.id)?.last_seen_at || null,
      credits: Number(save?.coins || 0),
      totalEarned: Number(save?.total_earned || 0),
      machineLevel: machineLevel(save),
      withdrawals: accountWithdrawals,
      withdrawalCount: accountWithdrawals.length,
    };
  });

  return NextResponse.json({ users: result });
}

export async function POST(request: Request) {
  const auth = await authorize(request);
  if (auth.response) return auth.response;
  const client = auth.client!;
  const caller = auth.caller!;

  let body: { action?: string; userId?: string; role?: string; email?: string };
  try {
    body = await request.json();
  } catch {
    return NextResponse.json({ error: "Invalid request body." }, { status: 400 });
  }

  const userId = String(body.userId || "");
  if (!/^[0-9a-f]{8}-[0-9a-f]{4}-[1-5][0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}$/i.test(userId)) {
    return NextResponse.json({ error: "Choose a valid player account." }, { status: 400 });
  }
  if (userId === caller.id) {
    return NextResponse.json({ error: "You cannot change your own administrator role or email from this control." }, { status: 400 });
  }

  const { data: targetData, error: targetError } = await client.auth.admin.getUserById(userId);
  if (targetError || !targetData.user) return NextResponse.json({ error: "Player account not found." }, { status: 404 });
  const target = targetData.user;

  if (body.action === "role") {
    const nextRole = body.role === "admin" ? "admin" : body.role === "member" ? "member" : "";
    if (!nextRole) return NextResponse.json({ error: "Choose Member or Admin." }, { status: 400 });

    const currentRole = target.app_metadata?.role === "admin" ? "admin" : "member";
    if (currentRole === "admin" && nextRole === "member") {
      let adminCount = 0;
      for (let page = 1; page <= 10; page += 1) {
        const { data, error } = await client.auth.admin.listUsers({ page, perPage: 100 });
        if (error) return NextResponse.json({ error: "Could not verify administrator count." }, { status: 502 });
        adminCount += data.users.filter((item) => item.app_metadata?.role === "admin").length;
        if (data.users.length < 100) break;
      }
      if (adminCount <= 1) return NextResponse.json({ error: "The last administrator cannot be demoted." }, { status: 409 });
    }

    const { data, error } = await client.auth.admin.updateUserById(userId, {
      app_metadata: { ...(target.app_metadata || {}), role: nextRole },
    });
    if (error || !data.user) return NextResponse.json({ error: error?.message || "Role update failed." }, { status: 502 });
    await client.from("admin_action_logs").insert({
      actor_id: caller.id,
      target_user_id: userId,
      action: "role_updated",
      details: { from: currentRole, to: nextRole },
    });
    return NextResponse.json({ success: true, role: nextRole });
  }

  if (body.action === "email") {
    const email = String(body.email || "").trim().toLowerCase();
    if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email) || email.length > 254) {
      return NextResponse.json({ error: "Enter a valid email address." }, { status: 400 });
    }
    if (email === target.email?.toLowerCase()) {
      return NextResponse.json({ error: "That is already the current email." }, { status: 400 });
    }
    const { data, error } = await client.auth.admin.updateUserById(userId, { email });
    if (error || !data.user) return NextResponse.json({ error: error?.message || "Email update failed." }, { status: 502 });
    await client.from("admin_action_logs").insert({
      actor_id: caller.id,
      target_user_id: userId,
      action: "email_updated",
      details: { previous_email: target.email || null, new_email: email },
    });
    return NextResponse.json({ success: true, email: data.user.email || email });
  }

  return NextResponse.json({ error: "Unsupported admin action." }, { status: 400 });
}
