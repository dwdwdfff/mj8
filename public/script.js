class WhatsAppBot {
    constructor() {
        this.socket = io();
        this.isConnected = false;
        this.logs = [];
        
        this.initializeElements();
        this.bindEvents();
        this.loadSettings();
        this.setupSocketListeners();
    }

    initializeElements() {
        // Status elements
        this.connectionStatus = document.getElementById('connectionStatus');
        this.statusText = document.getElementById('statusText');
        this.connectionInfo = document.getElementById('connectionInfo');
        this.phoneNumber = document.getElementById('phoneNumber');

        // Tab elements
        this.tabButtons = document.querySelectorAll('.tab-btn');
        this.tabContents = document.querySelectorAll('.tab-content');

        // QR elements
        this.qrContainer = document.getElementById('qrContainer');
        this.generateQRBtn = document.getElementById('generateQR');
        this.disconnectBtn = document.getElementById('disconnect');
        this.phoneNumberInput = document.getElementById('phoneNumberInput');
        this.clearPhoneBtn = document.getElementById('clearPhone');

        // Business elements
        this.businessForm = document.getElementById('businessForm');

        // Products elements
        this.addProductBtn = document.getElementById('addProductBtn');
        this.productSearch = document.getElementById('productSearch');
        this.searchBtn = document.getElementById('searchBtn');
        this.categoryFilter = document.getElementById('categoryFilter');
        this.brandFilter = document.getElementById('brandFilter');
        this.stockFilter = document.getElementById('stockFilter');
        this.productsContainer = document.getElementById('productsContainer');
        this.productsStats = document.getElementById('productsStats');

        // Modal elements
        this.productModal = document.getElementById('productModal');
        this.productForm = document.getElementById('productForm');
        this.closeModal = document.getElementById('closeModal');
        this.cancelProduct = document.getElementById('cancelProduct');
        this.modalTitle = document.getElementById('modalTitle');

        // Settings elements
        this.aiSettingsForm = document.getElementById('aiSettingsForm');
        this.aiEnabled = document.getElementById('aiEnabled');
        this.aiSettings = document.getElementById('aiSettings');
        this.geminiModel = document.getElementById('geminiModel');
        this.geminiApiKey = document.getElementById('geminiApiKey');
        this.toggleApiKey = document.getElementById('toggleApiKey');
        this.aiPrompt = document.getElementById('aiPrompt');

        // Logs elements
        this.logsContainer = document.getElementById('logsContainer');
        this.clearLogsBtn = document.getElementById('clearLogs');

        // Toast container
        this.toastContainer = document.getElementById('toastContainer');
        
        // Initialize data
        this.currentProducts = [];
        this.filteredProducts = [];
        this.editingProductId = null;
    }

    bindEvents() {
        // Tab switching
        this.tabButtons.forEach(btn => {
            btn.addEventListener('click', () => this.switchTab(btn.dataset.tab));
        });

        // QR code actions
        this.generateQRBtn.addEventListener('click', () => this.generateQR());
        this.disconnectBtn.addEventListener('click', () => this.disconnect());
        this.clearPhoneBtn.addEventListener('click', () => this.clearPhoneNumber());
        
        // Phone number input validation
        this.phoneNumberInput.addEventListener('input', () => this.validatePhoneNumber());
        this.phoneNumberInput.addEventListener('keypress', (e) => {
            if (e.key === 'Enter') {
                this.generateQR();
            }
        });

        // Settings form
        this.aiSettingsForm.addEventListener('submit', (e) => this.saveSettings(e));
        this.aiEnabled.addEventListener('change', () => this.toggleAISettings());
        this.toggleApiKey.addEventListener('click', () => this.toggleApiKeyVisibility());

        // Logs actions
        this.clearLogsBtn.addEventListener('click', () => this.clearLogs());

        // Business form
        this.businessForm.addEventListener('submit', (e) => {
            e.preventDefault();
            this.saveBusiness();
        });

        // Products events
        this.addProductBtn.addEventListener('click', () => {
            this.openProductModal();
        });

        this.productSearch.addEventListener('input', () => {
            this.filterProducts();
        });

        this.searchBtn.addEventListener('click', () => {
            this.filterProducts();
        });

        this.categoryFilter.addEventListener('change', () => {
            this.filterProducts();
        });

        this.brandFilter.addEventListener('change', () => {
            this.filterProducts();
        });

        this.stockFilter.addEventListener('change', () => {
            this.filterProducts();
        });

        // Modal events
        this.closeModal.addEventListener('click', () => {
            this.closeProductModal();
        });

        this.cancelProduct.addEventListener('click', () => {
            this.closeProductModal();
        });

        this.productModal.addEventListener('click', (e) => {
            if (e.target === this.productModal) {
                this.closeProductModal();
            }
        });

        this.productForm.addEventListener('submit', (e) => {
            e.preventDefault();
            this.saveProduct();
        });
    }

    setupSocketListeners() {
        this.socket.on('connect', () => {
            this.showToast('تم الاتصال بالخادم', 'success');
        });

        this.socket.on('disconnect', () => {
            this.showToast('انقطع الاتصال بالخادم', 'error');
            this.updateConnectionStatus(false);
        });

        this.socket.on('qr', (qr) => {
            this.displayQR(qr);
        });

        this.socket.on('ready', (data) => {
            this.updateConnectionStatus(true, data.user);
            this.showToast('تم ربط واتساب بنجاح!', 'success');
        });

        this.socket.on('disconnected', () => {
            this.updateConnectionStatus(false);
            this.showToast('تم قطع الاتصال مع واتساب', 'warning');
        });

        this.socket.on('message', (data) => {
            this.addLog(data);
        });

        this.socket.on('error', (error) => {
            this.showToast(`خطأ: ${error}`, 'error');
        });
    }

    switchTab(tabName) {
        console.log('Switching to tab:', tabName);
        
        // Update tab buttons
        this.tabButtons.forEach(btn => {
            btn.classList.toggle('active', btn.dataset.tab === tabName);
        });

        // Update tab contents
        this.tabContents.forEach(content => {
            console.log('Tab content:', content.id, 'Active:', content.id === tabName);
            content.classList.toggle('active', content.id === tabName);
        });
        
        // Special handling for Excel tab
        if (tabName === 'excel') {
            setTimeout(() => {
                refreshExcelStats();
            }, 100);
        }
    }

    generateQR() {
        const phoneNumber = this.phoneNumberInput.value.trim();
        
        // Validate phone number if provided
        if (phoneNumber && !this.isValidPhoneNumber(phoneNumber)) {
            this.showToast('رقم الهاتف غير صحيح. يرجى التحقق من الرقم.', 'error');
            return;
        }
        
        this.generateQRBtn.innerHTML = '<div class="loading"></div> جاري الإنشاء...';
        this.generateQRBtn.disabled = true;
        
        // Send phone number with the request if provided
        this.socket.emit('generate-qr', { phoneNumber: phoneNumber || null });
        
        setTimeout(() => {
            this.generateQRBtn.innerHTML = '<i class="fas fa-sync-alt"></i> إنشاء رمز QR';
            this.generateQRBtn.disabled = false;
        }, 3000);
    }

    clearPhoneNumber() {
        this.phoneNumberInput.value = '';
        this.phoneNumberInput.classList.remove('valid', 'invalid');
    }

    validatePhoneNumber() {
        const phoneNumber = this.phoneNumberInput.value.trim();
        
        if (phoneNumber === '') {
            this.phoneNumberInput.classList.remove('valid', 'invalid');
            return;
        }
        
        if (this.isValidPhoneNumber(phoneNumber)) {
            this.phoneNumberInput.classList.remove('invalid');
            this.phoneNumberInput.classList.add('valid');
        } else {
            this.phoneNumberInput.classList.remove('valid');
            this.phoneNumberInput.classList.add('invalid');
        }
    }

    isValidPhoneNumber(phoneNumber) {
        // Remove all non-digit characters except +
        const cleanNumber = phoneNumber.replace(/[^\d+]/g, '');
        
        // Check various formats
        const patterns = [
            /^\+966[5][0-9]{8}$/, // +966501234567
            /^966[5][0-9]{8}$/,   // 966501234567
            /^05[0-9]{8}$/,       // 0501234567
            /^5[0-9]{8}$/,        // 501234567
            /^\+[1-9]\d{1,14}$/   // International format
        ];
        
        return patterns.some(pattern => pattern.test(cleanNumber));
    }

    displayQR(qrData) {
        this.qrContainer.innerHTML = `
            <img src="${qrData}" alt="QR Code" class="qr-code">
            <p style="margin-top: 15px; color: #666;">امسح هذا الرمز بواسطة واتساب</p>
        `;
    }

    disconnect() {
        if (confirm('هل أنت متأكد من قطع الاتصال؟')) {
            this.socket.emit('disconnect-whatsapp');
        }
    }

    updateConnectionStatus(connected, user = null) {
        this.isConnected = connected;
        
        if (connected) {
            this.connectionStatus.classList.add('connected');
            this.statusText.textContent = 'متصل';
            this.connectionInfo.textContent = 'متصل';
            this.phoneNumber.textContent = user ? user.id.split('@')[0] : '-';
            this.generateQRBtn.style.display = 'none';
            this.disconnectBtn.style.display = 'inline-flex';
            
            this.qrContainer.innerHTML = `
                <div class="qr-placeholder">
                    <i class="fas fa-check-circle" style="color: #28a745;"></i>
                    <p>تم الربط بنجاح!</p>
                </div>
            `;
        } else {
            this.connectionStatus.classList.remove('connected');
            this.statusText.textContent = 'غير متصل';
            this.connectionInfo.textContent = 'غير متصل';
            this.phoneNumber.textContent = '-';
            this.generateQRBtn.style.display = 'inline-flex';
            this.disconnectBtn.style.display = 'none';
            
            this.qrContainer.innerHTML = `
                <div class="qr-placeholder">
                    <i class="fas fa-qrcode"></i>
                    <p>انقر على "إنشاء رمز QR" لبدء الاتصال</p>
                </div>
            `;
        }
    }

    toggleAISettings() {
        const isEnabled = this.aiEnabled.checked;
        this.aiSettings.style.display = isEnabled ? 'block' : 'none';
        
        // Save AI enabled state
        localStorage.setItem('aiEnabled', isEnabled);
        
        // Emit to server
        this.socket.emit('toggle-ai', isEnabled);
    }

    toggleApiKeyVisibility() {
        const isPassword = this.geminiApiKey.type === 'password';
        this.geminiApiKey.type = isPassword ? 'text' : 'password';
        this.toggleApiKey.innerHTML = isPassword ? 
            '<i class="fas fa-eye-slash"></i>' : 
            '<i class="fas fa-eye"></i>';
    }

    saveSettings(e) {
        e.preventDefault();
        
        const settings = {
            aiEnabled: this.aiEnabled.checked,
            geminiModel: 'gemini-2.5-flash', // Fixed model
            geminiApiKey: 'AIzaSyDgrOhQyC_SdbjMoB5AESrdbPsPChKjfDI', // Fixed API key
            aiPrompt: this.aiPrompt.value
        };

        // Save to localStorage
        Object.keys(settings).forEach(key => {
            localStorage.setItem(key, settings[key]);
        });

        // Send to server (but server will use fixed values)
        this.socket.emit('update-settings', settings);
        
        this.showToast('تم حفظ الإعدادات بنجاح', 'success');
    }

    loadSettings() {
        // Load from localStorage
        const aiEnabled = localStorage.getItem('aiEnabled') === 'true';
        const aiPrompt = localStorage.getItem('aiPrompt') || 'أنت مساعد ذكي ومفيد. أجب على الأسئلة بطريقة واضحة ومفيدة باللغة العربيه المصريه بدو همزه وبدون فاصل اكنك بشري.';

        this.aiEnabled.checked = aiEnabled;
        // Fixed values - don't load from localStorage
        this.geminiModel.value = 'gemini-2.5-flash';
        this.geminiApiKey.value = 'AIzaSyDgrOhQyC_SdbjMoB5AESrdbPsPChKjfDI';
        this.aiPrompt.value = aiPrompt;

        this.toggleAISettings();
    }

    addLog(data) {
        const logEntry = document.createElement('div');
        logEntry.className = `log-entry ${data.type}`;
        
        const timestamp = new Date().toLocaleString('ar-SA');
        
        logEntry.innerHTML = `
            <div class="log-header">
                <span class="log-contact">${data.from || 'النظام'}</span>
                <span class="log-time">${timestamp}</span>
            </div>
            <div class="log-message">${data.message}</div>
        `;

        // Remove placeholder if exists
        const placeholder = this.logsContainer.querySelector('.log-placeholder');
        if (placeholder) {
            placeholder.remove();
        }

        this.logsContainer.insertBefore(logEntry, this.logsContainer.firstChild);
        
        // Keep only last 100 logs
        const logs = this.logsContainer.querySelectorAll('.log-entry');
        if (logs.length > 100) {
            logs[logs.length - 1].remove();
        }

        // Store in memory
        this.logs.unshift(data);
        if (this.logs.length > 100) {
            this.logs.pop();
        }
    }

    clearLogs() {
        if (confirm('هل أنت متأكد من مسح جميع السجلات؟')) {
            this.logsContainer.innerHTML = `
                <div class="log-placeholder">
                    <i class="fas fa-inbox"></i>
                    <p>لا توجد رسائل بعد</p>
                </div>
            `;
            this.logs = [];
            this.showToast('تم مسح السجلات', 'success');
        }
    }

    showToast(message, type = 'info') {
        const toast = document.createElement('div');
        toast.className = `toast ${type}`;
        toast.innerHTML = `
            <div style="display: flex; align-items: center; gap: 10px;">
                <i class="fas fa-${this.getToastIcon(type)}"></i>
                <span>${message}</span>
            </div>
        `;

        this.toastContainer.appendChild(toast);

        // Auto remove after 5 seconds
        setTimeout(() => {
            if (toast.parentNode) {
                toast.parentNode.removeChild(toast);
            }
        }, 5000);

        // Click to dismiss
        toast.addEventListener('click', () => {
            if (toast.parentNode) {
                toast.parentNode.removeChild(toast);
            }
        });
    }

    getToastIcon(type) {
        const icons = {
            success: 'check-circle',
            error: 'exclamation-circle',
            warning: 'exclamation-triangle',
            info: 'info-circle'
        };
        return icons[type] || 'info-circle';
    }

    // Business Management Methods
    async loadBusiness() {
        try {
            const response = await fetch('/api/business');
            if (response.ok) {
                const businessData = await response.json();
                if (businessData) {
                    this.populateBusinessForm(businessData);
                }
            }
        } catch (error) {
            console.error('Error loading business data:', error);
        }
    }

    populateBusinessForm(data) {
        document.getElementById('businessName').value = data.name || '';
        document.getElementById('businessPhone').value = data.phone || '';
        document.getElementById('businessDescription').value = data.description || '';
        document.getElementById('businessEmail').value = data.email || '';
        document.getElementById('businessAddress').value = data.address || '';
        document.getElementById('deliveryFee').value = data.deliveryInfo?.deliveryFee || '';
        document.getElementById('freeDeliveryMinimum').value = data.deliveryInfo?.freeDeliveryMinimum || '';
        document.getElementById('returnPolicy').value = data.returnPolicy || '';

        // Set payment methods checkboxes
        const paymentCheckboxes = document.querySelectorAll('#paymentMethods input[type="checkbox"]');
        paymentCheckboxes.forEach(checkbox => {
            checkbox.checked = data.paymentMethods?.includes(checkbox.value) || false;
        });
    }

    async saveBusiness() {
        try {
            const formData = new FormData(this.businessForm);
            const paymentMethods = [];
            
            // Get selected payment methods
            const paymentCheckboxes = document.querySelectorAll('#paymentMethods input[type="checkbox"]:checked');
            paymentCheckboxes.forEach(checkbox => {
                paymentMethods.push(checkbox.value);
            });

            const businessData = {
                name: formData.get('businessName') || document.getElementById('businessName').value,
                phone: formData.get('businessPhone') || document.getElementById('businessPhone').value,
                description: formData.get('businessDescription') || document.getElementById('businessDescription').value,
                email: formData.get('businessEmail') || document.getElementById('businessEmail').value,
                address: formData.get('businessAddress') || document.getElementById('businessAddress').value,
                paymentMethods: paymentMethods,
                deliveryInfo: {
                    deliveryFee: parseInt(document.getElementById('deliveryFee').value) || 0,
                    freeDeliveryMinimum: parseInt(document.getElementById('freeDeliveryMinimum').value) || 0,
                    deliveryTime: "1-3 أيام عمل",
                    deliveryAreas: ["الرياض", "جدة", "الدمام", "مكة المكرمة", "المدينة المنورة"]
                },
                returnPolicy: document.getElementById('returnPolicy').value,
                warranty: "ضمان لمدة سنة على جميع المنتجات",
                workingHours: {
                    sunday: "9:00 AM - 10:00 PM",
                    monday: "9:00 AM - 10:00 PM",
                    tuesday: "9:00 AM - 10:00 PM",
                    wednesday: "9:00 AM - 10:00 PM",
                    thursday: "9:00 AM - 10:00 PM",
                    friday: "2:00 PM - 10:00 PM",
                    saturday: "9:00 AM - 10:00 PM"
                }
            };

            const response = await fetch('/api/business', {
                method: 'POST',
                headers: {
                    'Content-Type': 'application/json'
                },
                body: JSON.stringify(businessData)
            });

            const result = await response.json();
            if (result.success) {
                this.showToast('تم حفظ معلومات البزنس بنجاح', 'success');
            } else {
                this.showToast('فشل في حفظ معلومات البزنس', 'error');
            }
        } catch (error) {
            console.error('Error saving business:', error);
            this.showToast('حدث خطأ في حفظ البيانات', 'error');
        }
    }

    // Products Management Methods
    async loadProducts() {
        try {
            const response = await fetch('/api/products');
            if (response.ok) {
                this.currentProducts = await response.json();
                this.filteredProducts = [...this.currentProducts];
                this.displayProducts();
                this.loadProductStats();
                this.loadFilters();
            }
        } catch (error) {
            console.error('Error loading products:', error);
        }
    }

    async loadProductStats() {
        try {
            const response = await fetch('/api/products/stats');
            if (response.ok) {
                const stats = await response.json();
                document.getElementById('totalProducts').textContent = stats.totalProducts;
                document.getElementById('inStockProducts').textContent = stats.inStockProducts;
                document.getElementById('outOfStockProducts').textContent = stats.outOfStockProducts;
            }
        } catch (error) {
            console.error('Error loading product stats:', error);
        }
    }

    async loadFilters() {
        try {
            // Load categories
            const categoriesResponse = await fetch('/api/products/categories');
            if (categoriesResponse.ok) {
                const categories = await categoriesResponse.json();
                this.populateFilter(this.categoryFilter, categories);
            }

            // Load brands
            const brandsResponse = await fetch('/api/products/brands');
            if (brandsResponse.ok) {
                const brands = await brandsResponse.json();
                this.populateFilter(this.brandFilter, brands);
            }
        } catch (error) {
            console.error('Error loading filters:', error);
        }
    }

    populateFilter(selectElement, options) {
        // Keep the first option (All)
        const firstOption = selectElement.firstElementChild;
        selectElement.innerHTML = '';
        selectElement.appendChild(firstOption);

        options.forEach(option => {
            const optionElement = document.createElement('option');
            optionElement.value = option;
            optionElement.textContent = option;
            selectElement.appendChild(optionElement);
        });
    }

    displayProducts() {
        if (this.filteredProducts.length === 0) {
            this.productsContainer.innerHTML = `
                <div class="products-placeholder">
                    <i class="fas fa-box-open"></i>
                    <p>لا توجد منتجات</p>
                </div>
            `;
            return;
        }

        const productsGrid = document.createElement('div');
        productsGrid.className = 'products-grid';

        this.filteredProducts.forEach(product => {
            const productCard = this.createProductCard(product);
            productsGrid.appendChild(productCard);
        });

        this.productsContainer.innerHTML = '';
        this.productsContainer.appendChild(productsGrid);
    }

    createProductCard(product) {
        const card = document.createElement('div');
        card.className = 'product-card';

        const discount = product.originalPrice ? 
            Math.round(((product.originalPrice - product.price) / product.originalPrice) * 100) : 0;

        card.innerHTML = `
            <div class="product-header">
                <div>
                    <div class="product-title">${product.name}</div>
                    <div class="product-brand">${product.brand}</div>
                </div>
                <div class="product-category">${product.category}</div>
            </div>
            
            <div class="product-price">
                <span class="current-price">${product.price} ${product.currency}</span>
                ${product.originalPrice ? `<span class="original-price">${product.originalPrice} ${product.currency}</span>` : ''}
                ${discount > 0 ? `<span class="discount-badge">-${discount}%</span>` : ''}
            </div>
            
            <div class="product-description">${product.description}</div>
            
            <div class="product-stock">
                <span class="stock-indicator ${product.inStock && product.quantity > 0 ? 'in-stock' : 'out-of-stock'}"></span>
                <span class="stock-text">
                    ${product.inStock && product.quantity > 0 ? 
                        (product.quantity > 10 ? 'متوفر بكثرة' : `متبقي ${product.quantity} قطع`) : 
                        'نفد المخزون'
                    }
                </span>
            </div>
            
            <div class="product-actions">
                <button class="btn btn-primary btn-sm" onclick="bot.editProduct('${product.id}')">
                    <i class="fas fa-edit"></i> تعديل
                </button>
                <button class="btn btn-danger btn-sm" onclick="bot.deleteProduct('${product.id}')">
                    <i class="fas fa-trash"></i> حذف
                </button>
            </div>
        `;

        return card;
    }

    filterProducts() {
        const searchTerm = this.productSearch.value.toLowerCase();
        const categoryFilter = this.categoryFilter.value;
        const brandFilter = this.brandFilter.value;
        const stockFilter = this.stockFilter.value;

        this.filteredProducts = this.currentProducts.filter(product => {
            const matchesSearch = !searchTerm || 
                product.name.toLowerCase().includes(searchTerm) ||
                product.description.toLowerCase().includes(searchTerm) ||
                product.brand.toLowerCase().includes(searchTerm) ||
                product.category.toLowerCase().includes(searchTerm);

            const matchesCategory = !categoryFilter || product.category === categoryFilter;
            const matchesBrand = !brandFilter || product.brand === brandFilter;
            
            let matchesStock = true;
            if (stockFilter === 'instock') {
                matchesStock = product.inStock && product.quantity > 0;
            } else if (stockFilter === 'outofstock') {
                matchesStock = !product.inStock || product.quantity === 0;
            }

            return matchesSearch && matchesCategory && matchesBrand && matchesStock;
        });

        this.displayProducts();
    }

    openProductModal(productId = null) {
        this.editingProductId = productId;
        
        if (productId) {
            const product = this.currentProducts.find(p => p.id === productId);
            if (product) {
                this.populateProductForm(product);
                this.modalTitle.textContent = 'تعديل المنتج';
            }
        } else {
            this.clearProductForm();
            this.modalTitle.textContent = 'إضافة منتج جديد';
        }

        this.productModal.classList.add('show');
    }

    closeProductModal() {
        this.productModal.classList.remove('show');
        this.editingProductId = null;
        this.clearProductForm();
    }

    populateProductForm(product) {
        document.getElementById('productId').value = product.id;
        document.getElementById('productName').value = product.name;
        document.getElementById('productBrand').value = product.brand;
        document.getElementById('productCategory').value = product.category;
        document.getElementById('productPrice').value = product.price;
        document.getElementById('productOriginalPrice').value = product.originalPrice || '';
        document.getElementById('productQuantity').value = product.quantity;
        document.getElementById('productDescription').value = product.description;
        document.getElementById('productFeatures').value = product.features ? product.features.join('\n') : '';
        document.getElementById('productTags').value = product.tags ? product.tags.join(', ') : '';
        document.getElementById('productInStock').checked = product.inStock;
    }

    clearProductForm() {
        this.productForm.reset();
        document.getElementById('productInStock').checked = true;
    }

    async saveProduct() {
        try {
            const formData = new FormData(this.productForm);
            
            const productData = {
                name: document.getElementById('productName').value,
                brand: document.getElementById('productBrand').value,
                category: document.getElementById('productCategory').value,
                price: parseFloat(document.getElementById('productPrice').value),
                originalPrice: parseFloat(document.getElementById('productOriginalPrice').value) || null,
                quantity: parseInt(document.getElementById('productQuantity').value),
                description: document.getElementById('productDescription').value,
                features: document.getElementById('productFeatures').value.split('\n').filter(f => f.trim()),
                tags: document.getElementById('productTags').value.split(',').map(t => t.trim()).filter(t => t),
                inStock: document.getElementById('productInStock').checked,
                currency: 'SAR'
            };

            let response;
            if (this.editingProductId) {
                response = await fetch(`/api/products/${this.editingProductId}`, {
                    method: 'PUT',
                    headers: { 'Content-Type': 'application/json' },
                    body: JSON.stringify(productData)
                });
            } else {
                response = await fetch('/api/products', {
                    method: 'POST',
                    headers: { 'Content-Type': 'application/json' },
                    body: JSON.stringify(productData)
                });
            }

            const result = await response.json();
            if (result.success) {
                this.showToast(this.editingProductId ? 'تم تحديث المنتج بنجاح' : 'تم إضافة المنتج بنجاح', 'success');
                this.closeProductModal();
                this.loadProducts();
            } else {
                this.showToast('فشل في حفظ المنتج', 'error');
            }
        } catch (error) {
            console.error('Error saving product:', error);
            this.showToast('حدث خطأ في حفظ المنتج', 'error');
        }
    }

    editProduct(productId) {
        this.openProductModal(productId);
    }

    async deleteProduct(productId) {
        if (!confirm('هل أنت متأكد من حذف هذا المنتج؟')) {
            return;
        }

        try {
            const response = await fetch(`/api/products/${productId}`, {
                method: 'DELETE'
            });

            const result = await response.json();
            if (result.success) {
                this.showToast('تم حذف المنتج بنجاح', 'success');
                this.loadProducts();
            } else {
                this.showToast('فشل في حذف المنتج', 'error');
            }
        } catch (error) {
            console.error('Error deleting product:', error);
            this.showToast('حدث خطأ في حذف المنتج', 'error');
        }
    }
}

