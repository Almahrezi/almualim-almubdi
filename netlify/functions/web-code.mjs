// يعيد كود اشتراك «المعلم المبدع — نسخة الويب» لطلب مدفوع (بعد التحقق من توقيع الدفع وتوقيع الطلب)
import { config as cfgFn, json, signToken, sameHmac, issueWebCodes } from '../lib/paymob.mjs';

export default async (req) => {
  if (req.method !== 'POST') return json({ ok: false }, 405);
  const cfg = cfgFn();
  if (!cfg.hmacSecret || !cfg.licenseUrl || !cfg.storeKey) return json({ ok: false, error: 'غير مفعّل' }, 503);
  let b;
  try { b = await req.json(); } catch { return json({ ok: false }, 400); }
  const ref = String(b.ref || ''), w = String(b.w || '');
  const paidOk = sameHmac(signToken('paid|' + ref, cfg), b.t);
  const webOk = sameHmac(signToken('web|' + ref + '|' + w, cfg), b.wt);
  const m = w.match(/^(full|half):(\d{1,2}):(.*)$/);
  if (!ref || !paidOk || !webOk || !m) return json({ ok: false, error: 'تعذّر التحقق من الطلب' }, 403);
  try {
    const out = await issueWebCodes(cfg, { ref, kind: m[1], qty: +m[2], email: m[3] });
    if (!out.ok || !Array.isArray(out.codes)) throw new Error(out.error || 'failed');
    return json({ ok: true, codes: out.codes.filter(c => /^[A-Z0-9]{6,16}$/.test(c)), expires: String(out.expires || '') });
  } catch (err) {
    console.error('web-code error', err);
    return json({ ok: false, error: 'سيصلك الكود على بريدك الإلكتروني خلال دقائق' }, 502);
  }
};

export const config = { path: '/api/web-code' };
