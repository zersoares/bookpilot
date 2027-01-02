// BookPilot — direct-sale book receipts.
//
//   /api/books-receipt
//
// Stripe webhook (checkout.session.completed) -> emails the buyer the
// download page of the book they paid for.
//
// Why: the delivery page is only reachable through Stripe's post-payment
// redirect. A buyer who closes that tab would have no way back, because
// Stripe's receipt carries no download link. This puts the link in their inbox.
//
// Setup, all outside this file:
//   Stripe (Bookpilot account) -> Developers -> Webhooks -> endpoint
//     https://bookpilot.org/api/books-receipt , event checkout.session.completed
//   Netlify env:  BOOKS_WEBHOOK_SECRET = whsec_...   (that endpoint's signing secret)
//                 RESEND_API_KEY       = re_...
//                 BOOKS_MAIL_FROM      = "BookPilot Books <hello@bookpilot.org>"  (sender on a verified Resend domain)
//
// No npm dependencies: the signature is verified with node:crypto and the
// email goes out through global fetch.

import crypto from "node:crypto";

const SITE = "https://bookpilot.org/books";
const REPLY_TO = "hello@bookpilot.org";

// Payment links (plink_ ids, NOT the short code in the buy.stripe.com URL).
// Any other payment link on this Stripe account is acknowledged and ignored.
export const BOOKS = {
  plink_1UUnBiLfqCbvloYwaTZwuSc1: {
    lang: "en",
    name: "Master Your Mind Before the World Masters Your Attention",
    page: "thanks-master-your-mind-bk-97cd6c87bc.html",
    files: [
      ["PDF", "Master-Your-Mind-bk-97cd6c87bc.pdf"],
      ["EPUB", "Master-Your-Mind-bk-97cd6c87bc.epub"],
    ],
  },
  plink_1UUnDhLfqCbvloYwZK7RQHnz: {
    lang: "en",
    name: "The Invisible Effect of AI",
    page: "thanks-invisible-effect-bk-6c6e5784b9.html",
    files: [["PDF", "The-Invisible-Effect-of-AI-bk-6c6e5784b9.pdf"]],
  },
  plink_1UUnHJLfqCbvloYw3jBJxLcg: {
    lang: "pt",
    name: "O Guia da Mulher Moderna para Recomeçar",
    page: "thanks-guia-mulher-moderna-bk-8efcbfd48f.html",
    files: [
      ["PDF", "O-Guia-da-Mulher-Moderna-para-Recomecar-bk-8efcbfd48f.pdf"],
      ["EPUB", "O-Guia-da-Mulher-Moderna-para-Recomecar-bk-8efcbfd48f.epub"],
    ],
  },
  plink_1UUsW3LfqCbvloYwcMnEZfMz: {
    lang: "en",
    name: "Building a Sustainable Business",
    page: "thanks-sustainable-business-bk-df8dbe78db.html",
    files: [
      ["PDF", "Building-a-Sustainable-Business-bk-df8dbe78db.pdf"],
    ],
  },
  plink_1UUsXxLfqCbvloYwkjBEYh8a: {
    lang: "en",
    name: "Business Plan 2030",
    page: "thanks-business-plan-2030-bk-12b610cc1c.html",
    files: [
      ["PDF", "Business-Plan-2030-bk-12b610cc1c.pdf"],
      ["EPUB", "Business-Plan-2030-bk-12b610cc1c.epub"],
      ["PDF · Português", "Plano-de-Negocios-2030-bk-12b610cc1c.pdf"],
      ["EPUB · Português", "Plano-de-Negocios-2030-bk-12b610cc1c.epub"],
    ],
  },
  plink_1UUsb2LfqCbvloYwHVrvzKDQ: {
    lang: "en",
    name: "Future Skills 2030",
    page: "thanks-future-skills-2030-bk-09e35aeb88.html",
    files: [
      ["PDF", "Future-Skills-2030-bk-09e35aeb88.pdf"],
      ["EPUB", "Future-Skills-2030-bk-09e35aeb88.epub"],
    ],
  },
  plink_1UUsd1LfqCbvloYwIiHsPYZe: {
    lang: "en",
    name: "Unleash Your Inner Girlboss",
    page: "thanks-girlboss-bk-9a5a9c5936.html",
    files: [
      ["PDF", "Unleash-Your-Inner-Girlboss-bk-9a5a9c5936.pdf"],
    ],
  },
  plink_1UUsecLfqCbvloYwVzxwEtPH: {
    lang: "en",
    name: "Glow Diary",
    page: "thanks-glow-diary-bk-a668adbced.html",
    files: [
      ["PDF", "Glow-Diary-bk-a668adbced.pdf"],
      ["EPUB", "Glow-Diary-bk-a668adbced.epub"],
    ],
  },
  plink_1UUsgELfqCbvloYwxVw7GbwZ: {
    lang: "en",
    name: "Master Your Finances",
    page: "thanks-master-your-finances-bk-53dfd10d73.html",
    files: [
      ["PDF", "Master-Your-Finances-bk-53dfd10d73.pdf"],
      ["EPUB", "Master-Your-Finances-bk-53dfd10d73.epub"],
      ["PDF · Português", "Domine-Suas-Financas-bk-53dfd10d73.pdf"],
      ["EPUB · Português", "Domine-Suas-Financas-bk-53dfd10d73.epub"],
    ],
  },
  plink_1UUshkLfqCbvloYweEHR5Ujk: {
    lang: "en",
    name: "Money Hack",
    page: "thanks-money-hack-bk-78df02c7b7.html",
    files: [
      ["PDF", "Money-Hack-bk-78df02c7b7.pdf"],
    ],
  },
  plink_1UUsjLLfqCbvloYwDgrAVrEI: {
    lang: "en",
    name: "Online Business: From Zero to Success",
    page: "thanks-online-business-bk-8dcf83580f.html",
    files: [
      ["PDF", "Online-Business-From-Zero-to-Success-bk-8dcf83580f.pdf"],
      ["EPUB", "Online-Business-From-Zero-to-Success-bk-8dcf83580f.epub"],
    ],
  },
  plink_1UUskvLfqCbvloYwi4hIPtZD: {
    lang: "en",
    name: "Rise Above",
    page: "thanks-rise-above-bk-ac3c045577.html",
    files: [
      ["PDF", "Rise-Above-bk-ac3c045577.pdf"],
      ["EPUB", "Rise-Above-bk-ac3c045577.epub"],
      ["PDF · Português (BR)", "Rise-Above-PT-BR-bk-ac3c045577.pdf"],
    ],
  },
  plink_1UUsmTLfqCbvloYw2Q3du7Fm: {
    lang: "en",
    name: "Stop Thinking Negative",
    page: "thanks-stop-thinking-negative-bk-14c8cba963.html",
    files: [
      ["PDF", "Stop-Thinking-Negative-bk-14c8cba963.pdf"],
    ],
  },
  plink_1UUspzLfqCbvloYw3Ued2rwt: {
    lang: "en",
    name: "After Hours",
    page: "thanks-after-hours-bk-f827bd26da.html",
    files: [
      ["PDF", "After-Hours-bk-f827bd26da.pdf"],
      ["EPUB", "After-Hours-bk-f827bd26da.epub"],
    ],
  },
  plink_1UVs3tLfqCbvloYw1Oj48Pvz: {
    lang: "en",
    name: "100 Prompts for Meta AI",
    page: "thanks-100-prompts-meta-ai-bk-0c068db84e.html",
    files: [
      ["PDF", "100-Prompts-for-Meta-AI-bk-0c068db84e.pdf"],
      ["EPUB", "100-Prompts-for-Meta-AI-bk-0c068db84e.epub"],
    ],
  },
  plink_1UtQQJLfqCbvloYwZpk634nQ: {
    lang: "en",
    name: "100 Prompts for Meta AI",
    page: "thanks-100-prompts-meta-ai-bk-0c068db84e.html",
    files: [
      ["PDF", "100-Prompts-for-Meta-AI-bk-0c068db84e.pdf"],
      ["EPUB", "100-Prompts-for-Meta-AI-bk-0c068db84e.epub"],
    ],
  },
  plink_1UVs4uLfqCbvloYwVuVnj7mK: {
    lang: "en",
    name: "The AI Data Leak",
    page: "thanks-ai-data-leak-bk-5f3e872344.html",
    files: [
      ["PDF", "The-AI-Data-Leak-bk-5f3e872344.pdf"],
      ["EPUB", "The-AI-Data-Leak-bk-5f3e872344.epub"],
    ],
  },
  plink_1UVs5qLfqCbvloYw8hHaih9W: {
    lang: "en",
    name: "The Hidden Cost of AI",
    page: "thanks-hidden-cost-of-ai-bk-420a654b0c.html",
    files: [
      ["PDF", "The-Hidden-Cost-of-AI-bk-420a654b0c.pdf"],
      ["EPUB", "The-Hidden-Cost-of-AI-bk-420a654b0c.epub"],
    ],
  },
  plink_1UtQS9LfqCbvloYw5BtZt1p4: {
    lang: "en",
    name: "The Hidden Cost of AI",
    page: "thanks-hidden-cost-of-ai-bk-420a654b0c.html",
    files: [
      ["PDF", "The-Hidden-Cost-of-AI-bk-420a654b0c.pdf"],
      ["EPUB", "The-Hidden-Cost-of-AI-bk-420a654b0c.epub"],
    ],
  },
  plink_1UVs8HLfqCbvloYwyLEENKa0: {
    lang: "en",
    name: "Your Data Is the Target",
    page: "thanks-your-data-is-the-target-bk-ec7b432d59.html",
    files: [
      ["PDF", "Your-Data-Is-the-Target-bk-ec7b432d59.pdf"],
      ["EPUB", "Your-Data-Is-the-Target-bk-ec7b432d59.epub"],
    ],
  },
  plink_1UtQSeLfqCbvloYwppJY91Sk: {
    lang: "en",
    name: "Your Data Is the Target",
    page: "thanks-your-data-is-the-target-bk-ec7b432d59.html",
    files: [
      ["PDF", "Your-Data-Is-the-Target-bk-ec7b432d59.pdf"],
      ["EPUB", "Your-Data-Is-the-Target-bk-ec7b432d59.epub"],
    ],
  },
  plink_1UVs9SLfqCbvloYw9lXMLbmc: {
    lang: "en",
    name: "Who Are You Hiring?",
    page: "thanks-who-are-you-hiring-bk-4d3d5e57b5.html",
    files: [
      ["PDF", "Who-Are-You-Hiring-bk-4d3d5e57b5.pdf"],
      ["EPUB", "Who-Are-You-Hiring-bk-4d3d5e57b5.epub"],
    ],
  },
  plink_1UtQSZLfqCbvloYwasKXVD4n: {
    lang: "en",
    name: "Who Are You Hiring?",
    page: "thanks-who-are-you-hiring-bk-4d3d5e57b5.html",
    files: [
      ["PDF", "Who-Are-You-Hiring-bk-4d3d5e57b5.pdf"],
      ["EPUB", "Who-Are-You-Hiring-bk-4d3d5e57b5.epub"],
    ],
  },
  plink_1UVsAwLfqCbvloYwzv2FGiBf: {
    lang: "en",
    name: "The AI Invoice Scam Survival Guide",
    page: "thanks-ai-invoice-scam-bk-b66809f4b1.html",
    files: [
      ["PDF", "The-AI-Invoice-Scam-Survival-Guide-bk-b66809f4b1.pdf"],
      ["EPUB", "The-AI-Invoice-Scam-Survival-Guide-bk-b66809f4b1.epub"],
    ],
  },
  plink_1UtQRlLfqCbvloYwe75a8EDy: {
    lang: "en",
    name: "The AI Invoice Scam Survival Guide",
    page: "thanks-ai-invoice-scam-bk-b66809f4b1.html",
    files: [
      ["PDF", "The-AI-Invoice-Scam-Survival-Guide-bk-b66809f4b1.pdf"],
      ["EPUB", "The-AI-Invoice-Scam-Survival-Guide-bk-b66809f4b1.epub"],
    ],
  },
  plink_1UVsBqLfqCbvloYwP6G6ahaA: {
    lang: "en",
    name: "Before You Give AI the Keys",
    page: "thanks-before-you-give-ai-the-keys-bk-cd9cb960c1.html",
    files: [
      ["PDF", "Before-You-Give-AI-the-Keys-bk-cd9cb960c1.pdf"],
      ["EPUB", "Before-You-Give-AI-the-Keys-bk-cd9cb960c1.epub"],
    ],
  },
  plink_1UtQRqLfqCbvloYw3rSsY9Gq: {
    lang: "en",
    name: "Before You Give AI the Keys",
    page: "thanks-before-you-give-ai-the-keys-bk-cd9cb960c1.html",
    files: [
      ["PDF", "Before-You-Give-AI-the-Keys-bk-cd9cb960c1.pdf"],
      ["EPUB", "Before-You-Give-AI-the-Keys-bk-cd9cb960c1.epub"],
    ],
  },
  plink_1UVsCcLfqCbvloYwfowgPsb4: {
    lang: "en",
    name: "The Hidden Risk of Connected Apps",
    page: "thanks-hidden-risk-connected-apps-bk-18f2dd868d.html",
    files: [
      ["PDF", "The-Hidden-Risk-of-Connected-Apps-bk-18f2dd868d.pdf"],
      ["EPUB", "The-Hidden-Risk-of-Connected-Apps-bk-18f2dd868d.epub"],
      ["XLSX", "Connected-App-Audit-Workbook-bk-18f2dd868d.xlsx"],
    ],
  },
  plink_1UtQSBLfqCbvloYw2inNN2v6: {
    lang: "en",
    name: "The Hidden Risk of Connected Apps",
    page: "thanks-hidden-risk-connected-apps-bk-18f2dd868d.html",
    files: [
      ["PDF", "The-Hidden-Risk-of-Connected-Apps-bk-18f2dd868d.pdf"],
      ["EPUB", "The-Hidden-Risk-of-Connected-Apps-bk-18f2dd868d.epub"],
      ["XLSX", "Connected-App-Audit-Workbook-bk-18f2dd868d.xlsx"],
    ],
  },
  plink_1UVsDRLfqCbvloYw3Vsk6VqZ: {
    lang: "en",
    name: "Don't Trust the Voice",
    page: "thanks-dont-trust-the-voice-bk-841b07846f.html",
    files: [
      ["PDF", "Dont-Trust-The-Voice-bk-841b07846f.pdf"],
      ["EPUB", "Dont-Trust-The-Voice-bk-841b07846f.epub"],
    ],
  },
  plink_1UtQS3LfqCbvloYwljv8T1pX: {
    lang: "en",
    name: "Don't Trust the Voice",
    page: "thanks-dont-trust-the-voice-bk-841b07846f.html",
    files: [
      ["PDF", "Dont-Trust-The-Voice-bk-841b07846f.pdf"],
      ["EPUB", "Dont-Trust-The-Voice-bk-841b07846f.epub"],
    ],
  },
  plink_1UVsDzLfqCbvloYwAy4w25uF: {
    lang: "en",
    name: "When Your AI Chatbot Leaks Data",
    page: "thanks-chatbot-leaks-data-bk-d2124e29aa.html",
    files: [
      ["PDF", "When-Your-AI-Chatbot-Leaks-Data-bk-d2124e29aa.pdf"],
      ["EPUB", "When-Your-AI-Chatbot-Leaks-Data-bk-d2124e29aa.epub"],
    ],
  },
  plink_1UtQSYLfqCbvloYw8aqAaSLc: {
    lang: "en",
    name: "When Your AI Chatbot Leaks Data",
    page: "thanks-chatbot-leaks-data-bk-d2124e29aa.html",
    files: [
      ["PDF", "When-Your-AI-Chatbot-Leaks-Data-bk-d2124e29aa.pdf"],
      ["EPUB", "When-Your-AI-Chatbot-Leaks-Data-bk-d2124e29aa.epub"],
    ],
  },
  plink_1UXn1dLfqCbvloYwDyhdYFJT: {
    lang: "en",
    name: "The Third-Party Risk Problem",
    page: "thanks-third-party-risk-bk-f7982d6e23.html",
    files: [
      ["PDF", "The-Third-Party-Risk-Problem-bk-f7982d6e23.pdf"],
      ["EPUB", "The-Third-Party-Risk-Problem-bk-f7982d6e23.epub"],
    ],
  },
  plink_1UtQSQLfqCbvloYw1AkVRQF9: {
    lang: "en",
    name: "The Third-Party Risk Problem",
    page: "thanks-third-party-risk-bk-f7982d6e23.html",
    files: [
      ["PDF", "The-Third-Party-Risk-Problem-bk-f7982d6e23.pdf"],
      ["EPUB", "The-Third-Party-Risk-Problem-bk-f7982d6e23.epub"],
    ],
  },
  plink_1UXn7NLfqCbvloYwRZsjhH41: {
    lang: "en",
    name: "The Data Retention Mistake",
    page: "thanks-data-retention-mistake-bk-9776ee4f4a.html",
    files: [
      ["PDF", "The-Data-Retention-Mistake-bk-9776ee4f4a.pdf"],
      ["EPUB", "The-Data-Retention-Mistake-bk-9776ee4f4a.epub"],
    ],
  },
  plink_1UtQRzLfqCbvloYwb1oadlon: {
    lang: "en",
    name: "The Data Retention Mistake",
    page: "thanks-data-retention-mistake-bk-9776ee4f4a.html",
    files: [
      ["PDF", "The-Data-Retention-Mistake-bk-9776ee4f4a.pdf"],
      ["EPUB", "The-Data-Retention-Mistake-bk-9776ee4f4a.epub"],
    ],
  },
  plink_1UXn8QLfqCbvloYw8aOBv6Gt: {
    lang: "en",
    name: "The 30-Day GDPR Challenge",
    page: "thanks-30-day-gdpr-challenge-bk-fb0cb3e622.html",
    files: [
      ["PDF", "The-30-Day-GDPR-Challenge-bk-fb0cb3e622.pdf"],
    ],
  },
  plink_1UtQRdLfqCbvloYwUqMIYYR7: {
    lang: "en",
    name: "The 30-Day GDPR Challenge",
    page: "thanks-30-day-gdpr-challenge-bk-fb0cb3e622.html",
    files: [
      ["PDF", "The-30-Day-GDPR-Challenge-bk-fb0cb3e622.pdf"],
    ],
  },
  plink_1UXn9SLfqCbvloYwW5swV3ib: {
    lang: "en",
    name: "Who Is Responsible When AI Makes a Mistake?",
    page: "thanks-who-is-responsible-ai-bk-71361d1b64.html",
    files: [
      ["PDF", "Who-Is-Responsible-When-AI-Makes-a-Mistake-bk-71361d1b64.pdf"],
      ["EPUB", "Who-Is-Responsible-When-AI-Makes-a-Mistake-bk-71361d1b64.epub"],
    ],
  },
  plink_1UtQScLfqCbvloYwxi8xe2GW: {
    lang: "en",
    name: "Who Is Responsible When AI Makes a Mistake?",
    page: "thanks-who-is-responsible-ai-bk-71361d1b64.html",
    files: [
      ["PDF", "Who-Is-Responsible-When-AI-Makes-a-Mistake-bk-71361d1b64.pdf"],
      ["EPUB", "Who-Is-Responsible-When-AI-Makes-a-Mistake-bk-71361d1b64.epub"],
    ],
  },
  plink_1UXnAULfqCbvloYwdLBeyArL: {
    lang: "en",
    name: "Your Business Has Been Hacked",
    page: "thanks-business-hacked-bk-1cba4f02c4.html",
    files: [
      ["PDF", "Your-Business-Has-Been-Hacked-bk-1cba4f02c4.pdf"],
      ["EPUB", "Your-Business-Has-Been-Hacked-bk-1cba4f02c4.epub"],
    ],
  },
  plink_1UtQSdLfqCbvloYwLPrBqis6: {
    lang: "en",
    name: "Your Business Has Been Hacked",
    page: "thanks-business-hacked-bk-1cba4f02c4.html",
    files: [
      ["PDF", "Your-Business-Has-Been-Hacked-bk-1cba4f02c4.pdf"],
      ["EPUB", "Your-Business-Has-Been-Hacked-bk-1cba4f02c4.epub"],
    ],
  },
  plink_1UXnBWLfqCbvloYw1Mb5vBYp: {
    lang: "en",
    name: "Your Employees Are Your Biggest Data Risk",
    page: "thanks-employees-data-risk-bk-c56cf323b3.html",
    files: [
      ["PDF", "Your-Employees-Are-Your-Biggest-Data-Risk-bk-c56cf323b3.pdf"],
      ["EPUB", "Your-Employees-Are-Your-Biggest-Data-Risk-bk-c56cf323b3.epub"],
    ],
  },
  plink_1UtQSfLfqCbvloYwBHOOeJjM: {
    lang: "en",
    name: "Your Employees Are Your Biggest Data Risk",
    page: "thanks-employees-data-risk-bk-c56cf323b3.html",
    files: [
      ["PDF", "Your-Employees-Are-Your-Biggest-Data-Risk-bk-c56cf323b3.pdf"],
      ["EPUB", "Your-Employees-Are-Your-Biggest-Data-Risk-bk-c56cf323b3.epub"],
    ],
  },
  plink_1UXnCYLfqCbvloYwRzMgL29Q: {
    lang: "en",
    name: "The Fake Customer Problem",
    page: "thanks-fake-customer-problem-bk-67f1a400a3.html",
    files: [
      ["PDF", "The-Fake-Customer-Problem-bk-67f1a400a3.pdf"],
      ["EPUB", "The-Fake-Customer-Problem-bk-67f1a400a3.epub"],
    ],
  },
  plink_1UtQS4LfqCbvloYwXWCgV6V7: {
    lang: "en",
    name: "The Fake Customer Problem",
    page: "thanks-fake-customer-problem-bk-67f1a400a3.html",
    files: [
      ["PDF", "The-Fake-Customer-Problem-bk-67f1a400a3.pdf"],
      ["EPUB", "The-Fake-Customer-Problem-bk-67f1a400a3.epub"],
    ],
  },
  plink_1UXnDZLfqCbvloYwXflzOTMD: {
    lang: "en",
    name: "The Hidden Cost of Free Business Tools",
    page: "thanks-free-business-tools-bk-cde433ef83.html",
    files: [
      ["PDF", "The-Hidden-Cost-of-Free-Business-Tools-bk-cde433ef83.pdf"],
      ["EPUB", "The-Hidden-Cost-of-Free-Business-Tools-bk-cde433ef83.epub"],
    ],
  },
  plink_1UtQSALfqCbvloYwTCHE8Yru: {
    lang: "en",
    name: "The Hidden Cost of Free Business Tools",
    page: "thanks-free-business-tools-bk-cde433ef83.html",
    files: [
      ["PDF", "The-Hidden-Cost-of-Free-Business-Tools-bk-cde433ef83.pdf"],
      ["EPUB", "The-Hidden-Cost-of-Free-Business-Tools-bk-cde433ef83.epub"],
    ],
  },
  plink_1UXnEaLfqCbvloYwWtFzCf8x: {
    lang: "en",
    name: "The Freelancer’s Data Protection Guide",
    page: "thanks-freelancers-data-protection-bk-f85cc8f802.html",
    files: [
      ["PDF", "The-Freelancers-Data-Protection-Guide-bk-f85cc8f802.pdf"],
    ],
  },
  plink_1UtQS7LfqCbvloYwbnA0xP3k: {
    lang: "en",
    name: "The Freelancer’s Data Protection Guide",
    page: "thanks-freelancers-data-protection-bk-f85cc8f802.html",
    files: [
      ["PDF", "The-Freelancers-Data-Protection-Guide-bk-f85cc8f802.pdf"],
    ],
  },
  plink_1UXnFaLfqCbvloYwps3xhkbJ: {
    lang: "en",
    name: "The Privacy-Safe Online Shop",
    page: "thanks-privacy-safe-online-shop-bk-36a6151545.html",
    files: [
      ["PDF", "The-Privacy-Safe-Online-Shop-bk-36a6151545.pdf"],
      ["EPUB", "The-Privacy-Safe-Online-Shop-bk-36a6151545.epub"],
    ],
  },
  plink_1UtQSGLfqCbvloYw6e3OoiwW: {
    lang: "en",
    name: "The Privacy-Safe Online Shop",
    page: "thanks-privacy-safe-online-shop-bk-36a6151545.html",
    files: [
      ["PDF", "The-Privacy-Safe-Online-Shop-bk-36a6151545.pdf"],
      ["EPUB", "The-Privacy-Safe-Online-Shop-bk-36a6151545.epub"],
    ],
  },
  plink_1UXnGbLfqCbvloYwZ7XSKItg: {
    lang: "en",
    name: "The 2026 Social Media Lexicon",
    page: "thanks-social-media-lexicon-2026-bk-8d55eec0f1.html",
    files: [
      ["PDF", "The-2026-Social-Media-Lexicon-bk-8d55eec0f1.pdf"],
      ["EPUB", "The-2026-Social-Media-Lexicon-bk-8d55eec0f1.epub"],
    ],
  },
  plink_1UtQRcLfqCbvloYwqr9LaOLs: {
    lang: "en",
    name: "The 2026 Social Media Lexicon",
    page: "thanks-social-media-lexicon-2026-bk-8d55eec0f1.html",
    files: [
      ["PDF", "The-2026-Social-Media-Lexicon-bk-8d55eec0f1.pdf"],
      ["EPUB", "The-2026-Social-Media-Lexicon-bk-8d55eec0f1.epub"],
    ],
  },
  plink_1UaF6FLfqCbvloYwrxQUeoYk: {
    lang: "en",
    name: "Your Suppliers Are Your Security Risk",
    page: "thanks-suppliers-security-risk-bk-8e0a534fd4.html",
    files: [
      ["PDF", "Your-Suppliers-Are-Your-Security-Risk-bk-8e0a534fd4.pdf"],
      ["EPUB", "Your-Suppliers-Are-Your-Security-Risk-bk-8e0a534fd4.epub"],
    ],
  },
  plink_1UtQShLfqCbvloYwmqcDre8L: {
    lang: "en",
    name: "Your Suppliers Are Your Security Risk",
    page: "thanks-suppliers-security-risk-bk-8e0a534fd4.html",
    files: [
      ["PDF", "Your-Suppliers-Are-Your-Security-Risk-bk-8e0a534fd4.pdf"],
      ["EPUB", "Your-Suppliers-Are-Your-Security-Risk-bk-8e0a534fd4.epub"],
    ],
  },
  plink_1UaF91LfqCbvloYwy8xHAyhz: {
    lang: "en",
    name: "When AI Acts on Your Behalf",
    page: "thanks-when-ai-acts-bk-08053b43b0.html",
    files: [
      ["PDF", "When-AI-Acts-on-Your-Behalf-bk-08053b43b0.pdf"],
      ["EPUB", "When-AI-Acts-on-Your-Behalf-bk-08053b43b0.epub"],
    ],
  },
  plink_1UaFC0LfqCbvloYwAnN9CTl1: {
    lang: "en",
    name: "The Prompt Injection Problem",
    page: "thanks-prompt-injection-problem-bk-7d1ccc6492.html",
    files: [
      ["PDF", "The-Prompt-Injection-Problem-bk-7d1ccc6492.pdf"],
      ["EPUB", "The-Prompt-Injection-Problem-bk-7d1ccc6492.epub"],
    ],
  },
  plink_1UtQSJLfqCbvloYwOOKEQJHZ: {
    lang: "en",
    name: "The Prompt Injection Problem",
    page: "thanks-prompt-injection-problem-bk-7d1ccc6492.html",
    files: [
      ["PDF", "The-Prompt-Injection-Problem-bk-7d1ccc6492.pdf"],
      ["EPUB", "The-Prompt-Injection-Problem-bk-7d1ccc6492.epub"],
    ],
  },
  plink_1UaFCyLfqCbvloYwVaJhHY8o: {
    lang: "en",
    name: "The First 24 Hours of a Cyberattack",
    page: "thanks-first-24-hours-cyberattack-bk-70d5420928.html",
    files: [
      ["PDF", "The-First-24-Hours-of-a-Cyberattack-bk-70d5420928.pdf"],
      ["EPUB", "The-First-24-Hours-of-a-Cyberattack-bk-70d5420928.epub"],
    ],
  },
  plink_1UtQS6LfqCbvloYwdFAbqvUN: {
    lang: "en",
    name: "The First 24 Hours of a Cyberattack",
    page: "thanks-first-24-hours-cyberattack-bk-70d5420928.html",
    files: [
      ["PDF", "The-First-24-Hours-of-a-Cyberattack-bk-70d5420928.pdf"],
      ["EPUB", "The-First-24-Hours-of-a-Cyberattack-bk-70d5420928.epub"],
    ],
  },
  plink_1UaFDtLfqCbvloYw5w9JfOIi: {
    lang: "en",
    name: "The AI Disclosure Trap",
    page: "thanks-ai-disclosure-trap-bk-3cd04df078.html",
    files: [
      ["PDF", "The-AI-Disclosure-Trap-bk-3cd04df078.pdf"],
      ["EPUB", "The-AI-Disclosure-Trap-bk-3cd04df078.epub"],
    ],
  },
  plink_1UtQRiLfqCbvloYwIA5XpiHf: {
    lang: "en",
    name: "The AI Disclosure Trap",
    page: "thanks-ai-disclosure-trap-bk-3cd04df078.html",
    files: [
      ["PDF", "The-AI-Disclosure-Trap-bk-3cd04df078.pdf"],
      ["EPUB", "The-AI-Disclosure-Trap-bk-3cd04df078.epub"],
    ],
  },
  plink_1UaFGjLfqCbvloYw5RcRszJM: {
    lang: "en",
    name: "The AI Skills Trap",
    page: "thanks-the-ai-skills-trap-bk-fec3b59860.html",
    files: [
      ["PDF", "The-AI-Skills-Trap-bk-fec3b59860.pdf"],
      ["EPUB", "The-AI-Skills-Trap-bk-fec3b59860.epub"],
    ],
  },
  plink_1UtQRnLfqCbvloYwTy4Clvg5: {
    lang: "en",
    name: "The AI Skills Trap",
    page: "thanks-the-ai-skills-trap-bk-fec3b59860.html",
    files: [
      ["PDF", "The-AI-Skills-Trap-bk-fec3b59860.pdf"],
      ["EPUB", "The-AI-Skills-Trap-bk-fec3b59860.epub"],
    ],
  },
  plink_1UaFJiLfqCbvloYw2aspPkTw: {
    lang: "en",
    name: "The Fake Fix",
    page: "thanks-the-fake-fix-bk-e617c9ebc8.html",
    files: [
      ["PDF", "The-Fake-Fix-bk-e617c9ebc8.pdf"],
      ["EPUB", "The-Fake-Fix-bk-e617c9ebc8.epub"],
    ],
  },
  plink_1UtQS4LfqCbvloYwehla90no: {
    lang: "en",
    name: "The Fake Fix",
    page: "thanks-the-fake-fix-bk-e617c9ebc8.html",
    files: [
      ["PDF", "The-Fake-Fix-bk-e617c9ebc8.pdf"],
      ["EPUB", "The-Fake-Fix-bk-e617c9ebc8.epub"],
    ],
  },
  plink_1UaFKkLfqCbvloYwXDXq0xRb: {
    lang: "en",
    name: "The Breach Came Through Your Supplier",
    page: "thanks-breach-came-through-your-supplier-bk-488785e76f.html",
    files: [
      ["PDF", "The-Breach-Came-Through-Your-Supplier-bk-488785e76f.pdf"],
      ["EPUB", "The-Breach-Came-Through-Your-Supplier-bk-488785e76f.epub"],
    ],
  },
  plink_1UtQRsLfqCbvloYw74IvkeT0: {
    lang: "en",
    name: "The Breach Came Through Your Supplier",
    page: "thanks-breach-came-through-your-supplier-bk-488785e76f.html",
    files: [
      ["PDF", "The-Breach-Came-Through-Your-Supplier-bk-488785e76f.pdf"],
      ["EPUB", "The-Breach-Came-Through-Your-Supplier-bk-488785e76f.epub"],
    ],
  },
  plink_1UaFLnLfqCbvloYwj375J6ZR: {
    lang: "en",
    name: "The Account Nobody Remembered",
    page: "thanks-account-nobody-remembered-bk-0a510ac513.html",
    files: [
      ["PDF", "The-Account-Nobody-Remembered-bk-0a510ac513.pdf"],
      ["EPUB", "The-Account-Nobody-Remembered-bk-0a510ac513.epub"],
    ],
  },
  plink_1UtQRfLfqCbvloYwRo9PdkTc: {
    lang: "en",
    name: "The Account Nobody Remembered",
    page: "thanks-account-nobody-remembered-bk-0a510ac513.html",
    files: [
      ["PDF", "The-Account-Nobody-Remembered-bk-0a510ac513.pdf"],
      ["EPUB", "The-Account-Nobody-Remembered-bk-0a510ac513.epub"],
    ],
  },
  plink_1UaFMpLfqCbvloYwXTZZH4Yu: {
    lang: "en",
    name: "When Automation Goes Wrong",
    page: "thanks-when-automation-goes-wrong-bk-b4b4fa1a6d.html",
    files: [
      ["PDF", "When-Automation-Goes-Wrong-bk-b4b4fa1a6d.pdf"],
      ["EPUB", "When-Automation-Goes-Wrong-bk-b4b4fa1a6d.epub"],
    ],
  },
  plink_1UtQSVLfqCbvloYwhikfnkl3: {
    lang: "en",
    name: "When Automation Goes Wrong",
    page: "thanks-when-automation-goes-wrong-bk-b4b4fa1a6d.html",
    files: [
      ["PDF", "When-Automation-Goes-Wrong-bk-b4b4fa1a6d.pdf"],
      ["EPUB", "When-Automation-Goes-Wrong-bk-b4b4fa1a6d.epub"],
    ],
  },
  plink_1UaFNvLfqCbvloYwVOH8HaVT: {
    lang: "en",
    name: "Your Data Has More Than One Owner",
    page: "thanks-data-has-more-than-one-owner-bk-d560fd7a69.html",
    files: [
      ["PDF", "Your-Data-Has-More-Than-One-Owner-bk-d560fd7a69.pdf"],
      ["EPUB", "Your-Data-Has-More-Than-One-Owner-bk-d560fd7a69.epub"],
    ],
  },
  plink_1UtQSeLfqCbvloYw10onBvsl: {
    lang: "en",
    name: "Your Data Has More Than One Owner",
    page: "thanks-data-has-more-than-one-owner-bk-d560fd7a69.html",
    files: [
      ["PDF", "Your-Data-Has-More-Than-One-Owner-bk-d560fd7a69.pdf"],
      ["EPUB", "Your-Data-Has-More-Than-One-Owner-bk-d560fd7a69.epub"],
    ],
  },
  plink_1UbjbCLfqCbvloYw0ji3BZ88: {
    lang: "en",
    name: "Scan Before You Trust",
    page: "thanks-scan-before-you-trust-bk-88732ab937.html",
    files: [
      ["PDF", "Scan-Before-You-Trust-bk-88732ab937.pdf"],
      ["EPUB", "Scan-Before-You-Trust-bk-88732ab937.epub"],
    ],
  },
  plink_1UtQSMLfqCbvloYw5hYPQnyN: {
    lang: "en",
    name: "Scan Before You Trust",
    page: "thanks-scan-before-you-trust-bk-88732ab937.html",
    files: [
      ["PDF", "Scan-Before-You-Trust-bk-88732ab937.pdf"],
      ["EPUB", "Scan-Before-You-Trust-bk-88732ab937.epub"],
    ],
  },
  plink_1UbjdgLfqCbvloYwf9Vx1Bun: {
    lang: "en",
    name: "The AI Literacy File",
    page: "thanks-ai-literacy-file-bk-b35fdd9dc4.html",
    files: [
      ["PDF", "The-AI-Literacy-File-bk-b35fdd9dc4.pdf"],
      ["EPUB", "The-AI-Literacy-File-bk-b35fdd9dc4.epub"],
    ],
  },
  plink_1UtQRmLfqCbvloYwYN86WJsa: {
    lang: "en",
    name: "The AI Literacy File",
    page: "thanks-ai-literacy-file-bk-b35fdd9dc4.html",
    files: [
      ["PDF", "The-AI-Literacy-File-bk-b35fdd9dc4.pdf"],
      ["EPUB", "The-AI-Literacy-File-bk-b35fdd9dc4.epub"],
    ],
  },
  plink_1Ubjf3LfqCbvloYwasHbXioF: {
    lang: "en",
    name: "The AI Disclosure Playbook",
    page: "thanks-ai-disclosure-playbook-bk-c875277b13.html",
    files: [
      ["PDF", "The-AI-Disclosure-Playbook-bk-c875277b13.pdf"],
      ["EPUB", "The-AI-Disclosure-Playbook-bk-c875277b13.epub"],
    ],
  },
  plink_1UtQRhLfqCbvloYwEO8HZ13y: {
    lang: "en",
    name: "The AI Disclosure Playbook",
    page: "thanks-ai-disclosure-playbook-bk-c875277b13.html",
    files: [
      ["PDF", "The-AI-Disclosure-Playbook-bk-c875277b13.pdf"],
      ["EPUB", "The-AI-Disclosure-Playbook-bk-c875277b13.epub"],
    ],
  },
  plink_1UbjfuLfqCbvloYw3rBL6X5R: {
    lang: "en",
    name: "Before the RFP Arrives",
    page: "thanks-before-the-rfp-arrives-bk-d3ded44d70.html",
    files: [
      ["PDF", "Before-the-RFP-Arrives-bk-d3ded44d70.pdf"],
      ["EPUB", "Before-the-RFP-Arrives-bk-d3ded44d70.epub"],
    ],
  },
  plink_1UtQRpLfqCbvloYwmNv1cgT3: {
    lang: "en",
    name: "Before the RFP Arrives",
    page: "thanks-before-the-rfp-arrives-bk-d3ded44d70.html",
    files: [
      ["PDF", "Before-the-RFP-Arrives-bk-d3ded44d70.pdf"],
      ["EPUB", "Before-the-RFP-Arrives-bk-d3ded44d70.epub"],
    ],
  },
  plink_1UbjgfLfqCbvloYwXDAe3HQ0: {
    lang: "en",
    name: "The Cloud Exit Plan",
    page: "thanks-cloud-exit-plan-bk-d59304db4c.html",
    files: [
      ["PDF", "The-Cloud-Exit-Plan-bk-d59304db4c.pdf"],
      ["EPUB", "The-Cloud-Exit-Plan-bk-d59304db4c.epub"],
    ],
  },
  plink_1UtQRvLfqCbvloYw0vmC2VoT: {
    lang: "en",
    name: "The Cloud Exit Plan",
    page: "thanks-cloud-exit-plan-bk-d59304db4c.html",
    files: [
      ["PDF", "The-Cloud-Exit-Plan-bk-d59304db4c.pdf"],
      ["EPUB", "The-Cloud-Exit-Plan-bk-d59304db4c.epub"],
    ],
  },
  plink_1UbjhQLfqCbvloYwgvDWQS51: {
    lang: "en",
    name: "The Cyber Claim File",
    page: "thanks-cyber-claim-file-bk-4e1d56dbe8.html",
    files: [
      ["PDF", "The-Cyber-Claim-File-bk-4e1d56dbe8.pdf"],
      ["EPUB", "The-Cyber-Claim-File-bk-4e1d56dbe8.epub"],
    ],
  },
  plink_1UtQRxLfqCbvloYwu5G0eOPv: {
    lang: "en",
    name: "The Cyber Claim File",
    page: "thanks-cyber-claim-file-bk-4e1d56dbe8.html",
    files: [
      ["PDF", "The-Cyber-Claim-File-bk-4e1d56dbe8.pdf"],
      ["EPUB", "The-Cyber-Claim-File-bk-4e1d56dbe8.epub"],
    ],
  },
  plink_1UbjiALfqCbvloYwxtRvYaQz: {
    lang: "en",
    name: "Passkeys at Work",
    page: "thanks-passkeys-at-work-bk-67c3f2207f.html",
    files: [
      ["PDF", "Passkeys-at-Work-bk-67c3f2207f.pdf"],
      ["EPUB", "Passkeys-at-Work-bk-67c3f2207f.epub"],
    ],
  },
  plink_1UtQSFLfqCbvloYwYZMSOzju: {
    lang: "en",
    name: "Passkeys at Work",
    page: "thanks-passkeys-at-work-bk-67c3f2207f.html",
    files: [
      ["PDF", "Passkeys-at-Work-bk-67c3f2207f.pdf"],
      ["EPUB", "Passkeys-at-Work-bk-67c3f2207f.epub"],
    ],
  },
  plink_1UbjiwLfqCbvloYwRKQ491fI: {
    lang: "en",
    name: "The Wallet at Work",
    page: "thanks-the-wallet-at-work-bk-5174cd3a86.html",
    files: [
      ["PDF", "The-Wallet-at-Work-bk-5174cd3a86.pdf"],
      ["EPUB", "The-Wallet-at-Work-bk-5174cd3a86.epub"],
    ],
  },
  plink_1UtQSTLfqCbvloYwI2gq8zv8: {
    lang: "en",
    name: "The Wallet at Work",
    page: "thanks-the-wallet-at-work-bk-5174cd3a86.html",
    files: [
      ["PDF", "The-Wallet-at-Work-bk-5174cd3a86.pdf"],
      ["EPUB", "The-Wallet-at-Work-bk-5174cd3a86.epub"],
    ],
  },
  plink_1UbjjiLfqCbvloYw7RDtNJaD: {
    lang: "en",
    name: "The Meeting Bot Is in the Room",
    page: "thanks-meeting-bot-is-in-the-room-bk-56b8dcc4d3.html",
    files: [
      ["PDF", "The-Meeting-Bot-Is-in-the-Room-bk-56b8dcc4d3.pdf"],
      ["EPUB", "The-Meeting-Bot-Is-in-the-Room-bk-56b8dcc4d3.epub"],
    ],
  },
  plink_1UtQSELfqCbvloYwinLkQRSh: {
    lang: "en",
    name: "The Meeting Bot Is in the Room",
    page: "thanks-meeting-bot-is-in-the-room-bk-56b8dcc4d3.html",
    files: [
      ["PDF", "The-Meeting-Bot-Is-in-the-Room-bk-56b8dcc4d3.pdf"],
      ["EPUB", "The-Meeting-Bot-Is-in-the-Room-bk-56b8dcc4d3.epub"],
    ],
  },
  plink_1UbjkRLfqCbvloYwHD5iH7rK: {
    lang: "en",
    name: "From PDF to Peppol",
    page: "thanks-from-pdf-to-peppol-bk-795cb98050.html",
    files: [
      ["PDF", "From-PDF-to-Peppol-bk-795cb98050.pdf"],
      ["EPUB", "From-PDF-to-Peppol-bk-795cb98050.epub"],
    ],
  },
  plink_1UtQS8LfqCbvloYw0RgP9XLR: {
    lang: "en",
    name: "From PDF to Peppol",
    page: "thanks-from-pdf-to-peppol-bk-795cb98050.html",
    files: [
      ["PDF", "From-PDF-to-Peppol-bk-795cb98050.pdf"],
      ["EPUB", "From-PDF-to-Peppol-bk-795cb98050.epub"],
    ],
  },
  plink_1UbjlrLfqCbvloYwClEUQZdw: {
    lang: "en",
    name: "The Booking Desk Is a Security Boundary",
    page: "thanks-booking-desk-security-boundary-bk-d7e400e0e9.html",
    files: [
      ["PDF", "The-Booking-Desk-Is-a-Security-Boundary-bk-d7e400e0e9.pdf"],
      ["EPUB", "The-Booking-Desk-Is-a-Security-Boundary-bk-d7e400e0e9.epub"],
    ],
  },
  plink_1UtQRrLfqCbvloYwqtQTWz6E: {
    lang: "en",
    name: "The Booking Desk Is a Security Boundary",
    page: "thanks-booking-desk-security-boundary-bk-d7e400e0e9.html",
    files: [
      ["PDF", "The-Booking-Desk-Is-a-Security-Boundary-bk-d7e400e0e9.pdf"],
      ["EPUB", "The-Booking-Desk-Is-a-Security-Boundary-bk-d7e400e0e9.epub"],
    ],
  },
  plink_1UbjvQLfqCbvloYwIVW1EYas: {
    lang: "en",
    name: "Der Cloud-Exit-Plan",
    page: "thanks-der-cloud-exit-plan-bk-52997f6a4c.html",
    files: [
      ["PDF", "Der-Cloud-Exit-Plan-bk-52997f6a4c.pdf"],
      ["EPUB", "Der-Cloud-Exit-Plan-bk-52997f6a4c.epub"],
    ],
  },
  plink_1UtQS0LfqCbvloYwMG6Mcd6H: {
    lang: "en",
    name: "Der Cloud-Exit-Plan",
    page: "thanks-der-cloud-exit-plan-bk-52997f6a4c.html",
    files: [
      ["PDF", "Der-Cloud-Exit-Plan-bk-52997f6a4c.pdf"],
      ["EPUB", "Der-Cloud-Exit-Plan-bk-52997f6a4c.epub"],
    ],
  },
  plink_1UbjwELfqCbvloYwRiKr0rsi: {
    lang: "en",
    name: "Die Wallet im Unternehmen",
    page: "thanks-die-wallet-im-unternehmen-bk-3d0dd2405b.html",
    files: [
      ["PDF", "Die-Wallet-im-Unternehmen-bk-3d0dd2405b.pdf"],
      ["EPUB", "Die-Wallet-im-Unternehmen-bk-3d0dd2405b.epub"],
    ],
  },
  plink_1UtQS2LfqCbvloYwOk4XCzJ8: {
    lang: "en",
    name: "Die Wallet im Unternehmen",
    page: "thanks-die-wallet-im-unternehmen-bk-3d0dd2405b.html",
    files: [
      ["PDF", "Die-Wallet-im-Unternehmen-bk-3d0dd2405b.pdf"],
      ["EPUB", "Die-Wallet-im-Unternehmen-bk-3d0dd2405b.epub"],
    ],
  },
  plink_1Ubjx3LfqCbvloYwacYs8GcW: {
    lang: "en",
    name: "Turn Your PC Into a Money Machine",
    page: "thanks-turn-your-pc-into-a-money-machine-bk-c49f0690e6.html",
    files: [
      ["PDF", "Turn-Your-PC-Into-a-Money-Machine-bk-c49f0690e6.pdf"],
    ],
  },
  plink_1UtQSRLfqCbvloYw9lkfthXd: {
    lang: "en",
    name: "Turn Your PC Into a Money Machine",
    page: "thanks-turn-your-pc-into-a-money-machine-bk-c49f0690e6.html",
    files: [
      ["PDF", "Turn-Your-PC-Into-a-Money-Machine-bk-c49f0690e6.pdf"],
    ],
  },
  plink_1UbjxnLfqCbvloYwkLYxs8lj: {
    lang: "en",
    name: "Wellness Workbook",
    page: "thanks-wellness-workbook-bk-5a73322969.html",
    files: [
      ["PDF", "Wellness-Workbook-bk-5a73322969.pdf"],
    ],
  },
  plink_1UtQSULfqCbvloYwe2afb2gj: {
    lang: "en",
    name: "Wellness Workbook",
    page: "thanks-wellness-workbook-bk-5a73322969.html",
    files: [
      ["PDF", "Wellness-Workbook-bk-5a73322969.pdf"],
    ],
  },
  plink_1UdtwjLfqCbvloYwMUC1K6ud: {
    lang: "en",
    name: "The Cyber Insurance Evidence File",
    page: "thanks-cyber-insurance-evidence-file-bk-4481e8a938.html",
    files: [
      ["PDF", "The-Cyber-Insurance-Evidence-File-bk-4481e8a938.pdf"],
      ["EPUB", "The-Cyber-Insurance-Evidence-File-bk-4481e8a938.epub"],
    ],
  },
  plink_1UtQRxLfqCbvloYwRULonTkQ: {
    lang: "en",
    name: "The Cyber Insurance Evidence File",
    page: "thanks-cyber-insurance-evidence-file-bk-4481e8a938.html",
    files: [
      ["PDF", "The-Cyber-Insurance-Evidence-File-bk-4481e8a938.pdf"],
      ["EPUB", "The-Cyber-Insurance-Evidence-File-bk-4481e8a938.epub"],
    ],
  },
  plink_1UdtzDLfqCbvloYwOjT7rNIO: {
    lang: "en",
    name: "The Accessible Store Audit",
    page: "thanks-accessible-store-audit-bk-81bf049312.html",
    files: [
      ["PDF", "The-Accessible-Store-Audit-bk-81bf049312.pdf"],
      ["EPUB", "The-Accessible-Store-Audit-bk-81bf049312.epub"],
      ["XLSX", "The-Accessible-Store-Audit-Workbook-bk-81bf049312.xlsx"],
    ],
  },
  plink_1UtQReLfqCbvloYwEgbaLAaT: {
    lang: "en",
    name: "The Accessible Store Audit",
    page: "thanks-accessible-store-audit-bk-81bf049312.html",
    files: [
      ["PDF", "The-Accessible-Store-Audit-bk-81bf049312.pdf"],
      ["EPUB", "The-Accessible-Store-Audit-bk-81bf049312.epub"],
      ["XLSX", "The-Accessible-Store-Audit-Workbook-bk-81bf049312.xlsx"],
    ],
  },
  plink_1Udu1ALfqCbvloYw649nb620: {
    lang: "en",
    name: "The Software Ingredient List",
    page: "thanks-software-ingredient-list-bk-0461a12948.html",
    files: [
      ["PDF", "The-Software-Ingredient-List-bk-0461a12948.pdf"],
      ["EPUB", "The-Software-Ingredient-List-bk-0461a12948.epub"],
    ],
  },
  plink_1UtQSOLfqCbvloYwtkuPxFiA: {
    lang: "en",
    name: "The Software Ingredient List",
    page: "thanks-software-ingredient-list-bk-0461a12948.html",
    files: [
      ["PDF", "The-Software-Ingredient-List-bk-0461a12948.pdf"],
      ["EPUB", "The-Software-Ingredient-List-bk-0461a12948.epub"],
    ],
  },
  plink_1Udu21LfqCbvloYwpN8ixMJW: {
    lang: "en",
    name: "The Honest Checkout",
    page: "thanks-the-honest-checkout-bk-1aaf96183e.html",
    files: [
      ["PDF", "The-Honest-Checkout-bk-1aaf96183e.pdf"],
      ["EPUB", "The-Honest-Checkout-bk-1aaf96183e.epub"],
    ],
  },
  plink_1UtQSCLfqCbvloYw99gIqVdx: {
    lang: "en",
    name: "The Honest Checkout",
    page: "thanks-the-honest-checkout-bk-1aaf96183e.html",
    files: [
      ["PDF", "The-Honest-Checkout-bk-1aaf96183e.pdf"],
      ["EPUB", "The-Honest-Checkout-bk-1aaf96183e.epub"],
    ],
  },
  plink_1Udu2sLfqCbvloYw7FAddkbW: {
    lang: "en",
    name: "The Update Trust Chain",
    page: "thanks-update-trust-chain-bk-3a5b82b839.html",
    files: [
      ["PDF", "The-Update-Trust-Chain-bk-3a5b82b839.pdf"],
      ["EPUB", "The-Update-Trust-Chain-bk-3a5b82b839.epub"],
    ],
  },
  plink_1UtQSSLfqCbvloYwOMTX3KVv: {
    lang: "en",
    name: "The Update Trust Chain",
    page: "thanks-update-trust-chain-bk-3a5b82b839.html",
    files: [
      ["PDF", "The-Update-Trust-Chain-bk-3a5b82b839.pdf"],
      ["EPUB", "The-Update-Trust-Chain-bk-3a5b82b839.epub"],
    ],
  },
  plink_1Udu3iLfqCbvloYwiK7INSxq: {
    lang: "en",
    name: "ChatGPT for the Job Hunt",
    page: "thanks-chatgpt-for-the-job-hunt-bk-650eae26b5.html",
    files: [
      ["PDF", "ChatGPT-for-the-Job-Hunt-bk-650eae26b5.pdf"],
      ["EPUB", "ChatGPT-for-the-Job-Hunt-bk-650eae26b5.epub"],
    ],
  },
  plink_1Udu4eLfqCbvloYwJVklRzCZ: {
    lang: "en",
    name: "ChatGPT, Claude or Gemini?",
    page: "thanks-chatgpt-claude-or-gemini-bk-4c8918b249.html",
    files: [
      ["PDF", "ChatGPT-Claude-or-Gemini-bk-4c8918b249.pdf"],
      ["EPUB", "ChatGPT-Claude-or-Gemini-bk-4c8918b249.epub"],
    ],
  },
  plink_1Udu5fLfqCbvloYwswrvGTHW: {
    lang: "en",
    name: "AI at Work Without Breaking GDPR",
    page: "thanks-ai-at-work-without-breaking-gdpr-bk-bfa819cc1b.html",
    files: [
      ["PDF", "AI-at-Work-Without-Breaking-GDPR-bk-bfa819cc1b.pdf"],
      ["EPUB", "AI-at-Work-Without-Breaking-GDPR-bk-bfa819cc1b.epub"],
    ],
  },
  plink_1UdwQzLfqCbvloYwDwkMsGdZ: {
    lang: "en",
    name: "The Cloud Exit Drill",
    page: "thanks-cloud-exit-drill-bk-f10baaca97.html",
    files: [
      ["PDF", "The-Cloud-Exit-Drill-bk-f10baaca97.pdf"],
      ["EPUB", "The-Cloud-Exit-Drill-bk-f10baaca97.epub"],
    ],
  },
  plink_1UtQRuLfqCbvloYwrFwNuYlY: {
    lang: "en",
    name: "The Cloud Exit Drill",
    page: "thanks-cloud-exit-drill-bk-f10baaca97.html",
    files: [
      ["PDF", "The-Cloud-Exit-Drill-bk-f10baaca97.pdf"],
      ["EPUB", "The-Cloud-Exit-Drill-bk-f10baaca97.epub"],
    ],
  },
  plink_1UdwSCLfqCbvloYweg59z7DI: {
    lang: "en",
    name: "Who Gets Remote Access?",
    page: "thanks-who-gets-remote-access-bk-7b19c0ff54.html",
    files: [
      ["PDF", "Who-Gets-Remote-Access-bk-7b19c0ff54.pdf"],
      ["EPUB", "Who-Gets-Remote-Access-bk-7b19c0ff54.epub"],
    ],
  },
  plink_1UtQSZLfqCbvloYwqls9CvO5: {
    lang: "en",
    name: "Who Gets Remote Access?",
    page: "thanks-who-gets-remote-access-bk-7b19c0ff54.html",
    files: [
      ["PDF", "Who-Gets-Remote-Access-bk-7b19c0ff54.pdf"],
      ["EPUB", "Who-Gets-Remote-Access-bk-7b19c0ff54.epub"],
    ],
  },
  plink_1UdwTDLfqCbvloYw87T00cXK: {
    lang: "en",
    name: "The Product Support Clock",
    page: "thanks-the-product-support-clock-bk-b0fa379f91.html",
    files: [
      ["PDF", "The-Product-Support-Clock-bk-b0fa379f91.pdf"],
      ["EPUB", "The-Product-Support-Clock-bk-b0fa379f91.epub"],
    ],
  },
  plink_1UtQSILfqCbvloYwrtykJvgn: {
    lang: "en",
    name: "The Product Support Clock",
    page: "thanks-the-product-support-clock-bk-b0fa379f91.html",
    files: [
      ["PDF", "The-Product-Support-Clock-bk-b0fa379f91.pdf"],
      ["EPUB", "The-Product-Support-Clock-bk-b0fa379f91.epub"],
    ],
  },
  plink_1UeJFcLfqCbvloYwbBOlillr: {
    lang: "en",
    name: "The Age Check Without the ID",
    page: "thanks-the-age-check-without-the-id-bk-e4b034fa03.html",
    files: [
      ["PDF", "The-Age-Check-Without-the-ID-bk-e4b034fa03.pdf"],
      ["EPUB", "The-Age-Check-Without-the-ID-bk-e4b034fa03.epub"],
    ],
  },
  plink_1UtQRgLfqCbvloYwAafVD5cR: {
    lang: "en",
    name: "The Age Check Without the ID",
    page: "thanks-the-age-check-without-the-id-bk-e4b034fa03.html",
    files: [
      ["PDF", "The-Age-Check-Without-the-ID-bk-e4b034fa03.pdf"],
      ["EPUB", "The-Age-Check-Without-the-ID-bk-e4b034fa03.epub"],
    ],
  },
  plink_1UeJHOLfqCbvloYwXQcS9wBD: {
    lang: "en",
    name: "The QR Code Checkpoint",
    page: "thanks-the-qr-code-checkpoint-bk-6cef95175f.html",
    files: [
      ["PDF", "The-QR-Code-Checkpoint-bk-6cef95175f.pdf"],
      ["EPUB", "The-QR-Code-Checkpoint-bk-6cef95175f.epub"],
    ],
  },
  plink_1UtQSLLfqCbvloYwADO8UtV9: {
    lang: "en",
    name: "The QR Code Checkpoint",
    page: "thanks-the-qr-code-checkpoint-bk-6cef95175f.html",
    files: [
      ["PDF", "The-QR-Code-Checkpoint-bk-6cef95175f.pdf"],
      ["EPUB", "The-QR-Code-Checkpoint-bk-6cef95175f.epub"],
    ],
  },
  plink_1UeJJ8LfqCbvloYwt1rOI75q: {
    lang: "en",
    name: "The Wallet-Ready Business",
    page: "thanks-the-wallet-ready-business-bk-40786fb3e4.html",
    files: [
      ["PDF", "The-Wallet-Ready-Business-bk-40786fb3e4.pdf"],
      ["EPUB", "The-Wallet-Ready-Business-bk-40786fb3e4.epub"],
    ],
  },
  plink_1UtQSULfqCbvloYwsZrXKOwr: {
    lang: "en",
    name: "The Wallet-Ready Business",
    page: "thanks-the-wallet-ready-business-bk-40786fb3e4.html",
    files: [
      ["PDF", "The-Wallet-Ready-Business-bk-40786fb3e4.pdf"],
      ["EPUB", "The-Wallet-Ready-Business-bk-40786fb3e4.epub"],
    ],
  },
  plink_1UeJKGLfqCbvloYwqKD1pDA7: {
    lang: "en",
    name: "The Software Ingredient Label",
    page: "thanks-the-software-ingredient-label-bk-d9c3d5a528.html",
    files: [
      ["PDF", "The-Software-Ingredient-Label-bk-d9c3d5a528.pdf"],
      ["EPUB", "The-Software-Ingredient-Label-bk-d9c3d5a528.epub"],
    ],
  },
  plink_1UtQSNLfqCbvloYwB2bnSf5r: {
    lang: "en",
    name: "The Software Ingredient Label",
    page: "thanks-the-software-ingredient-label-bk-d9c3d5a528.html",
    files: [
      ["PDF", "The-Software-Ingredient-Label-bk-d9c3d5a528.pdf"],
      ["EPUB", "The-Software-Ingredient-Label-bk-d9c3d5a528.epub"],
    ],
  },
  plink_1UeJN3LfqCbvloYw81PY6vbF: {
    lang: "en",
    name: "The Cold Chain Cyber Plan",
    page: "thanks-the-cold-chain-cyber-plan-bk-84eeb37614.html",
    files: [
      ["PDF", "The-Cold-Chain-Cyber-Plan-bk-84eeb37614.pdf"],
      ["EPUB", "The-Cold-Chain-Cyber-Plan-bk-84eeb37614.epub"],
    ],
  },
  plink_1UtQRwLfqCbvloYw4OKe2lGE: {
    lang: "en",
    name: "The Cold Chain Cyber Plan",
    page: "thanks-the-cold-chain-cyber-plan-bk-84eeb37614.html",
    files: [
      ["PDF", "The-Cold-Chain-Cyber-Plan-bk-84eeb37614.pdf"],
      ["EPUB", "The-Cold-Chain-Cyber-Plan-bk-84eeb37614.epub"],
    ],
  },
  plink_1UfgnqLfqCbvloYwFUINpjMl: {
    lang: "en",
    name: "The Product Passport Playbook",
    page: "thanks-the-product-passport-playbook-bk-fdb7b23a54.html",
    files: [
      ["PDF", "The-Product-Passport-Playbook-bk-fdb7b23a54.pdf"],
      ["EPUB", "The-Product-Passport-Playbook-bk-fdb7b23a54.epub"],
    ],
  },
  plink_1UtQSGLfqCbvloYwKkPNJODu: {
    lang: "en",
    name: "The Product Passport Playbook",
    page: "thanks-the-product-passport-playbook-bk-fdb7b23a54.html",
    files: [
      ["PDF", "The-Product-Passport-Playbook-bk-fdb7b23a54.pdf"],
      ["EPUB", "The-Product-Passport-Playbook-bk-fdb7b23a54.epub"],
    ],
  },
  plink_1Ufh51LfqCbvloYw89Ti1KhY: {
    lang: "en",
    name: "The Quantum Question",
    page: "thanks-the-quantum-question-bk-d9355a5ca8.html",
    files: [
      ["PDF", "The-Quantum-Question-bk-d9355a5ca8.pdf"],
      ["EPUB", "The-Quantum-Question-bk-d9355a5ca8.epub"],
    ],
  },
  plink_1UtQSLLfqCbvloYwoIaF2U8k: {
    lang: "en",
    name: "The Quantum Question",
    page: "thanks-the-quantum-question-bk-d9355a5ca8.html",
    files: [
      ["PDF", "The-Quantum-Question-bk-d9355a5ca8.pdf"],
      ["EPUB", "The-Quantum-Question-bk-d9355a5ca8.epub"],
    ],
  },
  plink_1Up6l3LfqCbvloYwD5NnJdyj: {
    lang: "en",
    name: "The Small Business Quantum Readiness Check",
    page: "thanks-the-small-business-quantum-readiness-check-bk-d84206f577.html",
    files: [
      ["PDF", "The-Small-Business-Quantum-Readiness-Check-v2-bk-d84206f577.pdf"],
      ["EPUB", "The-Small-Business-Quantum-Readiness-Check-v2-bk-d84206f577.epub"],
    ],
  },
  plink_1Up6ljLfqCbvloYwcjPvqaBa: {
    lang: "en",
    name: "The Cyber Insurance Readiness Test",
    page: "thanks-the-cyber-insurance-readiness-test-bk-a6acc25892.html",
    files: [
      ["PDF", "The-Cyber-Insurance-Readiness-Test-v1-bk-a6acc25892.pdf"],
      ["EPUB", "The-Cyber-Insurance-Readiness-Test-v1-bk-a6acc25892.epub"],
    ],
  },
  plink_1UtQRyLfqCbvloYwZA9TlyPz: {
    lang: "en",
    name: "The Cyber Insurance Readiness Test",
    page: "thanks-the-cyber-insurance-readiness-test-bk-a6acc25892.html",
    files: [
      ["PDF", "The-Cyber-Insurance-Readiness-Test-v1-bk-a6acc25892.pdf"],
      ["EPUB", "The-Cyber-Insurance-Readiness-Test-v1-bk-a6acc25892.epub"],
    ],
  },
  plink_1Up6mFLfqCbvloYw1WCxPPkt: {
    lang: "en",
    name: "AI Governance",
    page: "thanks-ai-governance-bk-3bab3f4b88.html",
    files: [
      ["PDF", "AI-Governance-bk-3bab3f4b88.pdf"],
      ["EPUB", "AI-Governance-bk-3bab3f4b88.epub"],
    ],
  },
  plink_1UtQRjLfqCbvloYwhMZd71jS: {
    lang: "en",
    name: "AI Governance",
    page: "thanks-ai-governance-bk-3bab3f4b88.html",
    files: [
      ["PDF", "AI-Governance-bk-3bab3f4b88.pdf"],
      ["EPUB", "AI-Governance-bk-3bab3f4b88.epub"],
    ],
  },
  plink_1Up6moLfqCbvloYw7fEHcc8F: {
    lang: "en",
    name: "KI-Governance",
    page: "thanks-ki-governance-bk-afd4b026b7.html",
    files: [
      ["PDF", "KI-Governance-bk-afd4b026b7.pdf"],
      ["EPUB", "KI-Governance-bk-afd4b026b7.epub"],
    ],
  },
  plink_1UtQSDLfqCbvloYwad5wOFX5: {
    lang: "en",
    name: "KI-Governance",
    page: "thanks-ki-governance-bk-afd4b026b7.html",
    files: [
      ["PDF", "KI-Governance-bk-afd4b026b7.pdf"],
      ["EPUB", "KI-Governance-bk-afd4b026b7.epub"],
    ],
  },
  plink_1Up6nJLfqCbvloYwc8lDyf3S: {
    lang: "en",
    name: "When Software Causes Harm",
    page: "thanks-when-software-causes-harm-bk-632a7c71fa.html",
    files: [
      ["PDF", "When-Software-Causes-Harm-bk-632a7c71fa.pdf"],
      ["EPUB", "When-Software-Causes-Harm-bk-632a7c71fa.epub"],
    ],
  },
  plink_1UtQSWLfqCbvloYwmzRZx35Q: {
    lang: "en",
    name: "When Software Causes Harm",
    page: "thanks-when-software-causes-harm-bk-632a7c71fa.html",
    files: [
      ["PDF", "When-Software-Causes-Harm-bk-632a7c71fa.pdf"],
      ["EPUB", "When-Software-Causes-Harm-bk-632a7c71fa.epub"],
    ],
  },
  plink_1Up6nlLfqCbvloYwhU4Er5lG: {
    lang: "en",
    name: "The AI Hiring Decision",
    page: "thanks-the-ai-hiring-decision-bk-59ba4eec5e.html",
    files: [
      ["PDF", "The-AI-Hiring-Decision-bk-59ba4eec5e.pdf"],
      ["EPUB", "The-AI-Hiring-Decision-bk-59ba4eec5e.epub"],
    ],
  },
  plink_1UtQRlLfqCbvloYwFJ36ezcR: {
    lang: "en",
    name: "The AI Hiring Decision",
    page: "thanks-the-ai-hiring-decision-bk-59ba4eec5e.html",
    files: [
      ["PDF", "The-AI-Hiring-Decision-bk-59ba4eec5e.pdf"],
      ["EPUB", "The-AI-Hiring-Decision-bk-59ba4eec5e.epub"],
    ],
  },
  plink_1Up6oCLfqCbvloYwmNNwv3BK: {
    lang: "en",
    name: "Prove the Age, Not the Identity",
    page: "thanks-prove-the-age-not-the-identity-bk-866821283a.html",
    files: [
      ["PDF", "Prove-the-Age-Not-the-Identity-bk-866821283a.pdf"],
      ["EPUB", "Prove-the-Age-Not-the-Identity-bk-866821283a.epub"],
    ],
  },
  plink_1UtQSKLfqCbvloYwVd4ghzzo: {
    lang: "en",
    name: "Prove the Age, Not the Identity",
    page: "thanks-prove-the-age-not-the-identity-bk-866821283a.html",
    files: [
      ["PDF", "Prove-the-Age-Not-the-Identity-bk-866821283a.pdf"],
      ["EPUB", "Prove-the-Age-Not-the-Identity-bk-866821283a.epub"],
    ],
  },
};