// Excel Functions
async function downloadExcel(type) {
    try {
        const response = await fetch(`/api/excel/download/${type}`);
        
        if (!response.ok) {
            throw new Error('فشل في تحميل الملف');
        }
        
        const blob = await response.blob();
        const url = window.URL.createObjectURL(blob);
        const a = document.createElement('a');
        a.style.display = 'none';
        a.href = url;
        
        // Get filename from response headers or use default
        const contentDisposition = response.headers.get('content-disposition');
        let filename = `بيانات-${new Date().toLocaleDateString('ar-EG')}.xlsx`;
        
        if (contentDisposition) {
            const filenameMatch = contentDisposition.match(/filename="(.+)"/);
            if (filenameMatch) {
                filename = filenameMatch[1];
            }
        }
        
        a.download = filename;
        document.body.appendChild(a);
        a.click();
        window.URL.revokeObjectURL(url);
        document.body.removeChild(a);
        
        showToast('تم تحميل الملف بنجاح', 'success');
    } catch (error) {
        console.error('Error downloading Excel file:', error);
        showToast('فشل في تحميل الملف', 'error');
    }
}

async function refreshExcelStats() {
    try {
        const response = await fetch('/api/excel/stats');
        const stats = await response.json();
        
        document.getElementById('customersCount').textContent = stats.customers || 0;
        document.getElementById('messagesCount').textContent = stats.messages || 0;
        document.getElementById('meetingsCount').textContent = stats.meetings || 0;
        document.getElementById('salesCount').textContent = stats.salesRequests || 0;
        
        showToast('تم تحديث الإحصائيات', 'success');
    } catch (error) {
        console.error('Error refreshing Excel stats:', error);
        showToast('فشل في تحديث الإحصائيات', 'error');
    }
}

