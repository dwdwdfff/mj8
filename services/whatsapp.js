const { 
    default: makeWASocket, 
    DisconnectReason, 
    useMultiFileAuthState,
    fetchLatestBaileysVersion
} = require('@whiskeysockets/baileys');
const { EventEmitter } = require('events');
const fs = require('fs-extra');
const path = require('path');

class WhatsAppService extends EventEmitter {
    constructor() {
        super();
        this.sock = null;
        this.isConnected = false;
        this.authDir = path.join(__dirname, '..', 'auth_info_baileys');
        this.qrRetries = 0;
        this.maxQrRetries = 3;
    }

    async initialize(phoneNumber = null) {
        try {
            console.log('🔄 تهيئة خدمة WhatsApp...');
            
            if (phoneNumber) {
                console.log('📱 رقم الهاتف المحدد:', phoneNumber);
            }
            
            // Ensure auth directory exists
            await fs.ensureDir(this.authDir);
            
            // Get latest Baileys version
            const { version, isLatest } = await fetchLatestBaileysVersion();
            console.log(`📱 استخدام Baileys v${version.join('.')}, أحدث إصدار: ${isLatest}`);
            
            // Load auth state
            const { state, saveCreds } = await useMultiFileAuthState(this.authDir);
            
            // Create socket configuration
            const socketConfig = {
                version,
                auth: state,
                printQRInTerminal: false,
                logger: {
                    level: 'silent',
                    child: () => ({ 
                        level: 'silent',
                        trace: () => {},
                        debug: () => {},
                        info: () => {},
                        warn: () => {},
                        error: () => {},
                        fatal: () => {}
                    }),
                    trace: () => {},
                    debug: () => {},
                    info: () => {},
                    warn: () => {},
                    error: () => {},
                    fatal: () => {}
                },
                browser: ['WhatsApp Bot', 'Chrome', '1.0.0'],
                generateHighQualityLinkPreview: true,
                syncFullHistory: false,
                markOnlineOnConnect: true
            };

            // If phone number is provided, add it to config
            if (phoneNumber && this.isValidWhatsAppNumber(phoneNumber)) {
                const formattedNumber = this.formatWhatsAppJid(phoneNumber);
                console.log('📱 استخدام رقم مخصص:', formattedNumber);
                // Note: Baileys doesn't directly support phone number in config
                // The QR code will still be generated normally
            }

            // Create socket
            this.sock = makeWASocket(socketConfig);

            // Handle connection updates
            this.sock.ev.on('connection.update', (update) => {
                this.handleConnectionUpdate(update);
            });

            // Handle credentials update
            this.sock.ev.on('creds.update', saveCreds);

            // Handle messages
            this.sock.ev.on('messages.upsert', (m) => {
                this.handleMessages(m);
            });

            console.log('✅ تم تهيئة خدمة WhatsApp بنجاح');
            
        } catch (error) {
            console.error('❌ خطأ في تهيئة WhatsApp:', error);
            throw error;
        }
    }

    handleConnectionUpdate(update) {
        const { connection, lastDisconnect, qr } = update;
        
        if (qr) {
            console.log('📱 تم إنشاء رمز QR');
            this.qrRetries++;
            this.emit('qr', qr);
            
            if (this.qrRetries >= this.maxQrRetries) {
                console.log('⚠️ تم الوصول للحد الأقصى من محاولات QR');
                this.emit('error', 'انتهت صلاحية رمز QR. يرجى المحاولة مرة أخرى.');
            }
        }
        
        if (connection === 'close') {
            const shouldReconnect = (lastDisconnect?.error)?.output?.statusCode !== DisconnectReason.loggedOut;
            const reason = lastDisconnect?.error?.output?.statusCode;
            
            console.log('🔌 انقطع الاتصال:', this.getDisconnectReason(reason));
            
            this.isConnected = false;
            this.emit('disconnected');
            
            if (shouldReconnect) {
                console.log('🔄 محاولة إعادة الاتصال...');
                setTimeout(() => {
                    this.initialize().catch(console.error);
                }, 5000);
            } else {
                console.log('🚪 تم تسجيل الخروج من WhatsApp');
                this.clearAuthData();
            }
        } else if (connection === 'open') {
            console.log('✅ تم الاتصال بـ WhatsApp بنجاح');
            this.isConnected = true;
            this.qrRetries = 0;
            
            const user = this.sock.user;
            this.emit('ready', user);
        }
    }