const TEXT = {
  en: {
    subject: (n) => `Your book: ${n}`,
    hello: "Thank you for your purchase.",
    intro: (n) => `Your copy of <strong>${n}</strong> is ready.`,
    button: "Open your download page",
    direct: "Or download the files directly:",
    keep: "Keep this email: the links work any time.",
    help: "Any problem with a download, or want a refund? Just reply to this email.",
  },
  pt: {
    subject: (n) => `O seu livro: ${n}`,
    hello: "Obrigada pela sua compra.",
    intro: (n) => `A sua cópia de <strong>${n}</strong> está pronta.`,
    button: "Abrir a página de download",
    direct: "Ou descarregue os ficheiros diretamente:",
    keep: "Guarde este email: as ligações funcionam a qualquer momento.",
    help: "Algum problema com um download, ou quer um reembolso? Basta responder a este email.",
  },
};

const esc = (s) => String(s).replace(/[&<>"]/g, (c) => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;" })[c]);

export function buildEmail(book) {
  const t = TEXT[book.lang];
  const page = `${SITE}/${book.page}`;
  const links = book.files.map(([label, f]) => `<a href="${SITE}/${f}">${label}</a>`).join(" &nbsp;·&nbsp; ");
  const html = `<!doctype html><html lang="${book.lang}"><body style="font:16px/1.6 system-ui,-apple-system,Segoe UI,sans-serif;color:#1c1b22;max-width:560px;margin:0 auto;padding:24px">
<p>${t.hello}</p>
<p>${t.intro(esc(book.name))}</p>
<p><a href="${page}" style="display:inline-block;background:#1f3a8a;color:#fff;font-weight:600;padding:12px 20px;border-radius:10px;text-decoration:none">${t.button}</a></p>
<p>${t.direct}<br>${links}</p>
<p style="color:#5b5a66">${t.keep}<br>${t.help}</p>
</body></html>`;
  const text = [t.hello, "", t.intro(book.name).replace(/<[^>]+>/g, ""), "", `${t.button}: ${page}`, "", t.direct, ...book.files.map(([l, f]) => `${l}: ${SITE}/${f}`), "", t.keep, t.help].join("\n");
  return { subject: t.subject(book.name), html, text };
}

