# NEXCORE security and Cloudflare deployment

## Current protection status

The application now sends baseline security response headers from Next.js:

- X-Content-Type-Options: nosniff
- Referrer-Policy: strict-origin-when-cross-origin
- X-Frame-Options: DENY
- Permissions-Policy disables camera, microphone, and geolocation access
- Cross-Origin-Opener-Policy: same-origin-allow-popups preserves OAuth popup compatibility
- A restrictive Content-Security-Policy for framing, plugins, and base URLs
- Production-only HSTS

**Cloudflare is not active from this repository change alone.** The current public deployment uses a Vercel-owned *.vercel.app hostname. Cloudflare cannot proxy that hostname as a zone you control. A custom domain is required before Cloudflare can sit in front of NEXCORE.

## Put a custom domain behind Cloudflare

1. Add your own domain to the NEXCORE project in Vercel → Project → Settings → Domains.
2. Add that same domain as a site in Cloudflare and update the domain registrar's nameservers to the exact pair Cloudflare provides.
3. In Cloudflare → DNS, create the records Vercel requests. Common Vercel defaults are an apex A record to 76.76.21.21 and a www CNAME to cname.vercel-dns-0.com, but follow the values shown for this project in Vercel's Domains screen. Turn on the orange-cloud proxy for the web hostnames.
4. In Cloudflare → SSL/TLS, use Full (strict). Enable Always Use HTTPS after the Vercel domain is verified and the certificate is active.
5. In Cloudflare → Security, leave DDoS protection enabled (it is on by default for proxied traffic). Enable the managed WAF rules available on your plan. Start with normal security sensitivity and review Security Events before enabling aggressive challenges.
6. Add rate-limiting rules only for real, server-side paths that exist in the deployment. Example expression for an API route:

   http.host eq "YOUR_DOMAIN" and starts_with(http.request.uri.path, "/api/")

   Choose thresholds from observed legitimate traffic. Do not apply a low limit to the whole site or to long-lived game/realtime traffic.

## Important limits and bypass paths

- Only traffic sent through an orange-cloud proxied hostname receives Cloudflare edge protection. DNS-only records do not use the Cloudflare reverse proxy.
- The Vercel *.vercel.app deployment hostname remains a separate route that can bypass Cloudflare. Keep Vercel Firewall protections enabled for the project and its deployment hostnames as well.
- NEXCORE's browser talks directly to Supabase for authentication, database, and realtime traffic. Putting the website hostname behind Cloudflare does not automatically put the Supabase hostname behind Cloudflare. Configure Supabase Auth rate limits, CAPTCHA, row-level security, and database policies separately.
- Vercel supports Cloudflare's Verified Proxy Lite using the CF-Connecting-IP header, but Vercel advises caution with external reverse proxies because they add a network hop and affect the traffic visibility available to Vercel Firewall. Keep Vercel Firewall rules active even when Cloudflare is enabled.
- Never put a Supabase service-role key, Cloudflare API token, or other secret in browser code or a NEXT_PUBLIC_* variable.

## Official references

- Cloudflare: https://developers.cloudflare.com/fundamentals/security/protect-your-origin-server/
- Cloudflare DDoS protection: https://developers.cloudflare.com/ddos-protection/frequently-asked-questions/
- Cloudflare rate-limiting rules: https://developers.cloudflare.com/waf/rate-limiting-rules/
- Vercel reverse proxies: https://vercel.com/docs/security/reverse-proxy
- Vercel custom domains: https://vercel.com/docs/domains/set-up-custom-domain