function showToast(message, type = 'info') {
    // Create toast element
    const toast = document.createElement('div');
    toast.className = `toast toast-${type}`;
    toast.textContent = message;
    
    // Style the toast
    toast.style.cssText = `
        position: fixed;
        top: 20px;
        right: 20px;
        background: ${type === 'success' ? '#28a745' : type === 'error' ? '#dc3545' : '#007bff'};
        color: white;
        padding: 15px 20px;
        border-radius: 8px;
        box-shadow: 0 4px 12px rgba(0,0,0,0.15);
        z-index: 10000;
        font-weight: 600;
        max-width: 300px;
        word-wrap: break-word;
        animation: slideIn 0.3s ease;
    `;
    
    // Add animation keyframes if not already added
    if (!document.querySelector('#toast-styles')) {
        const style = document.createElement('style');
        style.id = 'toast-styles';
        style.textContent = `
            @keyframes slideIn {
                from { transform: translateX(100%); opacity: 0; }
                to { transform: translateX(0); opacity: 1; }
            }
            @keyframes slideOut {
                from { transform: translateX(0); opacity: 1; }
                to { transform: translateX(100%); opacity: 0; }
            }
        `;
        document.head.appendChild(style);
    }
    
    document.body.appendChild(toast);
    
    // Remove toast after 3 seconds
    setTimeout(() => {
        toast.style.animation = 'slideOut 0.3s ease';
        setTimeout(() => {
            if (toast.parentNode) {
                toast.parentNode.removeChild(toast);
            }
        }, 300);
    }, 3000);
}

// Initialize the application when DOM is loaded
document.addEventListener('DOMContentLoaded', () => {
    window.bot = new WhatsAppBot();
    
    // Load initial data
    bot.loadBusiness();
    bot.loadProducts();
    
    // Load Excel stats when Excel tab is opened
    const excelTab = document.querySelector('[data-tab="excel"]');
    if (excelTab) {
        excelTab.addEventListener('click', () => {
            setTimeout(refreshExcelStats, 100);
        });
    }
});