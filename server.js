const express = require('express');
const http = require('http');
const socketIo = require('socket.io');
const path = require('path');
const cors = require('cors');
const fs = require('fs-extra');
const QRCode = require('qrcode');
require('dotenv').config();

const WhatsAppService = require('./services/whatsapp');
const ClaudeService = require('./services/claude');
const GoogleSheetsService = require('./services/googleSheets');
const DataManager = require('./services/dataManager');
const ExcelService = require('./services/excelService');

class WhatsAppBotServer {
    constructor() {
        this.app = express();
        this.server = http.createServer(this.app);
        this.io = socketIo(this.server, {
            cors: {
                origin: "*",
                methods: ["GET", "POST"]
            }
        });
        
        this.port = process.env.PORT || 12000;
        this.whatsappService = null;
        this.claudeService = null;
        this.googleSheetsService = new GoogleSheetsService();
        this.dataManager = new DataManager();
        this.excelService = new ExcelService();
        this.settings = {
            aiEnabled: false,
            claudeModel: 'claude-3-haiku-20240307',
            claudeApiKey: '',
            aiPrompt: 'أنت مساعد مبيعات ذكي ومتخصص في خدمة العملاء. مهمتك هي مساعدة العملاء في الاستفسار عن المنتجات وتقديم المعلومات حول البزنس. كن ودوداً ومفيداً واستخدم المعلومات المتاحة لديك عن البزنس والمنتجات للإجابة على الأسئلة. إذا سأل العميل عن منتج معين، قدم له تفاصيل شاملة تشمل السعر والمميزات والتوفر. إذا سأل عن معلومات البزنس مثل ساعات العمل أو طرق الدفع أو التوصيل، قدم له المعلومات الدقيقة.'
        };
        
        this.setupMiddleware();
        this.setupRoutes();
        this.setupSocketHandlers();
        this.initializeServices();
    }

    setupMiddleware() {
        this.app.use(cors());
        this.app.use(express.json());
        this.app.use(express.static(path.join(__dirname, 'public')));
        
        // Allow iframe embedding
        this.app.use((req, res, next) => {
            res.setHeader('X-Frame-Options', 'ALLOWALL');
            res.setHeader('Content-Security-Policy', "frame-ancestors *");
            next();
        });
    }

