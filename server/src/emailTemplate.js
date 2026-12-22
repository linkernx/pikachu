/* Premium RibhLife email design (Huzaif 2026-12-20: "Design shundor
   hoini") — Daraz/AliExpress-style: white header with logo + name,
   orange gradient hero, ticket-style coupon box, benefit strip,
   big CTA. Table-based + inline styles for email clients, fluid
   600px max so it fits phones. */
const esc = s => String(s ?? '').replace(/[&<>"]/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' }[c]));

function shell({ siteUrl, title, preheader, badge, heroTitle, heroSub, heroImage, heroImageAlt, heroLink, bodyHtml, ctaUrl, ctaLabel, footerNote }) {
  const logoUrl = `${String(siteUrl).replace(/\/$/, '')}/ribhlife-logo-awin.png`;
  return `<!doctype html><html lang="bn"><head><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1"><meta name="color-scheme" content="light"><title>${esc(title)}</title></head>
<body style="margin:0;padding:0;background:#fff3ea;font-family:'Segoe UI',Arial,Helvetica,sans-serif">
<div style="display:none;max-height:0;overflow:hidden">${esc(preheader)}</div>
<table role="presentation" width="100%" cellpadding="0" cellspacing="0" style="background:#fff3ea;padding:20px 10px"><tr><td align="center">
<table role="presentation" width="600" cellpadding="0" cellspacing="0" style="max-width:600px;width:100%;background:#ffffff;border-radius:24px;overflow:hidden;box-shadow:0 10px 36px rgba(230,81,0,.14)">
  <tr><td style="padding:18px 24px 14px">
    <table role="presentation" width="100%" cellpadding="0" cellspacing="0"><tr>
      <td width="54" valign="middle"><a href="${siteUrl}" style="text-decoration:none"><img src="${logoUrl}" width="46" height="46" alt="RibhLife logo" style="display:block;width:46px;height:46px;border:0;border-radius:12px"></a></td>
      <td valign="middle">
        <a href="${siteUrl}" style="color:#1a2b23;font-size:26px;font-weight:800;letter-spacing:-.5px;line-height:1.1;text-decoration:none">Ribh<span style="color:#f57224">Life</span></a>
        <div style="color:#7a8a81;font-size:11px;letter-spacing:1.6px;font-weight:700;margin-top:2px">PROFIT IN EVERY STEP</div>
      </td>
      <td align="right" valign="middle"><span style="display:inline-block;background:#fff1e6;color:#e65100;font-size:11px;font-weight:800;letter-spacing:.6px;padding:7px 12px;border-radius:999px">${esc(badge)}</span></td>
    </tr></table>
  </td></tr>
  ${heroImage ? `<tr><td style="padding:0 16px"><a href="${heroLink || ctaUrl}"><img src="${esc(heroImage)}" alt="${esc(heroImageAlt || heroTitle)}" width="568" style="display:block;width:100%;max-width:568px;height:auto;border:0;border-radius:18px"></a></td></tr>` : ''}
  <tr><td align="center" style="padding:14px 16px 0">
    <table role="presentation" width="100%" cellpadding="0" cellspacing="0" style="background:linear-gradient(120deg,#ff8a3d 0%,#f57224 45%,#e62e04 100%);border-radius:20px"><tr>
      <td align="center" style="padding:34px 26px 30px">
        <div style="color:#ffe3cf;font-size:12px;font-weight:800;letter-spacing:2.5px">${esc(badge)}</div>
        <div style="color:#ffffff;font-size:31px;font-weight:800;line-height:1.3;margin-top:10px">${esc(heroTitle)}</div>
        ${heroSub ? `<div style="display:inline-block;background:#ffffff;color:#e65100;font-size:15px;font-weight:800;padding:8px 18px;border-radius:999px;margin-top:16px">${esc(heroSub)}</div>` : ''}
      </td>
    </tr></table>
  </td></tr>
  <tr><td style="padding:26px 28px 4px">${bodyHtml}</td></tr>
  <tr><td align="center" style="padding:14px 28px 8px">
    <a href="${ctaUrl}" style="display:block;background:linear-gradient(90deg,#f57224,#e65100);color:#ffffff;text-decoration:none;font-weight:800;font-size:17px;padding:16px 24px;border-radius:14px;box-shadow:0 8px 20px rgba(245,114,36,.35)">${esc(ctaLabel)} &rarr;</a>
  </td></tr>
  <tr><td style="padding:14px 28px 24px">
    <table role="presentation" width="100%" cellpadding="0" cellspacing="0" style="background:#fff8f2;border:1px solid #ffe3cf;border-radius:14px"><tr>
      <td align="center" style="padding:12px 4px;font-size:11px;font-weight:700;color:#8a5a33;line-height:1.5">Cash on<br>Delivery</td>
      <td align="center" style="padding:12px 4px;font-size:11px;font-weight:700;color:#8a5a33;line-height:1.5;border-left:1px solid #ffe3cf">সারা দেশে<br>হোম ডেলিভারি</td>
      <td align="center" style="padding:12px 4px;font-size:11px;font-weight:700;color:#8a5a33;line-height:1.5;border-left:1px solid #ffe3cf">সহজ<br>Order</td>
    </tr></table>
  </td></tr>
  <tr><td style="background:#1a2b23;padding:22px 28px;text-align:center">
    <div style="font-size:14px;color:#ffffff;font-weight:800">Ribh<span style="color:#ff9a52">Life</span> <span style="color:#9db4a8;font-weight:400">·</span> <a href="${siteUrl}" style="color:#ffd9bd;font-weight:700;text-decoration:none">ribhlife.com</a></div>
    <div style="margin-top:8px;font-size:11px;line-height:1.7;color:#9db4a8">${footerNote}</div>
  </td></tr>
</table>
</td></tr></table>
</body></html>`;
}

function couponBox(code, expiresAt) {
  return `<table role="presentation" width="100%" cellpadding="0" cellspacing="0" style="margin:8px 0 18px"><tr>
    <td align="center" style="border:2px dashed #f57224;background:#fff8f2;border-radius:16px;padding:18px 14px">
      <div style="font-size:11px;letter-spacing:2.5px;color:#b06a35;font-weight:800">COUPON CODE</div>
      <div style="font-size:32px;font-weight:800;letter-spacing:3px;color:#e65100;margin-top:6px">${esc(code)}</div>
      <div style="font-size:12px;color:#8a5a33;margin-top:6px">Checkout-এ codeটি বসালেই ছাড় পাবেন${expiresAt ? ` · মেয়াদ: ${esc(String(expiresAt).slice(0, 10))} পর্যন্ত` : ''}</div>
    </td></tr></table>`;
}

const greet = name => `<p style="margin:0 0 10px;font-size:16px;line-height:1.7;color:#1a2b23">আসসালামু আলাইকুম${name ? ' <strong>' + esc(name) + '</strong>' : ''},</p>`;
const para = html => `<p style="margin:0 0 14px;font-size:14.5px;line-height:1.75;color:#4a5d53">${html}</p>`;

function offerEmail({ siteUrl, name, title_bn, desc_bn, code, discountLine, expires_at, offerUrl, bannerImg, cta_bn, unsub }) {
  return shell({
    siteUrl, title: title_bn, badge: 'নতুন অফার',
    preheader: `${title_bn} — RibhLife-এ নতুন অফার, এখনই দেখুন।`,
    heroTitle: title_bn, heroSub: discountLine || '',
    heroImage: bannerImg, heroImageAlt: title_bn, heroLink: offerUrl,
    bodyHtml: greet(name)
      + (desc_bn ? para(esc(desc_bn)) : para('RibhLife-এ আপনার জন্য নতুন অফার এসেছে। পছন্দের product বেছে নিন, Cash on Delivery-তে ঘরে বসেই পেয়ে যান।'))
      + (code ? couponBox(code, expires_at) : (expires_at ? para(`মেয়াদ: ${esc(String(expires_at).slice(0, 10))} পর্যন্ত`) : '')),
    ctaUrl: offerUrl, ctaLabel: cta_bn || 'অফারটি দেখুন',
    footerNote: `এমন অফারের email আর পেতে না চাইলে <a href="${unsub}" style="color:#ffd9bd">unsubscribe করুন</a>। Order-এর email আগের মতোই যাবে।`,
  });
}

function approvalEmail({ siteUrl, name, loginUrl }) {
  const step = (n, t) => `<td align="center" valign="top" style="padding:4px"><div style="width:34px;height:34px;line-height:34px;border-radius:50%;background:#f57224;color:#ffffff;font-weight:800;font-size:15px;margin:0 auto">${n}</div><div style="font-size:11.5px;font-weight:700;color:#4a5d53;line-height:1.5;margin-top:8px">${t}</div></td>`;
  return shell({
    siteUrl, title: 'পাবলিশার অনুমোদিত হয়েছে', badge: 'অভিনন্দন',
    preheader: 'অভিনন্দন! আপনার RibhLife Publisher account চালু হয়েছে।',
    heroTitle: 'পাবলিশার অনুমোদিত হয়েছে',
    heroSub: 'Delivered order-এর profit-এর 60% আপনার',
    bodyHtml: greet(name)
      + para('আপনার RibhLife Publisher আবেদন <strong>অনুমোদিত হয়েছে</strong>, account এখন চালু। স্টক কিনতে হবে না — product link share করুন, packing ও delivery আমরাই করবো।')
      + `<table role="presentation" width="100%" cellpadding="0" cellspacing="0" style="margin:6px 0 16px"><tr>${step(1, 'Panel-এ<br>লগইন করুন')}${step(2, 'Product link<br>share করুন')}${step(3, 'Delivered হলে<br>60% profit')}</tr></table>`,
    ctaUrl: loginUrl, ctaLabel: 'লগইন করে Publisher Panel-এ যান',
    footerNote: 'এটি স্বয়ংক্রিয় email, reply করার দরকার নেই। সাহায্য লাগলে: ribhlife@gmail.com',
  });
}

function noticeEmail({ siteUrl, name, title, body, ctaUrl, ctaLabel, badge }) {
  return shell({ siteUrl, title, badge: badge || 'RibhLife Shop', preheader: title,
    heroTitle: title, heroSub: 'Profit in Every Step',
    bodyHtml: greet(name) + para(esc(body)),
    ctaUrl, ctaLabel,
    footerNote: 'এটি স্বয়ংক্রিয় email। সাহায্য লাগলে: ribhlife@gmail.com' });
}
export { offerEmail, approvalEmail, noticeEmail };
