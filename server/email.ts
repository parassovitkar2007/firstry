import type { Order, ShopSettings } from '../src/shared/types.ts';
import { formatINR } from '../src/shared/types.ts';

function escapeHtml(value: string | number | undefined | null): string {
  return String(value ?? '')
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;')
    .replace(/'/g, '&#39;');
}

function renderOrderItemsRows(order: Order): string {
  return order.items
    .map(
      (item) => `
      <tr>
        <td style="padding:12px 0;border-bottom:1px solid #E2D9CB;vertical-align:top;">
          <div style="font-size:15px;font-weight:600;color:#29221D;">${escapeHtml(item.name)}</div>
          ${
            item.customizationSummary
              ? `<div style="font-size:12px;color:#6E6259;margin-top:3px;">${escapeHtml(item.customizationSummary)}</div>`
              : ''
          }
        </td>
        <td style="padding:12px 8px;border-bottom:1px solid #E2D9CB;text-align:center;color:#29221D;font-size:14px;vertical-align:top;">
          ${escapeHtml(item.quantity)}
        </td>
        <td style="padding:12px 0;border-bottom:1px solid #E2D9CB;text-align:right;color:#29221D;font-size:14px;font-weight:600;vertical-align:top;white-space:nowrap;">
          ${escapeHtml(formatINR(item.lineTotal))}
        </td>
      </tr>`
    )
    .join('');
}

function buildBaseEmailShell(title: string, subtitle: string, bodyHtml: string, settings: ShopSettings): string {
  return `<!doctype html>
<html lang="en">
<head>
  <meta charset="utf-8" />
  <meta name="viewport" content="width=device-width,initial-scale=1" />
  <title>${escapeHtml(title)}</title>
</head>
<body style="margin:0;padding:0;background-color:#F8F4EC;font-family:-apple-system,BlinkMacSystemFont,'Segoe UI',Roboto,Helvetica,Arial,sans-serif;color:#29221D;">
  <table role="presentation" width="100%" cellspacing="0" cellpadding="0" style="background-color:#F8F4EC;padding:32px 16px;">
    <tr>
      <td align="center">
        <table role="presentation" width="100%" cellspacing="0" cellpadding="0" style="max-width:600px;background-color:#FFFFFF;border:1px solid #E2D9CB;border-radius:12px;overflow:hidden;">
          <tr>
            <td style="background-color:#3B2418;padding:28px 32px;text-align:left;">
              <div style="font-family:Georgia,'Times New Roman',serif;font-size:22px;letter-spacing:0.08em;color:#F8F4EC;font-weight:700;">
                ${escapeHtml(settings.cafeName)}
              </div>
              <div style="font-size:13px;color:#E2D9CB;margin-top:6px;">
                ${escapeHtml(subtitle)}
              </div>
            </td>
          </tr>
          <tr>
            <td style="padding:32px;">
              ${bodyHtml}
            </td>
          </tr>
          <tr>
            <td style="background-color:#F8F4EC;padding:20px 32px;border-top:1px solid #E2D9CB;font-size:12px;color:#6E6259;line-height:1.6;">
              <div style="font-weight:600;color:#3B2418;">${escapeHtml(settings.cafeName)}</div>
              <div>${escapeHtml(settings.address)}</div>
              <div>${escapeHtml(settings.contactPhone)} &middot; ${escapeHtml(settings.openingHours)}</div>
            </td>
          </tr>
        </table>
      </td>
    </tr>
  </table>
</body>
</html>`;
}

export function buildOwnerNotificationHtml(order: Order, settings: ShopSettings): string {
  const placedAt = new Date(order.createdAt).toLocaleString('en-IN', {
    dateStyle: 'medium',
    timeStyle: 'short',
  });
  const fulfillmentHtml =
    order.orderType === 'delivery' && order.deliveryAddress
      ? `<div><strong>Delivery Address:</strong> ${escapeHtml(order.deliveryAddress.line1)}${
          order.deliveryAddress.landmark ? `, ${escapeHtml(order.deliveryAddress.landmark)}` : ''
        }, ${escapeHtml(order.deliveryAddress.city)} - ${escapeHtml(order.deliveryAddress.postalCode)}</div>`
      : `<div><strong>Pickup:</strong> Customer will collect from the cafe</div>`;

  const body = `
    <h1 style="margin:0 0 6px;font-family:Georgia,'Times New Roman',serif;font-size:24px;color:#3B2418;">New Order Notification</h1>
    <p style="margin:0 0 24px;font-size:14px;color:#6E6259;">Order <strong>${escapeHtml(order.id)}</strong> received on ${escapeHtml(placedAt)}.</p>

    <table role="presentation" width="100%" cellspacing="0" cellpadding="0" style="background-color:#F8F4EC;border:1px solid #E2D9CB;border-radius:8px;margin-bottom:24px;">
      <tr>
        <td style="padding:16px 20px;font-size:13px;line-height:1.7;color:#29221D;">
          <div><strong>Customer:</strong> ${escapeHtml(order.customer.name)}</div>
          <div><strong>Phone:</strong> ${escapeHtml(order.customer.phone)}</div>
          <div><strong>Email:</strong> ${escapeHtml(order.customer.email)}</div>
          <div><strong>Order Type:</strong> ${order.orderType === 'delivery' ? 'Delivery' : 'Cafe Pickup'}</div>
          ${fulfillmentHtml}
          <div><strong>Preferred Time:</strong> ${escapeHtml(order.preferredTime)}</div>
          <div><strong>Payment Method:</strong> Cash on Delivery</div>
          <div><strong>Payment Status:</strong> ${escapeHtml(order.payment.status.toUpperCase())}</div>
          ${
            order.specialInstructions
              ? `<div style="margin-top:8px;padding-top:8px;border-top:1px solid #E2D9CB;"><strong>Special Instructions:</strong> ${escapeHtml(order.specialInstructions)}</div>`
              : ''
          }
        </td>
      </tr>
    </table>

    <h2 style="margin:0 0 12px;font-size:14px;text-transform:uppercase;letter-spacing:0.06em;color:#6B4226;">Order Items</h2>
    <table role="presentation" width="100%" cellspacing="0" cellpadding="0" style="margin-bottom:20px;">
      <thead>
        <tr>
          <th style="text-align:left;padding-bottom:8px;border-bottom:2px solid #3B2418;font-size:12px;color:#6E6259;">Item</th>
          <th style="text-align:center;padding-bottom:8px;border-bottom:2px solid #3B2418;font-size:12px;color:#6E6259;">Qty</th>
          <th style="text-align:right;padding-bottom:8px;border-bottom:2px solid #3B2418;font-size:12px;color:#6E6259;">Total</th>
        </tr>
      </thead>
      <tbody>
        ${renderOrderItemsRows(order)}
      </tbody>
    </table>

    <table role="presentation" width="100%" cellspacing="0" cellpadding="0" style="font-size:14px;line-height:1.8;">
      <tr>
        <td style="color:#6E6259;">Subtotal</td>
        <td style="text-align:right;color:#29221D;">${escapeHtml(formatINR(order.pricing.subtotal))}</td>
      </tr>
      <tr>
        <td style="color:#6E6259;">GST (${escapeHtml(order.pricing.taxRate)}%)</td>
        <td style="text-align:right;color:#29221D;">${escapeHtml(formatINR(order.pricing.taxAmount))}</td>
      </tr>
      <tr>
        <td style="color:#6E6259;">Delivery Charge</td>
        <td style="text-align:right;color:#29221D;">${order.pricing.deliveryFee > 0 ? escapeHtml(formatINR(order.pricing.deliveryFee)) : 'Free'}</td>
      </tr>
      ${
        order.pricing.discountAmount > 0
          ? `<tr>
               <td style="color:#6B4226;">Discount ${order.pricing.discountCode ? `(${escapeHtml(order.pricing.discountCode)})` : ''}</td>
               <td style="text-align:right;color:#6B4226;">-${escapeHtml(formatINR(order.pricing.discountAmount))}</td>
             </tr>`
          : ''
      }
      <tr>
        <td style="padding-top:10px;border-top:2px solid #3B2418;font-weight:700;font-size:16px;color:#3B2418;">Final Payable Amount</td>
        <td style="padding-top:10px;border-top:2px solid #3B2418;text-align:right;font-weight:700;font-size:16px;color:#3B2418;">${escapeHtml(formatINR(order.pricing.total))}</td>
      </tr>
    </table>
  `;

  return buildBaseEmailShell(
    `New Order ${order.id} — ${settings.cafeName}`,
    'New Order Notification',
    body,
    settings
  );
}

export function buildCustomerConfirmationHtml(order: Order, settings: ShopSettings): string {
  const placedAt = new Date(order.createdAt).toLocaleString('en-IN', {
    dateStyle: 'medium',
    timeStyle: 'short',
  });
  const body = `
    <h1 style="margin:0 0 8px;font-family:Georgia,'Times New Roman',serif;font-size:24px;color:#3B2418;">Thank you, ${escapeHtml(order.customer.name)}.</h1>
    <p style="margin:0 0 24px;font-size:14px;line-height:1.6;color:#6E6259;">
      We have received your order <strong>${escapeHtml(order.id)}</strong> placed on ${escapeHtml(placedAt)}.
      Our baristas estimate preparation in approximately <strong>${escapeHtml(order.estimatedPrepMins)} minutes</strong>.
    </p>

    <table role="presentation" width="100%" cellspacing="0" cellpadding="0" style="background-color:#F8F4EC;border:1px solid #E2D9CB;border-radius:8px;margin-bottom:24px;">
      <tr>
        <td style="padding:16px 20px;font-size:13px;line-height:1.7;color:#29221D;">
          <div><strong>Order ID:</strong> ${escapeHtml(order.id)}</div>
          <div><strong>Fulfillment:</strong> ${order.orderType === 'delivery' ? 'Delivery' : 'Cafe Pickup'} (${escapeHtml(order.preferredTime)})</div>
          <div><strong>Payment:</strong> Cash on Delivery &middot; ${escapeHtml(order.payment.status.toUpperCase())}</div>
        </td>
      </tr>
    </table>

    <table role="presentation" width="100%" cellspacing="0" cellpadding="0" style="margin-bottom:20px;">
      <thead>
        <tr>
          <th style="text-align:left;padding-bottom:8px;border-bottom:2px solid #3B2418;font-size:12px;color:#6E6259;">Item</th>
          <th style="text-align:center;padding-bottom:8px;border-bottom:2px solid #3B2418;font-size:12px;color:#6E6259;">Qty</th>
          <th style="text-align:right;padding-bottom:8px;border-bottom:2px solid #3B2418;font-size:12px;color:#6E6259;">Total</th>
        </tr>
      </thead>
      <tbody>
        ${renderOrderItemsRows(order)}
      </tbody>
    </table>

    <table role="presentation" width="100%" cellspacing="0" cellpadding="0" style="font-size:14px;line-height:1.8;">
      <tr>
        <td style="color:#6E6259;">Subtotal</td>
        <td style="text-align:right;">${escapeHtml(formatINR(order.pricing.subtotal))}</td>
      </tr>
      <tr>
        <td style="color:#6E6259;">GST (${escapeHtml(order.pricing.taxRate)}%)</td>
        <td style="text-align:right;">${escapeHtml(formatINR(order.pricing.taxAmount))}</td>
      </tr>
      <tr>
        <td style="color:#6E6259;">Delivery Charge</td>
        <td style="text-align:right;">${order.pricing.deliveryFee > 0 ? escapeHtml(formatINR(order.pricing.deliveryFee)) : 'Free'}</td>
      </tr>
      ${
        order.pricing.discountAmount > 0
          ? `<tr>
               <td style="color:#6B4226;">Discount ${order.pricing.discountCode ? `(${escapeHtml(order.pricing.discountCode)})` : ''}</td>
               <td style="text-align:right;color:#6B4226;">-${escapeHtml(formatINR(order.pricing.discountAmount))}</td>
             </tr>`
          : ''
      }
      <tr>
        <td style="padding-top:10px;border-top:2px solid #3B2418;font-weight:700;font-size:16px;color:#3B2418;">Total Paid / Payable</td>
        <td style="padding-top:10px;border-top:2px solid #3B2418;text-align:right;font-weight:700;font-size:16px;color:#3B2418;">${escapeHtml(formatINR(order.pricing.total))}</td>
      </tr>
    </table>
  `;
  return buildBaseEmailShell(
    `Order Confirmed: ${order.id} — ${settings.cafeName}`,
    'Order Confirmation',
    body,
    settings
  );
}

export function isResendConfigured(): boolean {
  return Boolean(process.env.RESEND_API_KEY && process.env.RESEND_API_KEY.trim().length > 0);
}

async function sendViaResend(
  to: string,
  subject: string,
  html: string,
  idempotencyKey: string
): Promise<{ ok: boolean; error?: string }> {
  const apiKey = process.env.RESEND_API_KEY?.trim();
  const from = process.env.RESEND_FROM_EMAIL?.trim() || 'BREW & BEAN <onboarding@resend.dev>';

  if (!apiKey) {
    return { ok: false, error: 'RESEND_API_KEY is not configured in server environment.' };
  }

  const response = await fetch('https://api.resend.com/emails', {
    method: 'POST',
    headers: {
      Authorization: `Bearer ${apiKey}`,
      'Content-Type': 'application/json',
      'Idempotency-Key': idempotencyKey,
    },
    body: JSON.stringify({
      from,
      to: [to],
      subject,
      html,
    }),
  });

  if (!response.ok) {
    const text = await response.text().catch(() => '');
    return { ok: false, error: `Resend API HTTP ${response.status}: ${text.slice(0, 240)}` };
  }

  return { ok: true };
}

export async function dispatchOrderEmails(
  order: Order,
  settings: ShopSettings,
  forceRetry = false
): Promise<Order['email']> {
  const now = new Date().toISOString();
  const nextMeta: Order['email'] = {
    ...order.email,
    attempts: (order.email.attempts || 0) + 1,
    lastAttemptAt: now,
  };

  if (!isResendConfigured()) {
    nextMeta.ownerStatus = 'not_configured';
    nextMeta.customerStatus = 'not_configured';
    nextMeta.lastError =
      'Resend email credentials are missing. Add RESEND_API_KEY and RESEND_FROM_EMAIL to your server environment, then click Retry Notification.';
    return nextMeta;
  }

  const errors: string[] = [];

  if (forceRetry || nextMeta.ownerStatus !== 'sent') {
    const ownerRes = await sendViaResend(
      settings.ownerEmail,
      `New Order ${order.id} — ${formatINR(order.pricing.total)} (${order.orderType === 'delivery' ? 'Delivery' : 'Pickup'})`,
      buildOwnerNotificationHtml(order, settings),
      `owner-${order.id}${forceRetry ? `-retry-${nextMeta.attempts}` : ''}`
    );
    if (ownerRes.ok) {
      nextMeta.ownerStatus = 'sent';
      nextMeta.ownerNotifiedAt = now;
    } else {
      nextMeta.ownerStatus = 'failed';
      errors.push(`Owner: ${ownerRes.error}`);
    }
  }

  if (forceRetry || nextMeta.customerStatus !== 'sent') {
    const custRes = await sendViaResend(
      order.customer.email,
      `Your ${settings.cafeName} Order ${order.id} is Placed`,
      buildCustomerConfirmationHtml(order, settings),
      `customer-${order.id}${forceRetry ? `-retry-${nextMeta.attempts}` : ''}`
    );
    if (custRes.ok) {
      nextMeta.customerStatus = 'sent';
      nextMeta.customerNotifiedAt = now;
    } else {
      nextMeta.customerStatus = 'failed';
      errors.push(`Customer: ${custRes.error}`);
    }
  }

  nextMeta.lastError = errors.length > 0 ? errors.join(' | ') : undefined;
  return nextMeta;
}

export function buildOrderHistoryHtml(orders: Order[], settings: ShopSettings): string {
  const generatedAt = new Date().toLocaleString('en-IN', {
    dateStyle: 'medium',
    timeStyle: 'short',
  });
  const totalOrders = orders.length;
  const activeOrders = orders.filter((o) => o.status !== 'cancelled');
  const totalRevenue = activeOrders.reduce((acc, o) => acc + o.pricing.total, 0);
  const completedCount = orders.filter((o) => o.status === 'completed').length;
  const pendingCount = orders.filter(
    (o) => o.status !== 'completed' && o.status !== 'cancelled'
  ).length;
  const cancelledCount = orders.filter((o) => o.status === 'cancelled').length;

  const rowsHtml =
    orders.length === 0
      ? `<tr><td colspan="5" style="padding:20px;text-align:center;color:#6E6259;font-size:13px;">No orders have been placed yet.</td></tr>`
      : orders
          .map((order) => {
            const placedAt = new Date(order.createdAt).toLocaleString('en-IN', {
              day: 'numeric',
              month: 'short',
              hour: '2-digit',
              minute: '2-digit',
            });
            const itemsList = order.items
              .map(
                (i) =>
                  `${escapeHtml(i.quantity)}x ${escapeHtml(i.name)}${
                    i.customizationSummary ? ` (${escapeHtml(i.customizationSummary)})` : ''
                  }`
              )
              .join('<br/>');
            const addr =
              order.orderType === 'delivery' && order.deliveryAddress
                ? `<div style="font-size:11px;color:#6E6259;margin-top:2px;">Delivery: ${escapeHtml(
                    order.deliveryAddress.line1
                  )}, ${escapeHtml(order.deliveryAddress.city)} - ${escapeHtml(
                    order.deliveryAddress.postalCode
                  )}</div>`
                : `<div style="font-size:11px;color:#6E6259;margin-top:2px;">Cafe Pickup</div>`;
            return `
              <tr>
                <td style="padding:12px 6px;border-bottom:1px solid #E2D9CB;vertical-align:top;font-size:12px;">
                  <div style="font-family:monospace;font-weight:700;color:#3B2418;">${escapeHtml(order.id)}</div>
                  <div style="color:#6E6259;font-size:11px;margin-top:2px;">${escapeHtml(placedAt)}</div>
                </td>
                <td style="padding:12px 6px;border-bottom:1px solid #E2D9CB;vertical-align:top;font-size:12px;">
                  <div style="font-weight:600;color:#29221D;">${escapeHtml(order.customer.name)}</div>
                  <div style="color:#6E6259;font-size:11px;">${escapeHtml(order.customer.phone)}</div>
                  <div style="color:#6E6259;font-size:11px;">${escapeHtml(order.customer.email)}</div>
                  ${addr}
                </td>
                <td style="padding:12px 6px;border-bottom:1px solid #E2D9CB;vertical-align:top;font-size:12px;color:#29221D;line-height:1.45;">
                  ${itemsList}
                </td>
                <td style="padding:12px 6px;border-bottom:1px solid #E2D9CB;vertical-align:top;font-size:11px;font-weight:600;color:#6B4226;text-transform:uppercase;">
                  ${escapeHtml(order.status)}<br/>
                  <span style="color:#6E6259;font-weight:400;">COD · ${escapeHtml(order.payment.status)}</span>
                </td>
                <td style="padding:12px 6px;border-bottom:1px solid #E2D9CB;vertical-align:top;text-align:right;font-size:13px;font-weight:700;color:#3B2418;white-space:nowrap;">
                  ${escapeHtml(formatINR(order.pricing.total))}
                </td>
              </tr>`;
          })
          .join('');

  const body = `
    <h1 style="margin:0 0 6px;font-family:Georgia,'Times New Roman',serif;font-size:24px;color:#3B2418;">Complete Order History</h1>
    <p style="margin:0 0 20px;font-size:13px;color:#6E6259;">Snapshot generated on ${escapeHtml(generatedAt)} for ${escapeHtml(settings.ownerEmail)}.</p>

    <table role="presentation" width="100%" cellspacing="0" cellpadding="0" style="background-color:#F8F4EC;border:1px solid #E2D9CB;border-radius:8px;margin-bottom:24px;">
      <tr>
        <td style="padding:14px 16px;font-size:12px;color:#29221D;text-align:center;">
          <div style="color:#6E6259;">Total Orders</div>
          <div style="font-size:20px;font-weight:700;color:#3B2418;margin-top:2px;">${escapeHtml(totalOrders)}</div>
        </td>
        <td style="padding:14px 16px;font-size:12px;color:#29221D;text-align:center;border-left:1px solid #E2D9CB;">
          <div style="color:#6E6259;">Active / Pending</div>
          <div style="font-size:20px;font-weight:700;color:#6B4226;margin-top:2px;">${escapeHtml(pendingCount)}</div>
        </td>
        <td style="padding:14px 16px;font-size:12px;color:#29221D;text-align:center;border-left:1px solid #E2D9CB;">
          <div style="color:#6E6259;">Completed</div>
          <div style="font-size:20px;font-weight:700;color:#3B2418;margin-top:2px;">${escapeHtml(completedCount)}</div>
        </td>
        <td style="padding:14px 16px;font-size:12px;color:#29221D;text-align:center;border-left:1px solid #E2D9CB;">
          <div style="color:#6E6259;">Revenue</div>
          <div style="font-size:20px;font-weight:700;color:#3B2418;margin-top:2px;">${escapeHtml(formatINR(totalRevenue))}</div>
        </td>
      </tr>
    </table>
    ${cancelledCount > 0 ? `<p style="margin:0 0 16px;font-size:12px;color:#6E6259;">Note: ${escapeHtml(cancelledCount)} cancelled order(s) excluded from revenue total.</p>` : ''}

    <table role="presentation" width="100%" cellspacing="0" cellpadding="0" style="border-collapse:collapse;">
      <thead>
        <tr>
          <th style="text-align:left;padding:0 6px 8px;border-bottom:2px solid #3B2418;font-size:11px;color:#6E6259;">Order</th>
          <th style="text-align:left;padding:0 6px 8px;border-bottom:2px solid #3B2418;font-size:11px;color:#6E6259;">Customer</th>
          <th style="text-align:left;padding:0 6px 8px;border-bottom:2px solid #3B2418;font-size:11px;color:#6E6259;">Items</th>
          <th style="text-align:left;padding:0 6px 8px;border-bottom:2px solid #3B2418;font-size:11px;color:#6E6259;">Status</th>
          <th style="text-align:right;padding:0 6px 8px;border-bottom:2px solid #3B2418;font-size:11px;color:#6E6259;">Total</th>
        </tr>
      </thead>
      <tbody>
        ${rowsHtml}
      </tbody>
    </table>
  `;

  return buildBaseEmailShell(
    `Order History Report — ${settings.cafeName}`,
    'Owner Order History Report',
    body,
    settings
  );
}

export async function sendOrderHistoryEmail(
  orders: Order[],
  settings: ShopSettings
): Promise<{ ok: boolean; configured: boolean; recipient: string; error?: string }> {
  const recipient = settings.ownerEmail;
  if (!isResendConfigured()) {
    return {
      ok: false,
      configured: false,
      recipient,
      error:
        'Resend API key is not configured yet. Add RESEND_API_KEY and RESEND_FROM_EMAIL in Settings → Secrets to deliver emails to ' +
        recipient +
        '.',
    };
  }

  const res = await sendViaResend(
    recipient,
    `${settings.cafeName} — Order History Report (${orders.length} order${orders.length === 1 ? '' : 's'})`,
    buildOrderHistoryHtml(orders, settings),
    `history-${Date.now()}`
  );

  return {
    ok: res.ok,
    configured: true,
    recipient,
    error: res.error,
  };
}
