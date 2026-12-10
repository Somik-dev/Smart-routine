export async function sendPasswordResetOTP(email: string, otp: string) {
  const apiKey = process.env.RESEND_API_KEY;
  const from = process.env.EMAIL_FROM;
  if (!apiKey || !from) throw new Error("Password reset email is not configured. Set RESEND_API_KEY and EMAIL_FROM.");

  const response = await fetch("https://api.resend.com/emails", {
    method: "POST",
    headers: {
      Authorization: `Bearer ${apiKey}`,
      "Content-Type": "application/json",
    },
    body: JSON.stringify({
      from,
      to: [email],
      subject: "আপনার password reset OTP",
      text: `আপনার password reset OTP: ${otp}\n\nকোডটি ৫ মিনিটের মধ্যে ব্যবহার করুন। আপনি অনুরোধ না করলে এই email উপেক্ষা করুন।`,
      html: `<div style="font-family:Arial,sans-serif;max-width:520px;margin:auto;padding:24px;color:#1f2d45"><h2>পাসওয়ার্ড reset</h2><p>নতুন password তৈরি করতে এই OTP ব্যবহার করুন:</p><p style="font-size:32px;font-weight:700;letter-spacing:8px;padding:16px;background:#f1f5fb;border-radius:12px;text-align:center">${otp}</p><p>কোডটি ৫ মিনিটের মধ্যে ব্যবহার করুন। আপনি অনুরোধ না করলে এই email উপেক্ষা করুন।</p></div>`,
    }),
  });

  if (!response.ok) {
    const detail = await response.text().catch(() => "");
    throw new Error(`Password reset email could not be sent (${response.status}): ${detail.slice(0, 200)}`);
  }
}
