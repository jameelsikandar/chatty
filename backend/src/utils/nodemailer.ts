import nodemailer from 'nodemailer';

const transporter = nodemailer.createTransport({
  service: 'gmail',
  auth: {
    user: process.env.EMAIL_USER,
    pass: process.env.EMAIL_PASS,
  },
});

export async function sendVerificationOTP(
  email: string,
  otp: string
): Promise<void> {
  const mailOptions = {
    from: process.env.EMAIL_USER,
    to: email,
    subject: 'Your World Chat Verification Code',
    html: `
      <!DOCTYPE html>
      <html>
        <head>
          <style>
            body { font-family: Arial, sans-serif; line-height: 1.6; color: #333; background: #f0f2f5; margin: 0; padding: 20px; }
            .container { max-width: 400px; margin: 0 auto; }
            .card { background: white; border-radius: 12px; padding: 32px; text-align: center; box-shadow: 0 2px 8px rgba(0,0,0,0.1); }
            .logo { font-size: 32px; margin-bottom: 16px; }
            h1 { color: #111b21; font-size: 20px; margin: 0 0 8px 0; }
            p { color: #667781; font-size: 14px; margin: 0 0 24px 0; }
            .otp-box { background: #f0f2f5; border-radius: 8px; padding: 20px; margin: 24px 0; }
            .otp { font-size: 32px; font-weight: bold; letter-spacing: 8px; color: #00a884; font-family: monospace; }
            .footer { color: #8696a0; font-size: 12px; margin-top: 24px; }
          </style>
        </head>
        <body>
          <div class="container">
            <div class="card">
              <div class="logo">🌍</div>
              <h1>Verify your email</h1>
              <p>Enter this code to complete your signup</p>
              <div class="otp-box">
                <div class="otp">${otp}</div>
              </div>
              <p>This code expires in 10 minutes</p>
              <div class="footer">
                If you didn't request this code, ignore this email.
              </div>
            </div>
          </div>
        </body>
      </html>
    `,
  };

  await transporter.sendMail(mailOptions);
}

export async function sendPasswordResetEmail(
  email: string,
  resetToken: string
): Promise<void> {
  const resetUrl = `${process.env.FRONTEND_URL || 'http://localhost:5173'}/reset-password?token=${resetToken}`;

  const mailOptions = {
    from: process.env.EMAIL_USER,
    to: email,
    subject: 'Reset Your World Chat Password',
    html: `
      <!DOCTYPE html>
      <html>
        <head>
          <style>
            body { font-family: Arial, sans-serif; line-height: 1.6; color: #333; background: #f0f2f5; margin: 0; padding: 20px; }
            .container { max-width: 400px; margin: 0 auto; }
            .card { background: white; border-radius: 12px; padding: 32px; text-align: center; box-shadow: 0 2px 8px rgba(0,0,0,0.1); }
            .logo { font-size: 32px; margin-bottom: 16px; }
            h1 { color: #111b21; font-size: 20px; margin: 0 0 8px 0; }
            p { color: #667781; font-size: 14px; margin: 0 0 24px 0; }
            .button { display: inline-block; background: #00a884; color: white; padding: 14px 32px; text-decoration: none; border-radius: 8px; font-weight: bold; }
            .footer { color: #8696a0; font-size: 12px; margin-top: 24px; }
          </style>
        </head>
        <body>
          <div class="container">
            <div class="card">
              <div class="logo">🌍</div>
              <h1>Reset your password</h1>
              <p>Click the button below to create a new password</p>
              <a href="${resetUrl}" class="button">Reset Password</a>
              <div class="footer">
                <p>This link expires in 1 hour.</p>
                <p>If you didn't request this, ignore this email.</p>
              </div>
            </div>
          </div>
        </body>
      </html>
    `,
  };

  await transporter.sendMail(mailOptions);
}
