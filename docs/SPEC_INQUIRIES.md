# Inquiries Specification

## Overview
The Inquiries widget (`src/components/dashboard/InquirySection.tsx`) on the main dashboard tracks prospective customer leads and their scheduled follow-up dates.

---

## Inquiry Data Model
Backed by `/v1/inquiries` via `useMasterData<Inquiry>("inquiries")`:
- `projectName` (required)
- `customerName` (required; unique with `projectName`)
- `phonenumber` (required)
- `comments` (optional notes)
- `followUpDate` (required follow-up date)
- `createdAt` (auto-set inquiry date)

---

## Features (`InquirySection.tsx`)
- **Card Grid:** Displays inquiries in a responsive 1–4 column grid inside a scrollable container.
- **Create / Edit Modal:** Form for adding a new inquiry or editing an existing one.
- **View Profile Modal:** Clicking an inquiry opens a detail modal showing full customer contact info, project name, follow-up date, and comments.
- **Delete:** Confirmation prompt before deleting an inquiry.