    handleMessages(m) {
        try {
            const messages = m.messages;
            
            for (const message of messages) {
                // Skip if message is from status broadcast
                if (message.key.remoteJid === 'status@broadcast') continue;
                
                // Skip if message is from self
                if (message.key.fromMe) continue;
                
                // Skip if message is older than 1 minute (to avoid processing old messages)
                const messageTime = message.messageTimestamp * 1000;
                const now = Date.now();
                if (now - messageTime > 60000) continue;
                
                console.log('📨 رسالة جديدة من:', message.pushName || message.key.remoteJid);
                this.emit('message', message);
            }
        } catch (error) {
            console.error('❌ خطأ في معالجة الرسائل:', error);
        }
    }

    async sendMessage(jid, text) {
        try {
            if (!this.sock || !this.isConnected) {
                throw new Error('WhatsApp غير متصل');
            }
            
            await this.sock.sendMessage(jid, { text });
            console.log('✅ تم إرسال الرسالة إلى:', jid);
            
        } catch (error) {
            console.error('❌ خطأ في إرسال الرسالة:', error);
            throw error;
        }
    }

    async sendImage(jid, imagePath, caption = '') {
        try {
            if (!this.sock || !this.isConnected) {
                throw new Error('WhatsApp غير متصل');
            }
            
            const imageBuffer = await fs.readFile(imagePath);
            await this.sock.sendMessage(jid, {
                image: imageBuffer,
                caption: caption
            });
            
            console.log('✅ تم إرسال الصورة إلى:', jid);
            
        } catch (error) {
            console.error('❌ خطأ في إرسال الصورة:', error);
            throw error;
        }
    }

    async disconnect() {
        try {
            if (this.sock) {
                console.log('🔌 قطع الاتصال مع WhatsApp...');
                
                // Only try to logout if we're actually connected
                if (this.isConnected) {
                    try {
                        await this.sock.logout();
                    } catch (logoutError) {
                        console.log('⚠️ تحذير: خطأ في تسجيل الخروج (الاتصال مقطوع بالفعل):', logoutError.message);
                    }
                }
                
                this.sock = null;
                this.isConnected = false;
                this.user = null;
                await this.clearAuthData();
                console.log('✅ تم قطع الاتصال بنجاح');
            }
        } catch (error) {
            console.error('❌ خطأ في قطع الاتصال:', error);
            // Force cleanup even if there's an error
            this.sock = null;
            this.isConnected = false;
            this.user = null;
            await this.clearAuthData();
        }
    }

    async clearAuthData() {
        try {
            if (await fs.pathExists(this.authDir)) {
                await fs.remove(this.authDir);
                console.log('🗑️ تم مسح بيانات المصادقة');
            }
        } catch (error) {
            console.error('❌ خطأ في مسح بيانات المصادقة:', error);
        }
    }

    getDisconnectReason(statusCode) {
        const reasons = {
            [DisconnectReason.badSession]: 'جلسة سيئة',
            [DisconnectReason.connectionClosed]: 'تم إغلاق الاتصال',
            [DisconnectReason.connectionLost]: 'فقدان الاتصال',
            [DisconnectReason.connectionReplaced]: 'تم استبدال الاتصال',
            [DisconnectReason.loggedOut]: 'تم تسجيل الخروج',
            [DisconnectReason.multideviceMismatch]: 'عدم تطابق الأجهزة المتعددة',
            [DisconnectReason.forbidden]: 'محظور',
            [DisconnectReason.restartRequired]: 'مطلوب إعادة التشغيل',
            [DisconnectReason.timedOut]: 'انتهت المهلة الزمنية'
        };
        
        return reasons[statusCode] || `سبب غير معروف (${statusCode})`;
    }

    // Utility methods
    isValidWhatsAppNumber(number) {
        // Remove all non-digit characters
        const cleanNumber = number.replace(/\D/g, '');
        
        // Check if it's a valid length (typically 10-15 digits)
        return cleanNumber.length >= 10 && cleanNumber.length <= 15;
    }

    formatWhatsAppJid(number) {
        // Remove all non-digit characters
        const cleanNumber = number.replace(/\D/g, '');
        
        // Add country code if not present (assuming Saudi Arabia +966)
        let formattedNumber = cleanNumber;
        if (!formattedNumber.startsWith('20') && formattedNumber.startsWith('5')) {
            formattedNumber = '20' + formattedNumber;
        }
        
        return formattedNumber + '@s.whatsapp.net';
    }

    // Get connection status
    getStatus() {
        return {
            connected: this.isConnected,
            user: this.sock?.user || null,
            authExists: fs.existsSync(this.authDir)
        };
    }
}

module.exports = WhatsAppService;