# إعداد Claude AI

## الحصول على API Key:

### 1. إنشاء حساب في Anthropic
1. اذهب إلى [Anthropic Console](https://console.anthropic.com/)
2. أنشئ حساب جديد أو سجل دخول
3. اذهب إلى قسم API Keys

### 2. إنشاء API Key
1. انقر على "Create Key"
2. أدخل اسم للمفتاح (مثل: WhatsApp Bot)
3. انسخ المفتاح واحفظه في مكان آمن

### 3. تحديث متغيرات البيئة
```env
CLAUDE_API_KEY=sk-ant-api03-your-actual-api-key-here
CLAUDE_MODEL=claude-3-haiku-20240307
```

## النماذج المتاحة:

### Claude 3 Haiku (الأسرع والأرخص)
- `claude-3-haiku-20240307`
- مناسب للمحادثات السريعة والردود البسيطة

### Claude 3 Sonnet (متوازن)
- `claude-3-sonnet-20240229`
- مناسب للمحادثات المعقدة والتحليل

### Claude 3 Opus (الأقوى)
- `claude-3-opus-20240229`
- مناسب للمهام المعقدة والإبداعية

## الأسعار (تقريبية):
- Haiku: $0.25 لكل مليون token للإدخال، $1.25 لكل مليون token للإخراج
- Sonnet: $3 لكل مليون token للإدخال، $15 لكل مليون token للإخراج
- Opus: $15 لكل مليون token للإدخال، $75 لكل مليون token للإخراج

## ملاحظات:
- ابدأ بـ Haiku للاختبار
- تأكد من مراقبة الاستخدام في Anthropic Console
- لا تشارك API Key مع أحد
- احفظ نسخة احتياطية من المفتاح