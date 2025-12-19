const { google } = require('googleapis');
const fs = require('fs');
const path = require('path');

class GoogleSheetsService {
    constructor() {
        this.sheets = null;
        this.auth = null;
        this.spreadsheetId = process.env.GOOGLE_SHEETS_ID;
        this.credentialsPath = process.env.GOOGLE_CREDENTIALS_PATH || './google-credentials.json';
        
        this.initialize();
    }

    async initialize() {
        try {
            // Check if credentials file exists
            if (!fs.existsSync(this.credentialsPath)) {
                console.log('⚠️ ملف بيانات اعتماد Google غير موجود. يرجى إضافة google-credentials.json');
                return;
            }

            // Load credentials
            const credentials = JSON.parse(fs.readFileSync(this.credentialsPath, 'utf8'));
            
            // Create JWT auth
            this.auth = new google.auth.JWT(
                credentials.client_email,
                null,
                credentials.private_key,
                ['https://www.googleapis.com/auth/spreadsheets']
            );

            // Initialize sheets API
            this.sheets = google.sheets({ version: 'v4', auth: this.auth });
            
            console.log('✅ تم تهيئة Google Sheets بنجاح');
            
            // Test connection
            await this.testConnection();
            
        } catch (error) {
            console.error('❌ خطأ في تهيئة Google Sheets:', error.message);
        }
    }

    async testConnection() {
        try {
            if (!this.sheets || !this.spreadsheetId) {
                return false;
            }

            // Try to read the spreadsheet metadata
            const response = await this.sheets.spreadsheets.get({
                spreadsheetId: this.spreadsheetId,
            });

            console.log(`✅ تم الاتصال بـ Google Sheets: ${response.data.properties.title}`);
            return true;
        } catch (error) {
            console.error('❌ فشل في الاتصال بـ Google Sheets:', error.message);
            return false;
        }
    }

    async addCustomer(customerData) {
        try {
            if (!this.sheets || !this.spreadsheetId) {
                console.log('⚠️ Google Sheets غير مهيأ');
                return false;
            }

            const {
                phoneNumber,
                name = '',
                firstMessage = '',
                timestamp = new Date().toISOString(),
                source = 'WhatsApp'
            } = customerData;

            // Prepare row data
            const values = [
                [
                    timestamp,
                    phoneNumber,
                    name,
                    firstMessage,
                    source,
                    'جديد' // Status
                ]
            ];

            // Add to sheet
            const response = await this.sheets.spreadsheets.values.append({
                spreadsheetId: this.spreadsheetId,
                range: 'العملاء!A:F', // Assuming sheet name is "العملاء"
                valueInputOption: 'USER_ENTERED',
                resource: {
                    values: values
                }
            });

            console.log(`✅ تم إضافة عميل جديد إلى Google Sheets: ${phoneNumber}`);
            return true;

        } catch (error) {
            console.error('❌ خطأ في إضافة العميل إلى Google Sheets:', error.message);
            
            // If sheet doesn't exist, try to create it
            if (error.message.includes('Unable to parse range')) {
                await this.createCustomersSheet();
                // Retry adding customer
                return await this.addCustomer(customerData);
            }
            
            return false;
        }
    }

    async createCustomersSheet() {
        try {
            if (!this.sheets || !this.spreadsheetId) {
                return false;
            }

            // Create new sheet
            await this.sheets.spreadsheets.batchUpdate({
                spreadsheetId: this.spreadsheetId,
                resource: {
                    requests: [
                        {
                            addSheet: {
                                properties: {
                                    title: 'العملاء'
                                }
                            }
                        }
                    ]
                }
            });

            // Add headers
            const headers = [
                ['التاريخ', 'رقم الهاتف', 'الاسم', 'أول رسالة', 'المصدر', 'الحالة']
            ];

            await this.sheets.spreadsheets.values.update({
                spreadsheetId: this.spreadsheetId,
                range: 'العملاء!A1:F1',
                valueInputOption: 'USER_ENTERED',
                resource: {
                    values: headers
                }
            });

            console.log('✅ تم إنشاء ورقة العملاء في Google Sheets');
            return true;

        } catch (error) {
            console.error('❌ خطأ في إنشاء ورقة العملاء:', error.message);
            return false;
        }
    }

    async checkCustomerExists(phoneNumber) {
        try {
            if (!this.sheets || !this.spreadsheetId) {
                return false;
            }

            // Get all customer data
            const response = await this.sheets.spreadsheets.values.get({
                spreadsheetId: this.spreadsheetId,
                range: 'العملاء!B:B', // Phone number column
            });

            const values = response.data.values || [];
            
            // Check if phone number exists (skip header row)
            for (let i = 1; i < values.length; i++) {
                if (values[i][0] === phoneNumber) {
                    return true;
                }
            }

            return false;

        } catch (error) {
            console.error('❌ خطأ في البحث عن العميل:', error.message);
            return false;
        }
    }

