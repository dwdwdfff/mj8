# إعداد Google Sheets API

## الخطوات المطلوبة:

### 1. إنشاء مشروع في Google Cloud Console
1. اذهب إلى [Google Cloud Console](https://console.cloud.google.com/)
2. أنشئ مشروع جديد أو اختر مشروع موجود
3. فعّل Google Sheets API من قسم APIs & Services

### 2. إنشاء Service Account
1. اذهب إلى IAM & Admin > Service Accounts
2. انقر على "Create Service Account"
3. أدخل اسم للحساب (مثل: whatsapp-bot-sheets)
4. اختر دور "Editor" أو "Google Sheets API"
5. انقر على "Create Key" واختر JSON
6. احفظ الملف باسم `google-credentials.json` في مجلد المشروع

### 3. إنشاء Google Sheet
1. أنشئ Google Sheet جديد
2. انسخ الـ ID من الرابط (الجزء بين /d/ و /edit)
   - مثال: `https://docs.google.com/spreadsheets/d/1BxiMVs0XRA5nFMdKvBdBZjgmUUqptlbs74OgvE2upms/edit`
   - الـ ID هو: `1BxiMVs0XRA5nFMdKvBdBZjgmUUqptlbs74OgvE2upms`

### 4. مشاركة الـ Sheet مع Service Account
1. افتح Google Sheet
2. انقر على "Share"
3. أضف البريد الإلكتروني للـ Service Account (موجود في ملف google-credentials.json)
4. أعطه صلاحية "Editor"

### 5. تحديث متغيرات البيئة
```env
GOOGLE_SHEETS_ID=your_actual_sheet_id_here
GOOGLE_CREDENTIALS_PATH=./google-credentials.json
```

## بنية الـ Sheets المطلوبة:

### ورقة "العملاء":
- العمود A: التاريخ
- العمود B: رقم الهاتف
- العمود C: الاسم
- العمود D: أول رسالة
- العمود E: المصدر
- العمود F: الحالة

### ورقة "الرسائل":
- العمود A: التاريخ
- العمود B: رقم الهاتف
- العمود C: الاتجاه (وارد/صادر)
- العمود D: الرسالة
- العمود E: نوع الرسالة

## ملاحظات:
- سيتم إنشاء الأوراق تلقائياً إذا لم تكن موجودة
- تأكد من أن ملف google-credentials.json في نفس مجلد المشروع
- لا تشارك ملف google-credentials.json مع أحد