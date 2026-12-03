import { Resend } from 'resend';

const EMAIL_RE = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;

function escapeHtml(str) {
  return str
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;')
    .replace(/'/g, '&#39;');
}

function stripHeaderControls(str) {
  return str.replace(/[\r\n]+/g, ' ').trim();
}

export default async function handler(req, res) {
  // Method check
  if (req.method !== 'POST') {
    res.setHeader('Allow', 'POST');
    return res.status(405).json({ error: 'Method not allowed' });
  }

  try {
    const body = req.body && typeof req.body === 'object' ? req.body : {};
    const { name, email, message, _honeypot } = body;

    // Bot trap: silently drop spam submissions
    if (_honeypot) {
      return res.status(200).json({ success: true, message: 'Message sent successfully' });
    }

    if (
      typeof name !== 'string' ||
      typeof email !== 'string' ||
      typeof message !== 'string'
    ) {
      return res.status(400).json({ error: 'Please provide name, email, and message.' });
    }

    const cleanName = stripHeaderControls(name);
    const cleanEmail = stripHeaderControls(email);
    const cleanMessage = message.trim();

    if (!cleanName || !cleanEmail || !cleanMessage) {
      return res.status(400).json({ error: 'Please provide name, email, and message.' });
    }

    if (cleanName.length > 120 || cleanEmail.length > 254 || cleanMessage.length > 5000) {
      return res.status(400).json({ error: 'Input exceeds maximum allowed length.' });
    }

    if (!EMAIL_RE.test(cleanEmail)) {
      return res.status(400).json({ error: 'Please provide a valid email address.' });
    }

    const apiKey = process.env.RESEND_API_KEY;
    if (!apiKey) {
      return res.status(503).json({ error: 'Contact service temporarily unavailable.' });
    }
    const resend = new Resend(apiKey);

    const safeName = escapeHtml(cleanName);
    const safeEmail = escapeHtml(cleanEmail);
    const safeMessage = escapeHtml(cleanMessage);

    const recipientEmails = process.env.CONTACT_RECIPIENT_EMAIL
      ? [process.env.CONTACT_RECIPIENT_EMAIL]
      : ['shreeprasandh@gmail.com', 'kaizzcer@gmail.com'];

    const { data, error } = await resend.emails.send({
      from: 'Portfolio Contact <onboarding@resend.dev>',
      to: recipientEmails,
      replyTo: cleanEmail,
      subject: `New Portfolio Message from ${cleanName}`,
      html: `
        <div style="font-family: -apple-system, BlinkMacSystemFont, 'Segoe UI', Roboto, Helvetica, Arial, sans-serif; max-width: 600px; margin: 0 auto; padding: 24px; background-color: #141414; color: #D8D3CC; border-radius: 12px; border: 1px solid #2A2A2A;">
          <h2 style="color: #FFFFFF; margin-top: 0; padding-bottom: 12px; border-bottom: 1px solid #2A2A2A; font-size: 20px;">
            New Portfolio Inquiry
          </h2>
          
          <div style="margin: 20px 0;">
            <p style="margin: 8px 0; font-size: 14px; color: #A09D98;">
              <strong style="color: #D8D3CC;">Sender Name:</strong> ${safeName}
            </p>
            <p style="margin: 8px 0; font-size: 14px; color: #A09D98;">
              <strong style="color: #D8D3CC;">Email Address:</strong> 
              <a href="mailto:${safeEmail}" style="color: #66A3BF; text-decoration: none;">${safeEmail}</a>
            </p>
          </div>

          <div style="margin-top: 20px;">
            <p style="margin: 0 0 8px 0; font-size: 14px; color: #D8D3CC; font-weight: 600;">Message:</p>
            <div style="background-color: #1F1F1F; padding: 16px; border-radius: 8px; border-left: 3px solid #66A3BF; font-size: 14px; line-height: 1.6; color: #F2EFE7; white-space: pre-wrap;">${safeMessage}</div>
          </div>

          <p style="margin-top: 24px; padding-top: 12px; border-top: 1px solid #2A2A2A; font-size: 12px; color: #666666; text-align: center;">
            Sent securely via Portfolio Resend Serverless API
          </p>
        </div>
      `,
    });

    if (error) {
      console.error('Resend API dispatch error:', error);
      return res.status(502).json({ error: 'Failed to send message. Please try again later.' });
    }

    return res.status(200).json({ success: true, id: data?.id });
  } catch (err) {
    console.error('Contact serverless handler exception:', err);
    return res.status(500).json({ error: 'Internal server error. Please try again later.' });
  }
}