const TOLERANCE_SECONDS = 300;

export function verifySignature(rawBody, header, secret, now = Date.now()) {
  if (!header || !secret) return false;
  const parts = { v1: [] };
  for (const piece of header.split(",")) {
    const i = piece.indexOf("=");
    if (i === -1) continue;
    const k = piece.slice(0, i).trim();
    const v = piece.slice(i + 1).trim();
    if (k === "v1") parts.v1.push(v);
    else if (k === "t") parts.t = v;
  }
  const ts = parseInt(parts.t, 10);
  if (!ts || Math.abs(Math.floor(now / 1000) - ts) > TOLERANCE_SECONDS) return false;
  const expected = crypto.createHmac("sha256", secret).update(`${ts}.${rawBody}`).digest();
  return parts.v1.some((sig) => {
    const got = Buffer.from(sig, "hex");
    return got.length === expected.length && crypto.timingSafeEqual(got, expected);
  });
}

const reply = (body, status = 200) =>
  new Response(JSON.stringify(body), { status, headers: { "content-type": "application/json" } });

export default async (req) => {
  if (req.method !== "POST") return reply({ error: "Method not allowed" }, 405);

  const secret = process.env.BOOKS_WEBHOOK_SECRET;
  const resendKey = process.env.RESEND_API_KEY;
  if (!secret || !resendKey) {
    console.error("[books-receipt] not configured (BOOKS_WEBHOOK_SECRET / RESEND_API_KEY)");
    return reply({ error: "Not configured" }, 501);
  }

  const raw = await req.text();
  if (!verifySignature(raw, req.headers.get("stripe-signature"), secret)) {
    console.warn("[books-receipt] rejected webhook with bad signature");
    return reply({ error: "Invalid signature" }, 400);
  }

  let event;
  try {
    event = JSON.parse(raw);
  } catch {
    return reply({ error: "Invalid payload" }, 400);
  }
  if (event.type !== "checkout.session.completed") return reply({ received: true });

  const session = event.data?.object || {};
  const book = BOOKS[session.payment_link];
  if (!book) return reply({ received: true, ignored: true });
  if (session.payment_status && session.payment_status !== "paid") return reply({ received: true, ignored: true });

  const to = session.customer_details?.email || session.customer_email;
  if (!to) {
    console.error("[books-receipt] paid session without an email:", session.id);
    return reply({ received: true });
  }

  const { subject, html, text } = buildEmail(book);
  const res = await fetch("https://api.resend.com/emails", {
    method: "POST",
    headers: { authorization: `Bearer ${resendKey}`, "content-type": "application/json", "idempotency-key": `books-receipt-${event.id}` },
    body: JSON.stringify({
      from: process.env.BOOKS_MAIL_FROM || "BookPilot Books <hello@bookpilot.org>",
      to: [to],
      reply_to: REPLY_TO,
      subject,
      html,
      text,
    }),
  });
  if (!res.ok) {
    // 500 makes Stripe retry; the idempotency key stops a retry double-sending.
    console.error("[books-receipt] Resend failed:", res.status, await res.text());
    return reply({ received: false }, 500);
  }
  return reply({ received: true, sent: true });
};

export const config = { path: "/api/books-receipt" };
