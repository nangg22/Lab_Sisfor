import { Resend } from 'resend'

const resendApiKey = process.env.RESEND_API_KEY
const emailFrom = process.env.EMAIL_FROM ?? 'SIP-Lab Sisfor <noreply@resend.dev>'

export class EmailProviderError extends Error {
  constructor(
    public readonly code: 'RESEND_TEST_MODE' | 'RESEND_SEND_FAILED',
    message: string,
  ) {
    super(message)
    this.name = 'EmailProviderError'
  }
}

function providerError(error: { message: string }, context: string): EmailProviderError {
  console.error(`${context}:`, error.message)

  if (error.message.toLowerCase().includes('only send testing emails')) {
    return new EmailProviderError(
      'RESEND_TEST_MODE',
      'Resend masih berada di mode testing. Verifikasi domain dan gunakan EMAIL_FROM dari domain tersebut.',
    )
  }

  return new EmailProviderError('RESEND_SEND_FAILED', `Gagal mengirim email: ${error.message}`)
}

export function isEmailConfigured() {
  return Boolean(resendApiKey?.trim() && emailFrom?.trim())
}

function passwordResetHtml(resetUrl: string, userName: string): string {
  return `<!DOCTYPE html>
<html lang="id">
<head><meta charset="UTF-8" /><meta name="viewport" content="width=device-width, initial-scale=1.0" /><title>Reset Kata Sandi — SIP-Lab Sisfor</title></head>
<body style="margin:0;padding:0;background:#f8fafc;font-family:Arial,Helvetica,sans-serif;">
  <table width="100%" cellpadding="0" cellspacing="0" style="background:#f8fafc;padding:40px 16px;"><tr><td align="center">
    <table width="520" cellpadding="0" cellspacing="0" style="background:#fff;border:2px solid #0f172a;border-radius:14px;overflow:hidden;">
      <tr><td style="height:6px;background:#fbbf24;font-size:0;line-height:0;">&nbsp;</td></tr>
      <tr><td style="background:#fbbf24;padding:20px 32px;border-bottom:2px solid #0f172a;"><strong style="font-size:16px;color:#0f172a;">SIP-Lab Sisfor</strong><br/><span style="font-size:12px;color:#1e293b;">Sistem Informasi Peminjaman Laboratorium UISI</span></td></tr>
      <tr><td style="padding:32px;"><h1 style="margin:0 0 8px;font-size:20px;color:#0f172a;">Reset Kata Sandi</h1>
        <p style="margin:0 0 20px;font-size:14px;font-weight:600;color:#475569;line-height:1.6;">Halo, <strong style="color:#0f172a;">${userName}</strong>.<br/>Kami menerima permintaan reset kata sandi untuk akun kamu.</p>
        <p style="margin:24px 0;"><a href="${resetUrl}" style="display:inline-block;background:#2563eb;border:2px solid #0f172a;border-radius:10px;padding:12px 28px;color:#fff;text-decoration:none;font-weight:900;">Atur Ulang Kata Sandi</a></p>
        <p style="margin:0;font-size:12px;font-weight:600;color:#64748b;line-height:1.6;">Link ini berlaku 1 jam dan hanya dapat digunakan satu kali. Jika kamu tidak meminta reset, abaikan email ini.</p>
        <p style="margin:8px 0 0;font-size:11px;color:#2563eb;word-break:break-all;"><a href="${resetUrl}" style="color:#2563eb;">${resetUrl}</a></p>
      </td></tr>
      <tr><td style="background:#f8fafc;border-top:2px solid #0f172a;padding:16px 32px;text-align:center;"><p style="margin:0;font-size:11px;font-weight:700;color:#64748b;">SIP-Lab Sisfor · Sistem Informasi UISI</p></td></tr>
    </table>
  </td></tr></table>
</body>
</html>`
}

export async function sendPasswordResetEmail(to: string, userName: string, resetUrl: string): Promise<void> {
  if (!resendApiKey) throw new Error('RESEND_API_KEY belum dikonfigurasi di .env.local')

  const resend = new Resend(resendApiKey)
  const { error } = await resend.emails.send({
    from: emailFrom,
    to,
    subject: 'Reset Kata Sandi — SIP-Lab Sisfor',
    html: passwordResetHtml(resetUrl, userName),
  })

  if (error) throw providerError(error, 'Resend password reset email error')
}
