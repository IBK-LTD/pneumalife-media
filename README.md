# Pneumalife Media

A face-powered church photo gallery. The media team uploads service photos from an admin dashboard, faces are indexed in the browser, and members scan a QR code, take a selfie, and instantly find their photos.

## Features

- Admin dashboard with simple passcode login
- Bulk photo upload (files or entire folders) with drag & drop
- Browser-side face detection using @vladmandic/face-api
- Member QR page for projector display
- Selfie-based face search (selfie never leaves the device)
- Download individual photos or all matches
- Service management with publish/unpublish
- Storage cleanup reminder after 21 days
- Responsive mobile-first UI

## Tech Stack

- Next.js (App Router, TypeScript)
- Tailwind CSS
- Supabase (Database + Storage + Row Level Security)
- @vladmandic/face-api (face detection + 128-dimension face descriptors)
- Vercel (hosting)

## Privacy

- Member selfies are processed on-device and never uploaded
- Face descriptors are stored as 128-number vectors, not face images
- Photos are compressed before upload to keep storage lean
- Old services can be deleted from admin to free space