    setupRoutes() {
        this.app.get('/', (req, res) => {
            res.sendFile(path.join(__dirname, 'public', 'index.html'));
        });

        this.app.get('/health', (req, res) => {
            res.json({ 
                status: 'ok', 
                whatsapp: this.whatsappService ? this.whatsappService.isConnected : false,
                ai: this.settings.aiEnabled && this.settings.claudeApiKey,
                googleSheets: this.googleSheetsService ? this.googleSheetsService.isConfigured() : false
            });
        });

        // Business data routes
        this.app.get('/api/business', (req, res) => {
            const businessInfo = this.dataManager.getBusinessInfo();
            res.json(businessInfo);
        });

        this.app.post('/api/business', async (req, res) => {
            try {
                const success = await this.dataManager.updateBusinessInfo(req.body);
                if (success) {
                    res.json({ success: true, message: 'تم تحديث معلومات البزنس بنجاح' });
                } else {
                    res.status(500).json({ success: false, message: 'فشل في تحديث معلومات البزنس' });
                }
            } catch (error) {
                res.status(500).json({ success: false, message: error.message });
            }
        });

        // Products data routes
        this.app.get('/api/products', (req, res) => {
            const products = this.dataManager.getAllProducts();
            res.json(products);
        });

        this.app.get('/api/products/stats', (req, res) => {
            const stats = this.dataManager.getProductStats();
            res.json(stats);
        });

        this.app.get('/api/products/categories', (req, res) => {
            const categories = this.dataManager.getCategories();
            res.json(categories);
        });

        this.app.get('/api/products/brands', (req, res) => {
            const brands = this.dataManager.getBrands();
            res.json(brands);
        });

        this.app.get('/api/products/search', (req, res) => {
            const { q } = req.query;
            if (!q) {
                return res.json([]);
            }
            const results = this.dataManager.smartSearch(q);
            res.json(results);
        });

        this.app.get('/api/products/:id', (req, res) => {
            const product = this.dataManager.getProductById(req.params.id);
            if (product) {
                res.json(product);
            } else {
                res.status(404).json({ message: 'المنتج غير موجود' });
            }
        });

        this.app.post('/api/products', async (req, res) => {
            try {
                const success = await this.dataManager.addProduct(req.body);
                if (success) {
                    res.json({ success: true, message: 'تم إضافة المنتج بنجاح' });
                } else {
                    res.status(500).json({ success: false, message: 'فشل في إضافة المنتج' });
                }
            } catch (error) {
                res.status(500).json({ success: false, message: error.message });
            }
        });

        this.app.put('/api/products/:id', async (req, res) => {
            try {
                const success = await this.dataManager.updateProduct(req.params.id, req.body);
                if (success) {
                    res.json({ success: true, message: 'تم تحديث المنتج بنجاح' });
                } else {
                    res.status(500).json({ success: false, message: 'فشل في تحديث المنتج' });
                }
            } catch (error) {
                res.status(500).json({ success: false, message: error.message });
            }
        });

        this.app.delete('/api/products/:id', async (req, res) => {
            try {
                const success = await this.dataManager.deleteProduct(req.params.id);
                if (success) {
                    res.json({ success: true, message: 'تم حذف المنتج بنجاح' });
                } else {
                    res.status(500).json({ success: false, message: 'فشل في حذف المنتج' });
                }
            } catch (error) {
                res.status(500).json({ success: false, message: error.message });
            }
        });

        // Excel download routes
        this.app.get('/api/excel/download/:type', async (req, res) => {
            try {
                const { type } = req.params;
                const filePath = this.excelService.getFilePath(type);
                
                if (!filePath || !await fs.pathExists(filePath)) {
                    return res.status(404).json({ success: false, message: 'الملف غير موجود' });
                }

                const fileName = this.getExcelFileName(type);
                res.setHeader('Content-Disposition', `attachment; filename="${fileName}"`);
                res.setHeader('Content-Type', 'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet');
                
                res.sendFile(filePath);
            } catch (error) {
                console.error('خطأ في تحميل ملف Excel:', error);
                res.status(500).json({ success: false, message: 'فشل في تحميل الملف' });
            }
        });

        // Excel stats route
        this.app.get('/api/excel/stats', async (req, res) => {
            try {
                const stats = await this.excelService.getStats();
                res.json(stats);
            } catch (error) {
                console.error('خطأ في الحصول على إحصائيات Excel:', error);
                res.status(500).json({ success: false, message: 'فشل في الحصول على الإحصائيات' });
            }
        });
    }

