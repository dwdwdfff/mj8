const fs = require('fs-extra');
const path = require('path');

class DataManager {
    constructor() {
        this.businessDataPath = path.join(__dirname, '..', 'data', 'business.json');
        this.productsDataPath = path.join(__dirname, '..', 'data', 'products.json');
        this.businessData = null;
        this.productsData = null;
        
        this.loadData();
    }

    async loadData() {
        try {
            // Load business data
            if (await fs.pathExists(this.businessDataPath)) {
                const businessRaw = await fs.readFile(this.businessDataPath, 'utf8');
                this.businessData = JSON.parse(businessRaw);
                console.log('✅ تم تحميل بيانات البزنس بنجاح');
            }

            // Load products data
            if (await fs.pathExists(this.productsDataPath)) {
                const productsRaw = await fs.readFile(this.productsDataPath, 'utf8');
                this.productsData = JSON.parse(productsRaw);
                console.log('✅ تم تحميل بيانات المنتجات بنجاح');
            }
        } catch (error) {
            console.error('❌ خطأ في تحميل البيانات:', error);
        }
    }

    // Business data methods
    getBusinessInfo() {
        return this.businessData?.businessInfo || null;
    }

    async updateBusinessInfo(newBusinessInfo) {
        try {
            this.businessData = { businessInfo: newBusinessInfo };
            await fs.writeFile(this.businessDataPath, JSON.stringify(this.businessData, null, 2), 'utf8');
            console.log('✅ تم تحديث بيانات البزنس بنجاح');
            return true;
        } catch (error) {
            console.error('❌ خطأ في تحديث بيانات البزنس:', error);
            return false;
        }
    }

    // Products data methods
    getAllProducts() {
        return this.productsData?.products || [];
    }

    getProductById(productId) {
        const products = this.getAllProducts();
        return products.find(product => product.id === productId) || null;
    }

    searchProducts(query) {
        const products = this.getAllProducts();
        const searchTerm = query.toLowerCase();
        
        return products.filter(product => {
            // Search in name, description, category, brand, and tags
            const searchFields = [
                product.name,
                product.description,
                product.category,
                product.brand,
                ...(product.tags || [])
            ].join(' ').toLowerCase();
            
            return searchFields.includes(searchTerm);
        });
    }

    getProductsByCategory(category) {
        const products = this.getAllProducts();
        return products.filter(product => 
            product.category.toLowerCase() === category.toLowerCase()
        );
    }

    getProductsByBrand(brand) {
        const products = this.getAllProducts();
        return products.filter(product => 
            product.brand.toLowerCase() === brand.toLowerCase()
        );
    }

    getInStockProducts() {
        const products = this.getAllProducts();
        return products.filter(product => product.inStock && product.quantity > 0);
    }

    getProductsByPriceRange(minPrice, maxPrice) {
        const products = this.getAllProducts();
        return products.filter(product => 
            product.price >= minPrice && product.price <= maxPrice
        );
    }

    async addProduct(product) {
        try {
            const products = this.getAllProducts();
            
            // Generate ID if not provided
            if (!product.id) {
                product.id = this.generateProductId(product.name);
            }
            
            // Check if product already exists
            if (this.getProductById(product.id)) {
                throw new Error('منتج بهذا المعرف موجود بالفعل');
            }
            
            products.push(product);
            this.productsData.products = products;
            
            await fs.writeFile(this.productsDataPath, JSON.stringify(this.productsData, null, 2), 'utf8');
            console.log('✅ تم إضافة المنتج بنجاح:', product.name);
            return true;
        } catch (error) {
            console.error('❌ خطأ في إضافة المنتج:', error);
            return false;
        }
    }

    async updateProduct(productId, updatedProduct) {
        try {
            const products = this.getAllProducts();
            const productIndex = products.findIndex(p => p.id === productId);
            
            if (productIndex === -1) {
                throw new Error('المنتج غير موجود');
            }
            
            products[productIndex] = { ...products[productIndex], ...updatedProduct };
            this.productsData.products = products;
            
            await fs.writeFile(this.productsDataPath, JSON.stringify(this.productsData, null, 2), 'utf8');
            console.log('✅ تم تحديث المنتج بنجاح:', productId);
            return true;
        } catch (error) {
            console.error('❌ خطأ في تحديث المنتج:', error);
            return false;
        }
    }