    async updateCustomerStatus(phoneNumber, status) {
        try {
            if (!this.sheets || !this.spreadsheetId) {
                return false;
            }

            // Get all customer data to find the row
            const response = await this.sheets.spreadsheets.values.get({
                spreadsheetId: this.spreadsheetId,
                range: 'العملاء!A:F',
            });

            const values = response.data.values || [];
            
            // Find customer row
            for (let i = 1; i < values.length; i++) {
                if (values[i][1] === phoneNumber) { // Phone number is in column B (index 1)
                    // Update status in column F (index 5)
                    await this.sheets.spreadsheets.values.update({
                        spreadsheetId: this.spreadsheetId,
                        range: `العملاء!F${i + 1}`,
                        valueInputOption: 'USER_ENTERED',
                        resource: {
                            values: [[status]]
                        }
                    });

                    console.log(`✅ تم تحديث حالة العميل ${phoneNumber} إلى: ${status}`);
                    return true;
                }
            }

            console.log(`⚠️ لم يتم العثور على العميل: ${phoneNumber}`);
            return false;

        } catch (error) {
            console.error('❌ خطأ في تحديث حالة العميل:', error.message);
            return false;
        }
    }

    async getCustomerStats() {
        try {
            if (!this.sheets || !this.spreadsheetId) {
                return null;
            }

            // Get all customer data
            const response = await this.sheets.spreadsheets.values.get({
                spreadsheetId: this.spreadsheetId,
                range: 'العملاء!A:F',
            });

            const values = response.data.values || [];
            
            if (values.length <= 1) { // Only header or empty
                return {
                    total: 0,
                    new: 0,
                    active: 0,
                    inactive: 0
                };
            }

            const customers = values.slice(1); // Skip header
            const stats = {
                total: customers.length,
                new: 0,
                active: 0,
                inactive: 0
            };

            customers.forEach(customer => {
                const status = customer[5] || 'جديد'; // Status column
                switch (status) {
                    case 'جديد':
                        stats.new++;
                        break;
                    case 'نشط':
                        stats.active++;
                        break;
                    case 'غير نشط':
                        stats.inactive++;
                        break;
                }
            });

            return stats;

        } catch (error) {
            console.error('❌ خطأ في جلب إحصائيات العملاء:', error.message);
            return null;
        }
    }

    async addMessageLog(messageData) {
        try {
            if (!this.sheets || !this.spreadsheetId) {
                return false;
            }

            const {
                phoneNumber,
                message,
                direction, // 'incoming' or 'outgoing'
                timestamp = new Date().toISOString(),
                messageType = 'text'
            } = messageData;

            // Prepare row data
            const values = [
                [
                    timestamp,
                    phoneNumber,
                    direction === 'incoming' ? 'وارد' : 'صادر',
                    message,
                    messageType
                ]
            ];

            // Add to messages sheet
            await this.sheets.spreadsheets.values.append({
                spreadsheetId: this.spreadsheetId,
                range: 'الرسائل!A:E',
                valueInputOption: 'USER_ENTERED',
                resource: {
                    values: values
                }
            });

            return true;

        } catch (error) {
            console.error('❌ خطأ في تسجيل الرسالة:', error.message);
            
            // If sheet doesn't exist, try to create it
            if (error.message.includes('Unable to parse range')) {
                await this.createMessagesSheet();
                // Retry adding message
                return await this.addMessageLog(messageData);
            }
            
            return false;
        }
    }

    async createMessagesSheet() {
        try {
            if (!this.sheets || !this.spreadsheetId) {
                return false;
            }

            // Create new sheet
            await this.sheets.spreadsheets.batchUpdate({
                spreadsheetId: this.spreadsheetId,
                resource: {
                    requests: [
                        {
                            addSheet: {
                                properties: {
                                    title: 'الرسائل'
                                }
                            }
                        }
                    ]
                }
            });

            // Add headers
            const headers = [
                ['التاريخ', 'رقم الهاتف', 'الاتجاه', 'الرسالة', 'نوع الرسالة']
            ];

            await this.sheets.spreadsheets.values.update({
                spreadsheetId: this.spreadsheetId,
                range: 'الرسائل!A1:E1',
                valueInputOption: 'USER_ENTERED',
                resource: {
                    values: headers
                }
            });

            console.log('✅ تم إنشاء ورقة الرسائل في Google Sheets');
            return true;

        } catch (error) {
            console.error('❌ خطأ في إنشاء ورقة الرسائل:', error.message);
            return false;
        }
    }

    // Check if service is properly configured
    isConfigured() {
        return !!(this.sheets && this.spreadsheetId);
    }

    // Get service status
    getStatus() {
        return {
            configured: this.isConfigured(),
            spreadsheetId: this.spreadsheetId,
            connected: !!this.auth
        };
    }
}

module.exports = GoogleSheetsService;