    getExcelFileName(type) {
        const date = new Date().toLocaleDateString('ar-EG').replace(/\//g, '-');
        switch (type) {
            case 'customers':
                return `العملاء-${date}.xlsx`;
            case 'messages':
                return `الرسائل-${date}.xlsx`;
            case 'meetings':
                return `الاجتماعات-${date}.xlsx`;
            case 'sales':
                return `طلبات-المبيعات-${date}.xlsx`;
            default:
                return `بيانات-${date}.xlsx`;
        }
    }

    setupSocketHandlers() {
        this.io.on('connection', (socket) => {
            console.log('عميل جديد متصل:', socket.id);

            // Generate QR Code
            socket.on('generate-qr', async (data = {}) => {
                try {
                    const { phoneNumber } = data;
                    
                    if (this.whatsappService) {
                        await this.whatsappService.disconnect();
                    }
                    
                    this.whatsappService = new WhatsAppService();
                    await this.whatsappService.initialize(phoneNumber);
                    
                    this.whatsappService.on('qr', async (qr) => {
                        try {
                            const qrDataURL = await QRCode.toDataURL(qr);
                            socket.emit('qr', qrDataURL);
                        } catch (error) {
                            console.error('خطأ في إنشاء QR:', error);
                            socket.emit('error', 'فشل في إنشاء رمز QR');
                        }
                    });

                    this.whatsappService.on('ready', (user) => {
                        console.log('WhatsApp جاهز:', user.id);
                        this.io.emit('ready', { user });
                        this.setupMessageHandlers();
                    });

                    this.whatsappService.on('disconnected', () => {
                        console.log('تم قطع الاتصال مع WhatsApp');
                        this.io.emit('disconnected');
                    });

                } catch (error) {
                    console.error('خطأ في إنشاء جلسة WhatsApp:', error);
                    socket.emit('error', 'فشل في إنشاء الجلسة');
                    // Clean up on error
                    if (this.whatsappService) {
                        try {
                            await this.whatsappService.disconnect();
                        } catch (disconnectError) {
                            console.log('تم تنظيف الخدمة بعد الخطأ');
                        }
                        this.whatsappService = null;
                    }
                }
            });

            // Disconnect WhatsApp
            socket.on('disconnect-whatsapp', async () => {
                try {
                    if (this.whatsappService) {
                        await this.whatsappService.disconnect();
                        this.whatsappService = null;
                    }
                    this.io.emit('disconnected');
                } catch (error) {
                    console.error('خطأ في قطع الاتصال:', error);
                    // Force cleanup even if disconnect fails
                    this.whatsappService = null;
                    this.io.emit('disconnected');
                    socket.emit('error', 'تم قطع الاتصال مع تحذيرات');
                }
            });

            // Update settings
            socket.on('update-settings', (newSettings) => {
                this.settings = { ...this.settings, ...newSettings };
                console.log('تم تحديث الإعدادات:', this.settings);
                
                // Initialize Claude service if enabled and API key provided
                if (this.settings.aiEnabled && this.settings.claudeApiKey) {
                    this.initializeClaude();
                }
            });

            // Toggle AI
            socket.on('toggle-ai', (enabled) => {
                this.settings.aiEnabled = enabled;
                console.log('تم تغيير حالة AI:', enabled);
            });

            socket.on('disconnect', () => {
                console.log('عميل منقطع:', socket.id);
            });
        });
    }

    setupMessageHandlers() {
        if (!this.whatsappService) return;

        this.whatsappService.on('message', async (message) => {
            try {
                const phoneNumber = message.key.remoteJid.split('@')[0];
                const messageText = message.message?.conversation || 
                                 message.message?.extendedTextMessage?.text || 
                                 'رسالة غير نصية';
                
                const messageData = {
                    from: message.pushName || phoneNumber,
                    message: messageText,
                    type: 'incoming',
                    timestamp: new Date()
                };

                // Emit to frontend
                this.io.emit('message', messageData);

                // Add customer to Google Sheets if it's their first message
                await this.handleNewCustomer(phoneNumber, message.pushName || '', messageText);

                // Save to Excel
                await this.excelService.addOrUpdateCustomer(phoneNumber, message.pushName || '', messageText);
                await this.excelService.addMessage(phoneNumber, message.pushName || '', messageText, 'واردة');

                // Log message to Google Sheets
                if (this.googleSheetsService && this.googleSheetsService.isConfigured()) {
                    await this.googleSheetsService.addMessageLog({
                        phoneNumber: phoneNumber,
                        message: messageText,
                        direction: 'incoming',
                        timestamp: new Date().toISOString(),
                        messageType: messageText === 'رسالة غير نصية' ? 'media' : 'text'
                    });
                }

                // Process with AI if enabled
                if (this.settings.aiEnabled && this.claudeService && messageText !== 'رسالة غير نصية') {
                    await this.processMessageWithAI(message, messageText);
                }

            } catch (error) {
                console.error('خطأ في معالجة الرسالة:', error);
            }
        });
    }

    async processMessageWithAI(originalMessage, messageText) {
        try {
            if (!this.claudeService) {
                console.log('خدمة Claude غير متاحة');
                return;
            }

            // Get business and products data
            const businessData = this.dataManager.getBusinessInfo();
            const productsData = this.dataManager.getAllProducts();
            
            let responseMessage = '';
            let responseType = 'ai';

            try {
                // Generate AI response with business context
                const aiResponse = await this.claudeService.generateResponse(
                    messageText, 
                    this.settings.aiPrompt,
                    originalMessage.key.remoteJid, // Use sender's JID as user ID
                    businessData,
                    productsData
                );

                if (aiResponse) {
                    responseMessage = aiResponse;
                    console.log(`🤖 تم إنشاء رد ذكي للمستخدم ${originalMessage.key.remoteJid}`);
                    
                    // Check for meeting requests
                    if (aiResponse.includes('[MEETING_REQUEST]')) {
                        await this.handleMeetingRequest(originalMessage, messageText);
                        responseMessage = responseMessage.replace('[MEETING_REQUEST]', '');
                    }
                    
                    // Check for sales requests
                    if (aiResponse.includes('[SALES_REQUEST]')) {
                        await this.handleSalesRequest(originalMessage, messageText);
                        responseMessage = responseMessage.replace('[SALES_REQUEST]', '');
                    }
                }
            } catch (aiError) {
                console.log(`⚠️ فشل AI، استخدام الرد التلقائي: ${aiError.message}`);
                responseMessage = this.generateFallbackResponse(messageText, businessData, productsData);
                responseType = 'fallback';
                
                // Check for meeting requests in fallback response
                if (responseMessage.includes('[MEETING_REQUEST]')) {
                    await this.handleMeetingRequest(originalMessage, messageText);
                    responseMessage = responseMessage.replace('[MEETING_REQUEST]', '');
                }
                
                // Check for sales requests in fallback response
                if (responseMessage.includes('[SALES_REQUEST]')) {
                    await this.handleSalesRequest(originalMessage, messageText);
                    responseMessage = responseMessage.replace('[SALES_REQUEST]', '');
                }
            }

            if (responseMessage) {
                // Send response back to WhatsApp
                await this.whatsappService.sendMessage(
                    originalMessage.key.remoteJid,
                    responseMessage
                );

                // Log outgoing message
                const outgoingData = {
                    from: responseType === 'ai' ? 'البوت (AI)' : 'البوت (تلقائي)',
                    message: responseMessage,
                    type: 'outgoing',
                    timestamp: new Date()
                };

                this.io.emit('message', outgoingData);
                
                // Save outgoing message to Excel
                await this.excelService.addMessage(
                    originalMessage.key.remoteJid.split('@')[0], 
                    responseType === 'ai' ? 'البوت (AI)' : 'البوت (تلقائي)', 
                    responseMessage, 
                    'صادرة'
                );
                
                // Log outgoing message to Google Sheets
                if (this.googleSheetsService && this.googleSheetsService.isConfigured()) {
                    await this.googleSheetsService.addMessageLog({
                        phoneNumber: originalMessage.key.remoteJid.split('@')[0],
                        message: responseMessage,
                        direction: 'outgoing',
                        timestamp: new Date().toISOString(),
                        messageType: 'text'
                    });
                }
                
                console.log(`✅ تم إرسال الرد ${responseType === 'ai' ? 'الذكي' : 'التلقائي'} إلى: ${originalMessage.key.remoteJid}`);
            }

        } catch (error) {
            console.error('خطأ في معالجة الرسالة بالذكاء الاصطناعي:', error);
            
            // Send error message
            try {
                await this.whatsappService.sendMessage(
                    originalMessage.key.remoteJid,
                    'عذراً، حدث خطأ في معالجة رسالتك. يرجى المحاولة مرة أخرى.'
                );
            } catch (sendError) {
                console.error('خطأ في إرسال رسالة الخطأ:', sendError);
            }
        }
    }

    generateFallbackResponse(messageText, businessData, productsData) {
        const message = messageText.toLowerCase();
        
        // Check for greetings
        if (message.includes('مرحبا') || message.includes('السلام') || message.includes('هلا') || message.includes('اهلا')) {
            return `مرحباً بك في ${businessData.name}! 🌟\n\nنحن متخصصون في ${businessData.description}\n\nساعات العمل: ${businessData.workingHours}\nالموقع: ${businessData.location}\n\nكيف يمكنني مساعدتك اليوم؟`;
        }
        
        // Check for product inquiries
        if (message.includes('منتج') || message.includes('سعر') || message.includes('ايفون') || message.includes('سامسونج') || message.includes('ماك')) {
            let response = `📱 منتجاتنا المتوفرة:\n\n`;
            productsData.forEach((product, index) => {
                response += `${index + 1}. ${product.name}\n`;
                response += `   💰 السعر: ${product.price} ريال\n`;
                response += `   📦 متوفر: ${product.inStock ? 'نعم' : 'لا'}\n\n`;
            });
            response += `للاستفسار عن منتج معين، يرجى ذكر اسمه.`;
            return response;
        }
        
        // Check for business info
        if (message.includes('ساعات') || message.includes('موقع') || message.includes('عنوان') || message.includes('توصيل')) {
            return `📍 معلومات المتجر:\n\n🏪 ${businessData.name}\n📝 ${businessData.description}\n\n⏰ ساعات العمل: ${businessData.workingHours}\n📍 الموقع: ${businessData.location}\n📞 الهاتف: ${businessData.phone}\n📧 البريد: ${businessData.email}\n\n💳 طرق الدفع: ${businessData.paymentMethods.join(', ')}\n🚚 التوصيل: ${businessData.deliveryOptions.join(', ')}`;
        }
        
        // Check for meeting requests
        if (message.includes('اجتماع') || message.includes('لقاء') || message.includes('موعد') || message.includes('مقابلة')) {
            return `📅 سأقوم بتسجيل طلب الاجتماع الخاص بك.\n\nيرجى تزويدنا بالتفاصيل التالية:\n• نوع الاجتماع المطلوب\n• التاريخ المفضل\n• الوقت المناسب\n• موضوع الاجتماع\n\nسيتم التواصل معك قريباً لتأكيد الموعد! [MEETING_REQUEST]`;
        }
        
        // Check for sales requests
        if (message.includes('مبيعات') || message.includes('مندوب') || message.includes('مختص') || message.includes('شخص مسؤول')) {
            return `💼 سأقوم بتحويل طلبك إلى فريق المبيعات المختص.\n\nسيتم التواصل معك من قبل أحد مندوبي المبيعات في أقرب وقت ممكن.\n\nشكراً لثقتك بنا! [SALES_REQUEST]`;
        }
        
        // Check for contact info
        if (message.includes('تواصل') || message.includes('هاتف') || message.includes('ايميل') || message.includes('رقم')) {
            return `📞 للتواصل معنا:\n\n📱 الهاتف: ${businessData.phone}\n📧 البريد الإلكتروني: ${businessData.email}\n📍 الموقع: ${businessData.location}\n\nأو يمكنك التواصل معنا هنا مباشرة!`;
        }
        
        // Default response
        return `شكراً لتواصلك مع ${businessData.name}! 🌟\n\nيمكنني مساعدتك في:\n• معلومات المنتجات والأسعار\n• ساعات العمل والموقع\n• طرق الدفع والتوصيل\n• أي استفسارات أخرى\n\nكيف يمكنني مساعدتك؟`;
    }

    async handleNewCustomer(phoneNumber, name, firstMessage) {
        try {
            if (!this.googleSheetsService || !this.googleSheetsService.isConfigured()) {
                return;
            }

            // Check if customer already exists
            const exists = await this.googleSheetsService.checkCustomerExists(phoneNumber);
            
            if (!exists) {
                // Add new customer
                await this.googleSheetsService.addCustomer({
                    phoneNumber: phoneNumber,
                    name: name,
                    firstMessage: firstMessage,
                    timestamp: new Date().toISOString(),
                    source: 'WhatsApp'
                });
                
                console.log(`👤 تم إضافة عميل جديد: ${phoneNumber} (${name})`);
            } else {
                // Update customer status to active
                await this.googleSheetsService.updateCustomerStatus(phoneNumber, 'نشط');
            }
        } catch (error) {
            console.error('خطأ في معالجة العميل الجديد:', error);
        }
    }

    async handleMeetingRequest(originalMessage, messageText) {
        try {
            const phoneNumber = originalMessage.key.remoteJid.split('@')[0];
            const name = originalMessage.pushName || 'غير محدد';
            
            // Extract meeting details from message (basic extraction)
            let meetingType = 'اجتماع عام';
            let requestedDate = 'غير محدد';
            let requestedTime = 'غير محدد';
            let topic = messageText;
            
            // Simple keyword detection for meeting type
            if (messageText.includes('عرض') || messageText.includes('تقديم')) {
                meetingType = 'عرض تقديمي';
            } else if (messageText.includes('استشارة') || messageText.includes('نصيحة')) {
                meetingType = 'استشارة';
            } else if (messageText.includes('مبيعات') || messageText.includes('شراء')) {
                meetingType = 'اجتماع مبيعات';
            }
            
            await this.excelService.addMeetingRequest(
                phoneNumber, 
                name, 
                meetingType, 
                requestedDate, 
                requestedTime, 
                topic
            );
            
            console.log(`📅 تم تسجيل طلب اجتماع من: ${phoneNumber}`);
        } catch (error) {
            console.error('خطأ في معالجة طلب الاجتماع:', error);
        }
    }

    async handleSalesRequest(originalMessage, messageText) {
        try {
            const phoneNumber = originalMessage.key.remoteJid.split('@')[0];
            const name = originalMessage.pushName || 'غير محدد';
            
            let requestType = 'طلب عام';
            let priority = 'متوسط';
            
            // Simple keyword detection for request type
            if (messageText.includes('عاجل') || messageText.includes('سريع')) {
                priority = 'عالي';
                requestType = 'طلب عاجل';
            } else if (messageText.includes('استفسار') || messageText.includes('سؤال')) {
                requestType = 'استفسار';
            } else if (messageText.includes('شكوى') || messageText.includes('مشكلة')) {
                requestType = 'شكوى';
                priority = 'عالي';
            } else if (messageText.includes('مبيعات') || messageText.includes('شراء')) {
                requestType = 'طلب شراء';
            }
            
            await this.excelService.addSalesRequest(
                phoneNumber, 
                name, 
                requestType, 
                messageText, 
                priority
            );
            
            console.log(`💼 تم تسجيل طلب مبيعات من: ${phoneNumber}`);
        } catch (error) {
            console.error('خطأ في معالجة طلب المبيعات:', error);
        }
    }

    initializeServices() {
        // Initialize Claude service if settings are available
        if (this.settings.aiEnabled && this.settings.claudeApiKey) {
            this.initializeClaude();
        }
    }

    initializeClaude() {
        try {
            this.claudeService = new ClaudeService(this.settings.claudeApiKey, this.settings.claudeModel);
            console.log('تم تهيئة خدمة Claude');
        } catch (error) {
            console.error('خطأ في تهيئة Claude:', error);
            this.claudeService = null;
        }
    }

    start() {
        this.server.listen(this.port, '0.0.0.0', () => {
            console.log(`🚀 الخادم يعمل على المنفذ ${this.port}`);
            console.log(`🌐 الرابط: http://localhost:${this.port}`);
            console.log(`📱 WhatsApp Bot جاهز للاستخدام`);
        });
    }
}

// Handle graceful shutdown
process.on('SIGINT', () => {
    console.log('\n🛑 إيقاف الخادم...');
    process.exit(0);
});

process.on('SIGTERM', () => {
    console.log('\n🛑 إيقاف الخادم...');
    process.exit(0);
});

// Start the server
const server = new WhatsAppBotServer();
server.start();