    async deleteProduct(productId) {
        try {
            const products = this.getAllProducts();
            const filteredProducts = products.filter(p => p.id !== productId);
            
            if (filteredProducts.length === products.length) {
                throw new Error('المنتج غير موجود');
            }
            
            this.productsData.products = filteredProducts;
            
            await fs.writeFile(this.productsDataPath, JSON.stringify(this.productsData, null, 2), 'utf8');
            console.log('✅ تم حذف المنتج بنجاح:', productId);
            return true;
        } catch (error) {
            console.error('❌ خطأ في حذف المنتج:', error);
            return false;
        }
    }

    // Utility methods
    generateProductId(productName) {
        return productName
            .toLowerCase()
            .replace(/[^\w\s-]/g, '') // Remove special characters
            .replace(/\s+/g, '-') // Replace spaces with hyphens
            .substring(0, 50) + '-' + Date.now(); // Add timestamp for uniqueness
    }

    getCategories() {
        const products = this.getAllProducts();
        const categories = [...new Set(products.map(p => p.category))];
        return categories.sort();
    }

    getBrands() {
        const products = this.getAllProducts();
        const brands = [...new Set(products.map(p => p.brand))];
        return brands.sort();
    }

    getProductStats() {
        const products = this.getAllProducts();
        const inStockProducts = this.getInStockProducts();
        
        return {
            totalProducts: products.length,
            inStockProducts: inStockProducts.length,
            outOfStockProducts: products.length - inStockProducts.length,
            categories: this.getCategories().length,
            brands: this.getBrands().length,
            averagePrice: products.length > 0 ? 
                Math.round(products.reduce((sum, p) => sum + p.price, 0) / products.length) : 0
        };
    }

    // Smart search with AI-like features
    smartSearch(query) {
        const products = this.getAllProducts();
        const searchTerm = query.toLowerCase();
        
        // Define search weights
        const results = products.map(product => {
            let score = 0;
            
            // Exact name match gets highest score
            if (product.name.toLowerCase().includes(searchTerm)) {
                score += 10;
            }
            
            // Category match
            if (product.category.toLowerCase().includes(searchTerm)) {
                score += 8;
            }
            
            // Brand match
            if (product.brand.toLowerCase().includes(searchTerm)) {
                score += 7;
            }
            
            // Description match
            if (product.description.toLowerCase().includes(searchTerm)) {
                score += 5;
            }
            
            // Tags match
            if (product.tags && product.tags.some(tag => tag.toLowerCase().includes(searchTerm))) {
                score += 6;
            }
            
            // Features match
            if (product.features && product.features.some(feature => feature.toLowerCase().includes(searchTerm))) {
                score += 4;
            }
            
            return { product, score };
        })
        .filter(result => result.score > 0)
        .sort((a, b) => b.score - a.score)
        .map(result => result.product);
        
        return results;
    }

    // Get product recommendations based on a product
    getRecommendations(productId, limit = 3) {
        const targetProduct = this.getProductById(productId);
        if (!targetProduct) return [];
        
        const products = this.getAllProducts().filter(p => p.id !== productId);
        
        const recommendations = products.map(product => {
            let score = 0;
            
            // Same category gets high score
            if (product.category === targetProduct.category) {
                score += 10;
            }
            
            // Same brand gets medium score
            if (product.brand === targetProduct.brand) {
                score += 7;
            }
            
            // Similar price range gets score
            const priceDiff = Math.abs(product.price - targetProduct.price);
            const priceScore = Math.max(0, 5 - (priceDiff / targetProduct.price) * 5);
            score += priceScore;
            
            // Common tags get score
            if (targetProduct.tags && product.tags) {
                const commonTags = targetProduct.tags.filter(tag => 
                    product.tags.includes(tag)
                ).length;
                score += commonTags * 2;
            }
            
            return { product, score };
        })
        .sort((a, b) => b.score - a.score)
        .slice(0, limit)
        .map(result => result.product);
        
        return recommendations;
    }

    // Format product for display
    formatProductForDisplay(product) {
        if (!product) return null;
        
        const discount = product.originalPrice ? 
            Math.round(((product.originalPrice - product.price) / product.originalPrice) * 100) : 0;
        
        return {
            ...product,
            formattedPrice: `${product.price} ${product.currency}`,
            formattedOriginalPrice: product.originalPrice ? `${product.originalPrice} ${product.currency}` : null,
            discount: discount > 0 ? `${discount}%` : null,
            availability: product.inStock && product.quantity > 0 ? 'متوفر' : 'غير متوفر',
            stockStatus: product.quantity > 10 ? 'متوفر بكثرة' : 
                        product.quantity > 0 ? `متبقي ${product.quantity} قطع` : 'نفد المخزون'
        };
    }
}

module.exports = DataManager;