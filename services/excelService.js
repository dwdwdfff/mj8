const XLSX = require('xlsx');
const fs = require('fs-extra');
const path = require('path');

class ExcelService {
    constructor() {
        this.dataDir = path.join(__dirname, '..', 'excel_data');
        this.customersFile = path.join(this.dataDir, 'customers.xlsx');
        this.messagesFile = path.join(this.dataDir, 'messages.xlsx');
        this.meetingsFile = path.join(this.dataDir, 'meetings.xlsx');
        this.salesRequestsFile = path.join(this.dataDir, 'sales_requests.xlsx');
        
        this.initializeFiles();
    }

    async initializeFiles() {
        try {
            // إنشاء مجلد البيانات إذا لم يكن موجوداً
            await fs.ensureDir(this.dataDir);
            
            // إنشاء ملفات Excel إذا لم تكن موجودة
            await this.createFileIfNotExists(this.customersFile, this.getCustomersHeaders());
            await this.createFileIfNotExists(this.messagesFile, this.getMessagesHeaders());
            await this.createFileIfNotExists(this.meetingsFile, this.getMeetingsHeaders());
            await this.createFileIfNotExists(this.salesRequestsFile, this.getSalesRequestsHeaders());
            
            console.log('✅ تم تهيئة ملفات Excel بنجاح');
        } catch (error) {
            console.error('❌ خطأ في تهيئة ملفات Excel:', error);
        }
    }

    async createFileIfNotExists(filePath, headers) {
        if (!await fs.pathExists(filePath)) {
            const workbook = XLSX.utils.book_new();
            const worksheet = XLSX.utils.aoa_to_sheet([headers]);
            XLSX.utils.book_append_sheet(workbook, worksheet, 'البيانات');
            XLSX.writeFile(workbook, filePath);
        }
    }

    getCustomersHeaders() {
        return ['الرقم', 'الاسم', 'تاريخ أول رسالة', 'آخر رسالة', 'عدد الرسائل', 'الحالة'];
    }

    getMessagesHeaders() {
        return ['الرقم', 'الاسم', 'الرسالة', 'النوع', 'التاريخ', 'الوقت'];
    }

    getMeetingsHeaders() {
        return ['الرقم', 'الاسم', 'نوع الاجتماع', 'التاريخ المطلوب', 'الوقت المطلوب', 'الموضوع', 'الحالة', 'تاريخ الطلب'];
    }

    getSalesRequestsHeaders() {
        return ['الرقم', 'الاسم', 'نوع الطلب', 'التفاصيل', 'الأولوية', 'الحالة', 'تاريخ الطلب'];
    }

    // إضافة عميل جديد أو تحديث بياناته
    async addOrUpdateCustomer(phoneNumber, name, message) {
        try {
            const workbook = XLSX.readFile(this.customersFile);
            const worksheet = workbook.Sheets['البيانات'];
            const data = XLSX.utils.sheet_to_json(worksheet, { header: 1 });
            
            // البحث عن العميل الموجود
            let customerIndex = -1;
            for (let i = 1; i < data.length; i++) {
                if (data[i][0] === phoneNumber) {
                    customerIndex = i;
                    break;
                }
            }
            
            const now = new Date();
            const dateStr = now.toLocaleDateString('ar-EG');
            const timeStr = now.toLocaleTimeString('ar-EG');
            
            if (customerIndex !== -1) {
                // تحديث العميل الموجود
                data[customerIndex][3] = `${dateStr} ${timeStr}`; // آخر رسالة
                data[customerIndex][4] = (parseInt(data[customerIndex][4]) || 0) + 1; // عدد الرسائل
                data[customerIndex][5] = 'نشط'; // الحالة
            } else {
                // إضافة عميل جديد
                data.push([
                    phoneNumber,
                    name || 'غير محدد',
                    `${dateStr} ${timeStr}`, // تاريخ أول رسالة
                    `${dateStr} ${timeStr}`, // آخر رسالة
                    1, // عدد الرسائل
                    'جديد' // الحالة
                ]);
            }
            
            // حفظ البيانات
            const newWorksheet = XLSX.utils.aoa_to_sheet(data);
            workbook.Sheets['البيانات'] = newWorksheet;
            XLSX.writeFile(workbook, this.customersFile);
            
            console.log(`✅ تم ${customerIndex !== -1 ? 'تحديث' : 'إضافة'} العميل: ${phoneNumber}`);
            return true;
        } catch (error) {
            console.error('❌ خطأ في إضافة/تحديث العميل:', error);
            return false;
        }
    }

    // إضافة رسالة
    async addMessage(phoneNumber, name, message, type = 'واردة') {
        try {
            const workbook = XLSX.readFile(this.messagesFile);
            const worksheet = workbook.Sheets['البيانات'];
            const data = XLSX.utils.sheet_to_json(worksheet, { header: 1 });
            
            const now = new Date();
            const dateStr = now.toLocaleDateString('ar-EG');
            const timeStr = now.toLocaleTimeString('ar-EG');
            
            data.push([
                phoneNumber,
                name || 'غير محدد',
                message,
                type,
                dateStr,
                timeStr
            ]);
            
            // حفظ البيانات
            const newWorksheet = XLSX.utils.aoa_to_sheet(data);
            workbook.Sheets['البيانات'] = newWorksheet;
            XLSX.writeFile(workbook, this.messagesFile);
            
            console.log(`✅ تم حفظ الرسالة من: ${phoneNumber}`);
            return true;
        } catch (error) {
            console.error('❌ خطأ في حفظ الرسالة:', error);
            return false;
        }
    }

