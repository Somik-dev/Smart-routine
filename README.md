<<<<<<< HEAD
# কুড়িগ্রাম সরকারি কলেজ — স্মার্ট রুটিন

কুড়িগ্রাম সরকারি কলেজের জন্য তৈরি বাংলা কলেজ পোর্টাল ও একাডেমিক ব্যবস্থাপনা ওয়েবসাইট। এখানে ক্লাস রুটিন, শিক্ষক profile, ঘোষণা, ইনকোর্স পরীক্ষা, ফলাফল এবং শিক্ষার্থী lookup পরিচালনা করা যায়। কলেজের নাম [অফিসিয়াল সাইট](https://kurigramgc.college.gov.bd/) অনুযায়ী ব্যবহার করা হয়েছে। ডেমো শিক্ষক ও শিক্ষার্থীরা কাল্পনিক।

## চালু করা

Node.js 20.9 বা নতুন সংস্করণ এবং MongoDB database প্রয়োজন। `.env.example` দেখে `.env.local` তৈরি করে প্রয়োজনীয় মান দিন, তারপর:

```bash
npm install
npm run dev
```

`http://localhost:3000` খুলুন। Production build করতে `npm run build`, আর production server চালাতে `npm run start` ব্যবহার করুন।

## পরিবেশ সেটিং

- `MONGODB_URI` — MongoDB connection URI
- `MONGODB_DB` — database name
- `BETTER_AUTH_SECRET` — authentication ও student lookup challenge-এর জন্য দীর্ঘ random secret
- `BETTER_AUTH_URL` — সাইটের পূর্ণ URL; local-এ `http://localhost:3000`
- `BETTER_AUTH_TRUSTED_ORIGINS` — অতিরিক্ত trusted URL-গুলো comma দিয়ে আলাদা করুন। যেমন `http://127.0.0.1:3000` বা স্থানীয় নেটওয়ার্কের URL। Login-এ `Invalid origin` এলে ব্রাউজারে ব্যবহৃত origin এখানে যোগ করুন।
- `ADMIN_EMAIL` — প্রথম Admin account-এর email
- `ADMIN_SETUP_CODE` — প্রথমবার Admin role চালু করার code
- `ADMIN_EDIT_PIN` — Admin-এর পরিবর্তন-সুরক্ষিত কাজের আলাদা গোপন PIN; কমপক্ষে ১২ অক্ষরের unique random value দিন
- `RESEND_API_KEY` — password reset OTP email পাঠাতে Resend API key
- `EMAIL_FROM` — Resend-এ verify করা sender address, যেমন `Kurigram Government College <no-reply@your-domain.com>`

`.env.local` Git-এ commit করবেন না। Production deploy-এ hosting provider-এ একই environment variable দিন এবং `BETTER_AUTH_URL` production URL-এ সেট করুন।

## পেজ ও প্রবেশাধিকার

- `/` — সবার জন্য হোমপেজ।
- `/announcements` — সবার জন্য ঘোষণা ও নোটিশ। Admin ও বিভাগীয় প্রধান এগুলো পরিচালনা করতে পারেন।
- `/exam-routine` — সবার জন্য আসন্ন পরীক্ষার রুটিন; বিভাগ/মাস filter ও print/PDF আছে।
- `/student-lookup` — শিক্ষার্থীর academic তথ্য, নিজের batch-এর রুটিন, বিভাগের রুটিন, আসন্ন পরীক্ষা এবং প্রকাশিত ফল খোঁজার public page।
- `/student-login` — Admin, শিক্ষক ও বিভাগীয় প্রধানের account login/চালুর page; **পাসওয়ার্ড ভুলে গেছেন?** থেকে email OTP নিয়ে নতুন password তৈরি করা যায়।
- `/routine` — সবার জন্য class routine; বিষয়, শিক্ষক, কক্ষ, batch, session, year ও section দিয়ে খোঁজা ও filter করা যায়।
- `/dashboard` — login করা Admin, শিক্ষক ও বিভাগীয় প্রধানের আলাদা dashboard। Dashboard-এর role-ভিত্তিক তথ্য ও পরিচালনার কাজ public routine থেকে পৃথক।

Admin login করলে প্রতিটি Admin page-এ একই sidebar থাকে; Admin workspace থেকে public homepage-এ যাওয়ার menu link দেখানো হয় না। Portal-এ quick search, mobile navigation এবং কলেজের [অফিসিয়াল ওয়েবসাইট](https://kurigramgc.college.gov.bd/) যাওয়ার link আছে। সব সময় ও তারিখ বাংলাদেশ সময় (`Asia/Dhaka`) অনুযায়ী দেখানো হয়।

## Admin ও staff account চালু করা

1. `.env.local`-এ দেওয়া `ADMIN_EMAIL` দিয়ে `/student-login` পেজে account তৈরি করুন।
2. Admin setup code চাইলে `ADMIN_SETUP_CODE` দিন। Account তৈরি হয়ে গেলে login করে **Admin সক্রিয় করুন** বেছে একই code দেওয়া যায়। এই code শুধু নির্ধারিত email-এ কাজ করে।
3. Admin dashboard-এর sidebar থেকে **শিক্ষক ও রুটিন** খুলে `ADMIN_EDIT_PIN` দিয়ে শিক্ষক ও বিভাগীয় প্রধানের profile তৈরি করুন। Profile-এর সঙ্গে আগে থেকে email account থাকা দরকার নেই।
4. Profile তৈরির সময় পাওয়া একবারের setup code সংশ্লিষ্ট শিক্ষক বা বিভাগীয় প্রধানকে ব্যক্তিগতভাবে দিন। Code ৩০ দিন কার্যকর। তাঁরা `/student-login`-এ email/password account তৈরি বা login করে code দিয়ে profile যুক্ত করবেন।
5. অতিরিক্ত Admin যোগ করতে **শিক্ষক ও রুটিন** পেজের নিচের **Admin ও বিভাগীয় access** অংশ খুলে নির্দিষ্ট email-এ invitation তৈরি করুন; setup code সাত দিন কার্যকর। একই জায়গা থেকে Admin access বন্ধ বা পুনরায় চালু করা যায়।
6. Admin-এর রুটিন ও অন্যান্য PIN-সুরক্ষিত পরিবর্তনের সময় কমপক্ষে ১২ অক্ষরের `ADMIN_EDIT_PIN` দিতে হয়। বিভাগীয় প্রধানের ঘোষণা, পরীক্ষা ও ক্লাস পরিচালনা তাঁদের নিজের বিভাগের মধ্যে সীমিত থাকে।
7. Forgot password কাজ করতে Resend-এ sender domain verify করে `RESEND_API_KEY` ও `EMAIL_FROM` `.env.local` এবং production hosting-এ দিন। OTP ৫ মিনিট কার্যকর; তিনবার ভুল হলে নতুন OTP চাইতে হবে।

Better Auth-এর `user`, `session`, `account` collection sign-in account রাখে। App role profile থাকে `admins`, `department_heads` ও `teachers` collection-এ। `students` collection শিক্ষার্থীর academic profile রাখে।

### শিক্ষার্থী তথ্য ও lookup

বিভাগীয় প্রধান **বিভাগ পরিচালনা** panel থেকে নিজের বিভাগের শিক্ষার্থীর নাম, program, subject, year, academic session, registration number, roll ও section দিয়ে profile তৈরি বা import করতে পারেন। শিক্ষার্থীর profile-এ sign-in account বা setup code যুক্ত করার বর্তমান flow নেই; শিক্ষার্থীরা `/student-lookup`-এ program, session, class roll ও registration number দিয়ে তথ্য খোঁজে। Lookup-এর আগে ছোট গণিতের verification challenge দিতে হয়। অন্য শিক্ষার্থীর profile বা email/যোগাযোগের তথ্য lookup response-এ দেখানো হয় না।

এই সংস্করণে student account login বন্ধ। Student account claim API-ও বন্ধ status ফেরত দেয়। তাই student dashboard ও assignment জমা দেওয়ার account-based flow বর্তমানে চালু নয়; শিক্ষার্থী assignment submit করতে পারবে—এমন নির্দেশনা ব্যবহার করবেন না।

## ফিচার

- **হোমপেজ:** hero carousel, About, purpose/promise, college stats, campus, feature cards, values carousel, stories, planner/news section, CTA ও footer। Admin homepage text MongoDB-তে সম্পাদনা করতে পারেন।
- **রুটিন:** `/routine`-এ অনার্স, মাস্টার্স, ডিগ্রি, নন-মেজর, একাদশ ও দ্বাদশের সবার জন্য দিনভিত্তিক বা সাপ্তাহিক routine। বিষয়, শিক্ষক, কক্ষ, batch, session, year, section, দিন, সময় ও ধরন দিয়ে খোঁজা যায়; search result প্রথমে শুধু শিরোনাম দেখায়, খুললে বিস্তারিত আসে। শিক্ষক, level, academic session, year ও section দিয়েও filter; PNG export এবং print/PDF। Public routine API শুধু class schedule ও routine-এ থাকা শিক্ষকের নাম দেয়।
- **পরীক্ষার রুটিন:** `/exam-routine`-এ আসন্ন ইনকোর্স পরীক্ষা তারিখ অনুযায়ী দেখা, বিভাগ/মাস/শব্দ দিয়ে filter এবং print/PDF করা যায়। Search result প্রথমে শুধু পরীক্ষার শিরোনাম দেখায়; খুললে তারিখ, সময়, বিভাগ, বিষয় ও কক্ষ দেখা যায়।
- **লাইভ dashboard:** বাংলাদেশ সময় অনুযায়ী আজকের ক্লাস, চলমান/পরবর্তী ক্লাস, countdown, শিক্ষকভিত্তিক অবস্থা এবং role অনুযায়ী ব্যক্তিগত বা বিভাগীয় তথ্য। Dashboard-এর সাধারণ তথ্য পাঁচ মিনিট পরপর refresh হয়; Admin dashboard-এ live class status ২০ সেকেন্ড পরপর refresh হয়।
- **শিক্ষক profile:** designation, department, contact ও চাকরিসংক্রান্ত তথ্য; profile-এ বয়স, চাকরিকাল ও PRL-সম্পর্কিত হিসাবের ক্ষেত্র আছে। শিক্ষক নিজের সাপ্তাহিক routine PNG বা print/PDF নিতে পারেন।
- **Routine analysis:** শিক্ষকভিত্তিক workload, day/period summary, heatmap এবং একই সময়ে একই শিক্ষক বা কক্ষে ক্লাসের সংঘর্ষ যাচাই। বিভাগীয় dashboard-এ নিজ বিভাগের analysis দেখা যায়।
- **শিক্ষক dashboard:** আজকের ক্লাস শুরু/শেষ চিহ্নিত করা, কারণসহ ক্লাস বাতিল বা কক্ষ পরিবর্তনের খবর দেওয়া, update/announcement দেখা এবং নিজের leave period জানানো।
- **বিভাগ পরিচালনা:** বিভাগীয় প্রধান নিজের বিভাগের ক্লাস যোগ/সম্পাদনা/মোছা, শিক্ষার্থী profile তৈরি/import, পরীক্ষা পরিচালনা, ফলাফল দেওয়া এবং ঘোষণা পরিচালনা করতে পারেন।
- **Admin পরিচালনা:** স্থায়ী sidebar, কাজের ধাপ দেখানো quick start, server-side search/filter/pagination-সহ শিক্ষক ও ক্লাসের তালিকা, profile, routine, bulk import, college-wide analysis, announcement, homepage text, website image, Admin invitation এবং access পরিচালনা। Admin পরিবর্তনের সর্বশেষ ১০০টি history-তে দেখা যায়; teacher, class, announcement, exam, assignment, syllabus topic ও Admin access-এর সমর্থিত তৈরি/সম্পাদনা/মোছার কাজ Undo করা যায়। Import, attendance, website image ও homepage text history-তে দেখা যায়, তবে Undo করা যায় না।
- **Assignment ও পরীক্ষা:** শিক্ষক, Admin ও বিভাগীয় প্রধান class-ভিত্তিক assignment যোগ করতে পারেন। ইনকোর্স পরীক্ষা নির্ধারণ ও প্রিন্টযোগ্য পরীক্ষার attendance sheet তৈরি করা যায়।
- **পরীক্ষার ফল:** Admin ও বিভাগীয় প্রধান CSV/Excel থেকে roll, registration, নম্বর ও উপস্থিতির অবস্থা import করতে পারেন; ফল draft হিসেবে যাচাই, publish বা unpublish করা যায়। শুধু প্রকাশিত ফল শিক্ষার্থী lookup-এ দেখানো হয়।
- **Monitoring:** শিক্ষক উপস্থিতি ও ক্লাস অনুষ্ঠিত হওয়ার record এবং বিভাগীয় সারাংশ দেখা যায়। সাধারণ ক্লাসে শিক্ষার্থীর উপস্থিতি নেওয়া হয় না; ইনকোর্স ফলাফলে পরীক্ষার উপস্থিতি রাখা যায়।
- **Syllabus progress:** routine-এ থাকা course অনুযায়ী topic যোগ এবং planned/in progress/completed status ও completion percentage দেখা যায়। শিক্ষক নিজের course এবং বিভাগীয় প্রধান নিজের বিভাগের progress দেখেন।
- **Announcement:** সাধারণ, ক্লাস, পরীক্ষা ও ভর্তি category-তে ঘোষণা; গুরুত্বপূর্ণ ঘোষণা pin করা যায়। বিভাগীয় প্রধান পরিচালনা করতে পারেন; Admin-এর ক্ষেত্রে `ADMIN_EDIT_PIN` লাগে।
- **Site image:** logo, hero, About, campus, feature, values, quote, stories, photo wall ও CTA-র ছবি আলাদা করে পরিবর্তন। JPEG, PNG বা WebP; সর্বোচ্চ ৮ MB। ছবিগুলো MongoDB GridFS-এ থাকে। Default ছবিগুলো কলেজের official gallery থেকে আসে, তাই gallery দেখাতে internet access দরকার।

Google Calendar sync এই সংস্করণে নেই। Routine ওয়েবসাইটে দেখা ও export করা যায়।

## Import ও data যাচাই

- Admin CSV/Excel থেকে শিক্ষক ও ক্লাস import করতে পারেন; বিভাগীয় প্রধান নিজের বিভাগের ক্লাস ও শিক্ষার্থী import করতে পারেন।
- Student import সর্বোচ্চ ২০০ row-এর chunk-এ চলে। Import panel progress, ভুল row ও error CSV দেখায়।
- Import ও form data যাচাই করা হয়; class import-এ শিক্ষক/বিভাগ মেলানো এবং routine conflict পরীক্ষা হয়।
- পরীক্ষার নম্বর import-এ একবারে সর্বোচ্চ ২০০ row পাঠানো যায়। ফল publish করার আগে cohort-এর সব শিক্ষার্থীর নম্বর/অনুপস্থিতির অবস্থা থাকতে হয়।

## ডেমো তথ্য

`npm run demo:seed` নিরাপদে পুনরায় চালানো যায়। এটি `isDemo: true` ও `demoKey`-যুক্ত নমুনা record upsert করে। নমুনায় ৬ শিক্ষক, ২০ ক্লাস, ৮ শিক্ষার্থী, ৩ assignment, ২ পরীক্ষা, ৩ ঘোষণা এবং অন্যান্য demo record আছে।

`npm run demo:clear` শুধু `isDemo: true` record মুছে দেয়; বাস্তব শিক্ষক, ক্লাস বা account মুছে দেয় না। Production database-এ চালানোর আগে database ও command যাচাই করুন।

## Database index ও legacy migration

- `npm run roles:migrate` role profile-গুলোর index তৈরি করে, সমর্থিত legacy role/demo data migrate করে এবং routine, attendance, submission ও monitoring query-র প্রয়োজনীয় index তৈরি করে। Unique index তৈরির আগে duplicate পরীক্ষা হয়; duplicate থাকলে script record না মুছে error দিয়ে থামে। Script legacy collection drop করে না।
- `npm run students:lookup-index` public student lookup, exam result ও department timetable query-র index তৈরি করে।
- `npm run legacy:cleanup` প্রথমে legacy `member_roles` ও `demo_students` data যাচাই করে; default অবস্থায় কিছু মুছে না। যাচাই সফল হওয়ার পরই `npm run legacy:cleanup -- --apply` legacy collection দুটো drop করে। Apply করার আগে database backup ও output যাচাই করুন।

সব database script `.env.local`-এর `MONGODB_URI` ও `MONGODB_DB` ব্যবহার করে।

## Project structure

```text
src/app/       Next.js page route ও UI component
src/app/api/   API route ও server-side operation
src/lib/       data model, auth, MongoDB, role profile ও Redux Toolkit Query store
scripts/       demo data, index, migration ও legacy cleanup script
public/        static asset
```

Next.js App Router page-গুলো `src/app/`-এ আছে। অনেক feature component-ও একই folder-এ রাখা হয়েছে।

## দরকারি command

```bash
npm run dev
npm run build
npm run start
npm run lint
npm run demo:seed
npm run demo:clear
npm run roles:migrate
npm run students:lookup-index
```
=======
# Smart-routine
>>>>>>> 3c5dcd82ca58693802a126a230a634827f4c91ec
