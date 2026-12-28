import { ApiError } from "./http.js";

export const channels = () => ({
  sms: Boolean(process.env.FAST2SMS_API_KEY),
  email: Boolean(process.env.SMTP_USER && process.env.SMTP_PASS),
});

export async function sendSms(phone: string, code: string) {
  const response = await fetch("https://www.fast2sms.com/dev/bulkV2", {
    method: "POST",
    headers: { authorization: process.env.FAST2SMS_API_KEY ?? "", "Content-Type": "application/json" },
    body: JSON.stringify({ route: "otp", variables_values: code, numbers: phone }),
    signal: AbortSignal.timeout(10_000),
  }).catch((error) => {
    console.error("fast2sms unreachable", error);
    return null;
  });
  const result = await response?.json().catch(() => null);
  if (!result?.return) {
    console.error("fast2sms rejected the message", response?.status, result?.status_code, result?.message);
    throw new ApiError(502, "sms_failed", "The SMS could not be sent. Try email instead.");
  }
}

export async function sendEmail(to: string, code: string) {
  const { default: nodemailer } = await import("nodemailer");
  const transport = nodemailer.createTransport({
    host: process.env.SMTP_HOST || "smtp.gmail.com",
    port: Number(process.env.SMTP_PORT || 465),
    secure: Number(process.env.SMTP_PORT || 465) === 465,
    auth: { user: process.env.SMTP_USER, pass: process.env.SMTP_PASS },
  });
  try {
    await transport.sendMail({
      from: `"Krishi Mitra" <${process.env.SMTP_USER}>`,
      to,
      subject: `${code} is your Krishi Mitra code`,
      text: `Your Krishi Mitra code is ${code}. It works for 5 minutes.\nआपका कृषि मित्र कोड ${code} है। यह 5 मिनट तक चलेगा।\n\nIf you did not ask for this code, ignore this email.`,
    });
  } catch (error) {
    console.error("smtp rejected the message", error);
    throw new ApiError(502, "email_failed", "The email could not be sent. Please try again.");
  }
}
