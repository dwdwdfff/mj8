# دليل البدء السريع

## ✅ ما تم تحديثه:

### 🔄 التغييرات الرئيسية:
- ✅ تم حذف Google Gemini واستبداله بـ Claude AI
- ✅ تم إضافة تكامل مع Google Sheets لتتبع العملاء
- ✅ يتم إضافة العملاء تلقائياً عند أول رسالة WhatsApp
- ✅ يتم حفظ جميع الرسائل في Google Sheets

### 📋 المطلوب للتشغيل:

#### 1. Claude API Key
- اذهب إلى: https://console.anthropic.com/
- أنشئ حساب وأحصل على API Key
- أضفه في ملف `.env`:
```
CLAUDE_API_KEY=sk-ant-api03-your-key-here
```

#### 2. Google Sheets (اختياري)
- اتبع تعليمات `GOOGLE_SHEETS_SETUP.md`
- أضف معرف الـ Sheet في `.env`:
```
GOOGLE_SHEETS_ID=your-sheet-id-here
```
- ضع ملف `google-credentials.json` في مجلد المشروع

#### 3. تشغيل المشروع
```bash
npm install
npm start
```

## 🎯 الميزات الجديدة:

### تتبع العملاء:
- عند إرسال أي عميل لأول رسالة، يتم إضافته تلقائياً إلى Google Sheets
- يتم حفظ: التاريخ، رقم الهاتف، الاسم، أول رسالة، المصدر، الحالة

### سجل الرسائل:
- جميع الرسائل (الواردة والصادرة) يتم حفظها في Google Sheets
- يتم حفظ: التاريخ، رقم الهاتف، الاتجاه، الرسالة، نوع الرسالة

### Claude AI:
- ردود أكثر ذكاءً وطبيعية
- دعم للمحادثات الطويلة
- نماذج متعددة (Haiku للسرعة، Sonnet للتوازن، Opus للقوة)

## 🚨 ملاحظات مهمة:

1. **Claude API مدفوع**: تأكد من مراقبة الاستخدام
2. **Google Sheets اختياري**: المشروع يعمل بدونه لكن بدون تتبع العملاء
3. **الأمان**: لا تشارك ملفات `.env` أو `google-credentials.json`

## 🔧 استكشاف الأخطاء:

### إذا لم يعمل Claude:
- تأكد من صحة API Key
- تحقق من الرصيد في Anthropic Console
- جرب نموذج أرخص (Haiku)

### إذا لم يعمل Google Sheets:
- تأكد من وجود ملف `google-credentials.json`
- تأكد من مشاركة الـ Sheet مع Service Account
- تحقق من صحة معرف الـ Sheet

### للحصول على المساعدة:
- راجع ملفات `CLAUDE_SETUP.md` و `GOOGLE_SHEETS_SETUP.md`
- تحقق من logs الخادم للأخطاء