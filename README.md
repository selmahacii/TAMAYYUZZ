# TAMAYYUZZ

A training platform where people take courses, pass an exam and earn a certificate.

<img src=".github/assets/poster.svg" width="100%" alt="TAMAYYUZZ. A training platform where people take courses, pass an exam and earn a certificate. A learner picks a course and follows its chapters and lessons. They sit the exam. Each attempt is recorded. The certificate is issued and gets its own public page.">

## How it works

1. A learner picks a course and follows its chapters and lessons.
2. They sit the exam. Each attempt is recorded.
3. The certificate is issued and gets its own public page.

## What is inside

- **Learners**: course search, books, library, progress, exams, certificates
- **Coaches**: course and lesson editor, students, announcements
- **Team**: users, training centres, categories, certificate templates, permissions, reports, audit log, support tickets
- Purchases, invoices, coupons and coach commissions

## Good to know

Work in progress. There is no public demo yet.

## Run it

```bash
pnpm install
# in artifacts/api-server: the API, needs PostgreSQL
pnpm --filter "./artifacts/api-server" dev
# in artifacts/smart-training: the website
pnpm --filter "./artifacts/smart-training" dev
```

These commands come from the project files. They have not been tested again for this page.

## Built with

React, Vite, Express, Drizzle, PostgreSQL, TypeScript.

---

Made by [Selma Haci](https://github.com/selmahacii).
