const nodemailer = require('nodemailer');
const env = require('../config/env');

let transporter = null;
if (env.smtp.host) {
  transporter = nodemailer.createTransport({ host: env.smtp.host, port: env.smtp.port, secure: env.smtp.port === 465, auth: env.smtp.user ? { user: env.smtp.user, pass: env.smtp.pass } : undefined });
}

async function sendMail({ to, subject, html, text }) {
  if (!transporter) {
    console.log(`[email] SMTP not configured. Would send to ${to}: ${subject}\n${text || html}`);
    return;
  }
  await transporter.sendMail({ from: env.smtp.from, to, subject, html, text });
}

module.exports = { sendMail };
