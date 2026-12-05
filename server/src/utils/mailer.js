import nodemailer from 'nodemailer';

const hasSmtp = process.env.SMTP_EMAIL && process.env.SMTP_APP_PASSWORD;

const transporter = hasSmtp
  ? nodemailer.createTransport({
      service: 'gmail',
      auth: {
        user: process.env.SMTP_EMAIL,
        pass: process.env.SMTP_APP_PASSWORD,
      },
    })
  : null;

export const sendOtpEmail = async ({ to, otp, purpose = 'Email Verification' }) => {
  if (!transporter) {
    console.log(`\n🔑 [DEV MODE - ${purpose}] OTP for ${to}: ${otp}\n`);
    return;
  }

  await transporter.sendMail({
    from: `"Campus Resource Hub" <${process.env.SMTP_EMAIL}>`,
    to,
    subject: `Your Campus Hub ${purpose} Code: ${otp}`,
    html: `
      <div style="font-family: sans-serif; max-width: 480px; margin: auto; padding: 24px; border: 1px solid #e2e8f0; border-radius: 12px;">
        <h2 style="color: #4f46e5; margin-bottom: 8px;">Campus Resource Hub</h2>
        <p style="color: #334155; font-size: 14px;">Use the 6-digit code below for <strong>${purpose}</strong>. It expires in 10 minutes.</p>
        <div style="font-size: 28px; font-weight: bold; letter-spacing: 6px; text-align: center; padding: 16px; margin: 20px 0; background: #f8fafc; border-radius: 8px; color: #0f172a;">
          ${otp}
        </div>
        <p style="color: #64748b; font-size: 12px;">If you did not request this code, you can safely ignore this email.</p>
      </div>
    `,
  });
};