    // إضافة طلب اجتماع
    async addMeetingRequest(phoneNumber, name, meetingType, requestedDate, requestedTime, topic) {
        try {
            const workbook = XLSX.readFile(this.meetingsFile);
            const worksheet = workbook.Sheets['البيانات'];
            const data = XLSX.utils.sheet_to_json(worksheet, { header: 1 });
            
            const now = new Date();
            const dateStr = now.toLocaleDateString('ar-EG');
            const timeStr = now.toLocaleTimeString('ar-EG');
            
            data.push([
                phoneNumber,
                name || 'غير محدد',
                meetingType || 'اجتماع عام',
                requestedDate || 'غير محدد',
                requestedTime || 'غير محدد',
                topic || 'غير محدد',
                'جديد',
                `${dateStr} ${timeStr}`
            ]);
            
            // حفظ البيانات
            const newWorksheet = XLSX.utils.aoa_to_sheet(data);
            workbook.Sheets['البيانات'] = newWorksheet;
            XLSX.writeFile(workbook, this.meetingsFile);
            
            console.log(`✅ تم حفظ طلب الاجتماع من: ${phoneNumber}`);
            return true;
        } catch (error) {
            console.error('❌ خطأ في حفظ طلب الاجتماع:', error);
            return false;
        }
    }

    // إضافة طلب تواصل مع المبيعات
    async addSalesRequest(phoneNumber, name, requestType, details, priority = 'متوسط') {
        try {
            const workbook = XLSX.readFile(this.salesRequestsFile);
            const worksheet = workbook.Sheets['البيانات'];
            const data = XLSX.utils.sheet_to_json(worksheet, { header: 1 });
            
            const now = new Date();
            const dateStr = now.toLocaleDateString('ar-EG');
            const timeStr = now.toLocaleTimeString('ar-EG');
            
            data.push([
                phoneNumber,
                name || 'غير محدد',
                requestType || 'طلب عام',
                details || 'غير محدد',
                priority,
                'جديد',
                `${dateStr} ${timeStr}`
            ]);
            
            // حفظ البيانات
            const newWorksheet = XLSX.utils.aoa_to_sheet(data);
            workbook.Sheets['البيانات'] = newWorksheet;
            XLSX.writeFile(workbook, this.salesRequestsFile);
            
            console.log(`✅ تم حفظ طلب التواصل مع المبيعات من: ${phoneNumber}`);
            return true;
        } catch (error) {
            console.error('❌ خطأ في حفظ طلب التواصل مع المبيعات:', error);
            return false;
        }
    }

    // الحصول على مسار الملف للتحميل
    getFilePath(fileType) {
        switch (fileType) {
            case 'customers':
                return this.customersFile;
            case 'messages':
                return this.messagesFile;
            case 'meetings':
                return this.meetingsFile;
            case 'sales':
                return this.salesRequestsFile;
            default:
                return null;
        }
    }

    // الحصول على إحصائيات
    async getStats() {
        try {
            const stats = {
                customers: 0,
                messages: 0,
                meetings: 0,
                salesRequests: 0
            };

            // عدد العملاء
            if (await fs.pathExists(this.customersFile)) {
                const workbook = XLSX.readFile(this.customersFile);
                const worksheet = workbook.Sheets['البيانات'];
                const data = XLSX.utils.sheet_to_json(worksheet, { header: 1 });
                stats.customers = Math.max(0, data.length - 1); // طرح صف العناوين
            }

            // عدد الرسائل
            if (await fs.pathExists(this.messagesFile)) {
                const workbook = XLSX.readFile(this.messagesFile);
                const worksheet = workbook.Sheets['البيانات'];
                const data = XLSX.utils.sheet_to_json(worksheet, { header: 1 });
                stats.messages = Math.max(0, data.length - 1);
            }

            // عدد طلبات الاجتماعات
            if (await fs.pathExists(this.meetingsFile)) {
                const workbook = XLSX.readFile(this.meetingsFile);
                const worksheet = workbook.Sheets['البيانات'];
                const data = XLSX.utils.sheet_to_json(worksheet, { header: 1 });
                stats.meetings = Math.max(0, data.length - 1);
            }

            // عدد طلبات المبيعات
            if (await fs.pathExists(this.salesRequestsFile)) {
                const workbook = XLSX.readFile(this.salesRequestsFile);
                const worksheet = workbook.Sheets['البيانات'];
                const data = XLSX.utils.sheet_to_json(worksheet, { header: 1 });
                stats.salesRequests = Math.max(0, data.length - 1);
            }

            return stats;
        } catch (error) {
            console.error('❌ خطأ في الحصول على الإحصائيات:', error);
            return { customers: 0, messages: 0, meetings: 0, salesRequests: 0 };
        }
    }
}

module.exports = ExcelService;